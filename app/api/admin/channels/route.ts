import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { z } from "zod";
import { USER_ROLES } from "@/lib/auth/constants";
import { requireRole } from "@/lib/auth/session";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { ChannelType } from "@/lib/models";

export async function GET() {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    await ensureBaseSeedData();
    const channels = await ChannelType.find({}).sort({ createdAt: 1 }).lean();

    return NextResponse.json({
      channels: channels.map((c) => ({
        id: c._id.toString(),
        type: c.type,
        name: c.name,
        color: c.color,
        character_limit: c.character_limit,
        is_enabled: c.is_enabled,
      })),
    });
  } catch (err) {
    console.error("Admin list channels error:", err);
    return NextResponse.json(
      { error: "Failed to fetch channel types" },
      { status: 500 }
    );
  }
}

const patchChannelSchema = z.object({
  id: z.string(),
  is_enabled: z.boolean().optional(),
  character_limit: z.number().int().min(10).max(100000).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { error } = await requireRole([USER_ROLES.SUPER_ADMIN]);
    if (error) return error;

    const body = await request.json();
    const parsed = patchChannelSchema.safeParse(body);
    if (!parsed.success || !mongoose.isValidObjectId(parsed.data.id)) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const update: Record<string, unknown> = {};
    if (typeof parsed.data.is_enabled === "boolean") {
      update.is_enabled = parsed.data.is_enabled;
    }
    if (typeof parsed.data.character_limit === "number") {
      update.character_limit = parsed.data.character_limit;
    }

    const updated = await ChannelType.findByIdAndUpdate(
      parsed.data.id,
      { $set: update },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { error: "Channel type not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      channel: {
        id: updated._id.toString(),
        type: updated.type,
        name: updated.name,
        color: updated.color,
        character_limit: updated.character_limit,
        is_enabled: updated.is_enabled,
      },
    });
  } catch (err) {
    console.error("Admin update channel error:", err);
    return NextResponse.json(
      { error: "Failed to update channel type" },
      { status: 500 }
    );
  }
}
