import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/session";
import { PendingOAuthConnection, UserChannel } from "@/lib/models";

const selectSchema = z.object({
  pendingId: z.string().min(1),
  accountType: z.enum(["personal", "organization"]),
  organizationId: z.string().optional().nullable(),
});

export async function GET(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const pendingId = request.nextUrl.searchParams.get("pendingId");
    if (!pendingId || !mongoose.isValidObjectId(pendingId)) {
      return NextResponse.json({ error: "Invalid pendingId" }, { status: 400 });
    }

    const pending = await PendingOAuthConnection.findOne({
      _id: pendingId,
      user_id: user._id,
    }).lean();

    if (!pending) {
      return NextResponse.json(
        { error: "Selection session expired. Please reconnect LinkedIn." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      pendingId: pending._id.toString(),
      channelType: pending.channel_type,
      personalAccount: pending.personal_account,
      organizations: pending.organizations || [],
    });
  } catch (err) {
    console.error("Pending LinkedIn GET error:", err);
    return NextResponse.json(
      { error: "Failed to load LinkedIn accounts" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const body = await request.json();
    const parsed = selectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid selection" },
        { status: 400 }
      );
    }

    const { pendingId, accountType, organizationId } = parsed.data;
    if (!mongoose.isValidObjectId(pendingId)) {
      return NextResponse.json({ error: "Invalid pendingId" }, { status: 400 });
    }

    const pending = await PendingOAuthConnection.findOne({
      _id: pendingId,
      user_id: user._id,
    })
      .select("+access_token +refresh_token")
      .lean();

    if (!pending) {
      return NextResponse.json(
        { error: "Selection session expired. Please reconnect LinkedIn." },
        { status: 404 }
      );
    }

    let providerAccountId: string | null = null;
    let accountName: string | null = null;
    let handle: string | null = null;
    let profileImage: string | null = null;
    let profileUrl: string | null = null;

    if (accountType === "organization") {
      const selectedOrg = (pending.organizations || []).find(
        (org) => org.id === organizationId
      );
      if (!selectedOrg) {
        return NextResponse.json(
          { error: "Selected Company Page was not found" },
          { status: 400 }
        );
      }
      providerAccountId = selectedOrg.id;
      accountName = selectedOrg.name;
      handle = selectedOrg.vanityName || selectedOrg.name;
      profileImage = selectedOrg.logoUrl ?? null;
      profileUrl =
        selectedOrg.profileUrl ??
        `https://www.linkedin.com/company/${encodeURIComponent(selectedOrg.id)}`;
    } else {
      providerAccountId = pending.personal_account?.providerAccountId ?? null;
      accountName =
        pending.personal_account?.name ?? pending.personal_account?.handle ?? null;
      handle = pending.personal_account?.handle ?? null;
      profileImage = pending.personal_account?.profileImage ?? null;
      profileUrl = null;
    }

    await UserChannel.findOneAndUpdate(
      {
        user_id: user._id,
        workspace_id: pending.workspace_id,
        channel_type_id: pending.channel_type_id,
      },
      {
        $set: {
          organization_id: user.organizationId ?? null,
          workspace_id: pending.workspace_id,
          provider_account_id: providerAccountId,
          account_type: accountType,
          account_name: accountName,
          handle,
          profile_image: profileImage,
          profile_url: profileUrl,
          access_token: pending.access_token,
          refresh_token: pending.refresh_token ?? null,
          token_expires_at: pending.token_expires_at ?? null,
          is_connected: true,
          is_active: true,
          is_demo: false,
        },
      },
      { upsert: true, new: true }
    );

    await PendingOAuthConnection.deleteOne({ _id: pending._id });

    return NextResponse.json({
      success: true,
      accountType,
      accountName,
      handle,
    });
  } catch (err) {
    console.error("Pending LinkedIn POST error:", err);
    return NextResponse.json(
      { error: "Failed to save selected LinkedIn account" },
      { status: 500 }
    );
  }
}
