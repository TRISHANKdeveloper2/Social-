import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongodb";
import { User, type IUser } from "@/lib/models";
import {
  SESSION_COOKIE_NAME,
  USER_ROLES,
  USER_STATUS,
  type UserRole,
} from "./constants";
import {
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from "./jwt";

const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function getCurrentUser(): Promise<IUser | null> {
  const session = await getSession();
  if (!session) return null;

  await connectDB();
  const user = await User.findById(session.userId);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    return null;
  }

  return user;
}

export function buildSessionPayload(user: IUser): SessionPayload {
  return {
    userId: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    plan: user.plan,
    organizationId: user.organizationId ? user.organizationId.toString() : null,
  };
}

export function serializeUser(user: IUser) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    plan: user.plan,
    status: user.status,
    avatarUrl: user.avatarUrl ?? null,
    organizationId: user.organizationId ? user.organizationId.toString() : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function attachSessionCookie(
  response: NextResponse,
  user: IUser
): Promise<NextResponse> {
  const token = await signSessionToken(buildSessionPayload(user));
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

export function clearSessionCookie(response: NextResponse): NextResponse {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

export async function requireAuth(): Promise<
  | { user: IUser; error: null }
  | { user: null; error: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      user: null,
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user, error: null };
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<
  | { user: IUser; error: null }
  | { user: null; error: NextResponse }
> {
  const authResult = await requireAuth();
  if (authResult.error) return authResult;

  if (
    authResult.user.role !== USER_ROLES.SUPER_ADMIN &&
    !allowedRoles.includes(authResult.user.role)
  ) {
    return {
      user: null,
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }

  return authResult;
}
