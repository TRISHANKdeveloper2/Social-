import { SignJWT, jwtVerify } from "jose";
import type { PlanType, UserRole } from "./constants";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  plan: PlanType;
  organizationId: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is not defined");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
    plan: payload.plan,
    organizationId: payload.organizationId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(
  token: string | undefined | null
): Promise<SessionPayload | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.sub) return null;

    return {
      userId: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "",
      role: (payload.role as UserRole) || "user",
      plan: (payload.plan as PlanType) || "free",
      organizationId:
        typeof payload.organizationId === "string"
          ? payload.organizationId
          : null,
    };
  } catch {
    return null;
  }
}
