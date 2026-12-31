import { USER_ROLES } from "@/lib/auth/constants";
import { Organization, type IUser } from "@/lib/models";

export const VALID_CHANNEL_TYPE_KEYS = [
  "TWITTER",
  "LINKEDIN",
  "INSTAGRAM",
  "THREADS",
  "FACEBOOK",
  "BLUESKY",
  "YOUTUBE",
  "TIKTOK",
] as const;

export function normalizeAllowedChannels(
  input: string[] | null | undefined
): string[] | null {
  if (input === null || input === undefined) return null;
  const set = new Set<string>();
  for (const raw of input) {
    const upper = String(raw).trim().toUpperCase();
    if (upper) set.add(upper);
  }
  return Array.from(set);
}

/**
 * Resolves the effective allowed channel type keys for a user.
 * Returns `null` when ALL enabled platforms are allowed.
 * Returns `string[]` (possibly empty) when explicitly restricted.
 */
export async function getEffectiveAllowedChannels(
  user: Pick<IUser, "role" | "allowed_channels" | "organizationId">
): Promise<string[] | null> {
  // Super Admin always has access to all enabled platforms
  if (user.role === USER_ROLES.SUPER_ADMIN) {
    return null;
  }

  // Explicit user-level override takes precedence
  if (Array.isArray(user.allowed_channels)) {
    return user.allowed_channels.map((c) => String(c).toUpperCase());
  }

  // Otherwise inherit from the user's Organization
  if (user.organizationId) {
    const org = await Organization.findById(user.organizationId)
      .select("allowed_channels")
      .lean();
    if (org && Array.isArray(org.allowed_channels)) {
      return org.allowed_channels.map((c) => String(c).toUpperCase());
    }
  }

  return null;
}

export async function isChannelAllowedForUser(
  user: Pick<IUser, "role" | "allowed_channels" | "organizationId">,
  channelType: string
): Promise<boolean> {
  const allowed = await getEffectiveAllowedChannels(user);
  if (allowed === null) return true;
  return allowed.includes(channelType.toUpperCase());
}
