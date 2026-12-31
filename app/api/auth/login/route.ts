import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db/mongodb";
import { ensureBaseSeedData } from "@/lib/db/seed";
import { Organization, User } from "@/lib/models";
import { USER_STATUS } from "@/lib/auth/constants";
import { verifyPassword } from "@/lib/auth/password";
import { attachSessionCookie, serializeUser } from "@/lib/auth/session";

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Please enter your email or username"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse({
      email: body?.email ?? body?.username ?? "",
      password: body?.password ?? "",
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid credentials" },
        { status: 400 }
      );
    }

    const { email: identifier, password } = parsed.data;
    await connectDB();
    await ensureBaseSeedData();

    const query = identifier.includes("@")
      ? { email: identifier }
      : { $or: [{ username: identifier }, { email: identifier }] };

    const user = await User.findOne(query).select("+passwordHash");
    if (!user) {
      return NextResponse.json(
        { error: "Invalid email/username or password" },
        { status: 401 }
      );
    }

    if (user.status !== USER_STATUS.ACTIVE) {
      return NextResponse.json(
        { error: "Your account has been suspended. Contact an administrator." },
        { status: 403 }
      );
    }

    const isValid = await verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email/username or password" },
        { status: 401 }
      );
    }

    user.lastLoginAt = new Date();
    await user.save();

    const organization = user.organizationId
      ? await Organization.findById(user.organizationId).lean()
      : null;

    const response = NextResponse.json({
      user: serializeUser(user),
      organization: organization
        ? {
            id: organization._id.toString(),
            name: organization.name,
            slug: organization.slug,
            plan: organization.plan,
            status: organization.status,
          }
        : null,
    });

    return attachSessionCookie(response, user);
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Failed to sign in" },
      { status: 500 }
    );
  }
}
