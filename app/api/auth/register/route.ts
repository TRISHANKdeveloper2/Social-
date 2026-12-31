import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongodb";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { Organization, User } from "@/lib/models";
import { PLAN_CONFIG, PLAN_TYPES, USER_ROLES, USER_STATUS } from "@/lib/auth/constants";
import { hashPassword } from "@/lib/auth/password";
import { attachSessionCookie, serializeUser } from "@/lib/auth/session";
import { slugify } from "@/lib/serializers";

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().toLowerCase().email("Please enter a valid email"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(128),
  organizationName: z.string().trim().max(120).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const { name, email, password, organizationName } = parsed.data;
    await connectDB();
    await ensureBaseSeedData();

    const existing = await User.findOne({ email }).lean();
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const user = await User.create({
      name,
      email,
      passwordHash,
      role: USER_ROLES.USER,
      plan: PLAN_TYPES.FREE,
      status: USER_STATUS.ACTIVE,
      lastLoginAt: new Date(),
    });

    const orgLabel = organizationName?.trim() || `${name}'s Workspace`;
    const uniqueSlug = `${slugify(orgLabel)}-${user._id.toString().slice(-6)}`;
    const freeLimits = PLAN_CONFIG.free;

    const org = await Organization.create({
      name: orgLabel,
      slug: uniqueSlug,
      ownerId: user._id,
      plan: PLAN_TYPES.FREE,
      status: USER_STATUS.ACTIVE,
      maxUsers: freeLimits.maxUsers,
      maxChannels: freeLimits.maxChannels,
      maxScheduledPosts: freeLimits.maxScheduledPosts,
    });

    user.organizationId = org._id;
    await user.save();

    const response = NextResponse.json(
      {
        user: serializeUser(user),
        organization: {
          id: org._id.toString(),
          name: org.name,
          slug: org.slug,
          plan: org.plan,
          status: org.status,
        },
      },
      { status: 201 }
    );

    return attachSessionCookie(response, user);
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
