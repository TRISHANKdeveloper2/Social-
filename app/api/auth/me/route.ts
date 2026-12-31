import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongodb";
import { Organization, User } from "@/lib/models";
import { canUseAIFeatures } from "@/lib/auth/constants";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  attachSessionCookie,
  getCurrentUser,
  requireAuth,
  serializeUser,
} from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ user: null, organization: null, canUseAI: false });
    }

    const organization = user.organizationId
      ? await Organization.findById(user.organizationId).lean()
      : null;

    return NextResponse.json({
      user: serializeUser(user),
      organization: organization
        ? {
            id: organization._id.toString(),
            name: organization.name,
            slug: organization.slug,
            plan: organization.plan,
            status: organization.status,
            maxUsers: organization.maxUsers,
            maxChannels: organization.maxChannels,
            maxScheduledPosts: organization.maxScheduledPosts,
          }
        : null,
      canUseAI: canUseAIFeatures(user.plan, user.role),
    });
  } catch (error) {
    console.error("Get session user error:", error);
    return NextResponse.json(
      { error: "Failed to load profile" },
      { status: 500 }
    );
  }
}

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(6).max(128).optional(),
});

export async function PATCH(request: NextRequest) {
  try {
    const { user, error } = await requireAuth();
    if (error) return error;

    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    await connectDB();
    const dbUser = await User.findById(user._id).select("+passwordHash");
    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (parsed.data.name) {
      dbUser.name = parsed.data.name;
    }

    if (parsed.data.newPassword) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password" },
          { status: 400 }
        );
      }
      const matches = await verifyPassword(
        parsed.data.currentPassword,
        dbUser.passwordHash
      );
      if (!matches) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }
      dbUser.passwordHash = await hashPassword(parsed.data.newPassword);
    }

    await dbUser.save();

    const response = NextResponse.json({
      user: serializeUser(dbUser),
      canUseAI: canUseAIFeatures(dbUser.plan, dbUser.role),
    });

    return attachSessionCookie(response, dbUser);
  } catch (error) {
    console.error("Update profile error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
