import { USER_ROLES } from "@/lib/auth/constants";
import { CustomRole, Organization, type IUser } from "@/lib/models";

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

export const WORKSPACE_PERMISSIONS = [
  {
    key: "ideas:view",
    label: "View Ideas",
    description: "Read content ideas on the Kanban board",
  },
  {
    key: "ideas:manage",
    label: "Manage Ideas",
    description: "Create, edit, drag, and delete ideas",
  },
  {
    key: "posts:view",
    label: "View Posts",
    description: "View calendar, drafts, and scheduled posts",
  },
  {
    key: "posts:create",
    label: "Create & Edit Posts",
    description: "Draft and schedule social media posts",
  },
  {
    key: "posts:publish",
    label: "Publish Posts Now",
    description: "Trigger immediate real publishing to social channels",
  },
  {
    key: "channels:connect",
    label: "Connect Channels",
    description: "Connect and disconnect allowed social accounts",
  },
] as const;

export type WorkspacePermission = (typeof WORKSPACE_PERMISSIONS)[number]["key"];

export const ALL_WORKSPACE_PERMISSION_KEYS: WorkspacePermission[] =
  WORKSPACE_PERMISSIONS.map((p) => p.key);

export function normalizePermissions(input: string[]): WorkspacePermission[] {
  const validSet = new Set<string>(ALL_WORKSPACE_PERMISSION_KEYS);
  const out = new Set<WorkspacePermission>();
  for (const raw of input) {
    if (validSet.has(raw)) {
      out.add(raw as WorkspacePermission);
    }
  }
  return Array.from(out);
}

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

export function intersectChannelLists(
  a: string[] | null,
  b: string[] | null
): string[] | null {
  if (a === null && b === null) return null;
  if (a === null) return b;
  if (b === null) return a;
  const bSet = new Set(b.map((c) => c.toUpperCase()));
  return a.map((c) => c.toUpperCase()).filter((c) => bSet.has(c));
}

/**
 * Resolves the effective allowed channel type keys for a user.
 * Returns `null` when ALL enabled platforms are allowed.
 *
 * Hierarchy:
 * 1. super_admin -> null (all)
 * 2. user.allowed_channels (explicit Super Admin override)
 * 3. intersect(organization.allowed_channels, customRole.allowed_channels)
 */
export async function getEffectiveAllowedChannels(
  user: Pick<
    IUser,
    "role" | "allowed_channels" | "organizationId" | "customRoleId"
  >
): Promise<string[] | null> {
  if (user.role === USER_ROLES.SUPER_ADMIN) {
    return null;
  }

  if (Array.isArray(user.allowed_channels)) {
    return user.allowed_channels.map((c) => String(c).toUpperCase());
  }

  let orgAllowed: string[] | null = null;
  if (user.organizationId) {
    const org = await Organization.findById(user.organizationId)
      .select("allowed_channels")
      .lean();
    if (org && Array.isArray(org.allowed_channels)) {
      orgAllowed = org.allowed_channels.map((c) => String(c).toUpperCase());
    }
  }

  let roleAllowed: string[] | null = null;
  if (user.role === USER_ROLES.USER && user.customRoleId) {
    const role = await CustomRole.findById(user.customRoleId)
      .select("allowed_channels organizationId")
      .lean();
    if (
      role &&
      (!user.organizationId ||
        role.organizationId.toString() === user.organizationId.toString()) &&
      Array.isArray(role.allowed_channels)
    ) {
      roleAllowed = role.allowed_channels.map((c) => String(c).toUpperCase());
    }
  }

  return intersectChannelLists(orgAllowed, roleAllowed);
}

export async function isChannelAllowedForUser(
  user: Pick<
    IUser,
    "role" | "allowed_channels" | "organizationId" | "customRoleId"
  >,
  channelType: string
): Promise<boolean> {
  const allowed = await getEffectiveAllowedChannels(user);
  if (allowed === null) return true;
  return allowed.includes(channelType.toUpperCase());
}

/**
 * Resolves effective workspace permissions for a user.
 * - super_admin & admin get all workspace permissions inside their scope.
 * - user with a customRoleId gets only that role's permissions.
 * - standard user without customRoleId gets default full workspace permissions.
 */
export async function getEffectiveWorkspacePermissions(
  user: Pick<IUser, "role" | "customRoleId" | "organizationId">
): Promise<WorkspacePermission[]> {
  if (
    user.role === USER_ROLES.SUPER_ADMIN ||
    user.role === USER_ROLES.ADMIN
  ) {
    return [...ALL_WORKSPACE_PERMISSION_KEYS];
  }

  if (user.customRoleId) {
    const role = await CustomRole.findById(user.customRoleId)
      .select("permissions organizationId")
      .lean();
    if (
      role &&
      (!user.organizationId ||
        role.organizationId.toString() === user.organizationId.toString())
    ) {
      return normalizePermissions(role.permissions || []);
    }
  }

  return [...ALL_WORKSPACE_PERMISSION_KEYS];
}

export async function hasWorkspacePermission(
  user: Pick<IUser, "role" | "customRoleId" | "organizationId">,
  permission: WorkspacePermission
): Promise<boolean> {
  const perms = await getEffectiveWorkspacePermissions(user);
  return perms.includes(permission);
}
