export const SESSION_COOKIE_NAME =
  process.env.SESSION_COOKIE_NAME || "lemon_session";

export const USER_ROLES = {
  SUPER_ADMIN: "super_admin",
  ADMIN: "admin",
  USER: "user",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const PLAN_TYPES = {
  FREE: "free",
  PRO: "pro",
  PREMIUM: "premium",
} as const;

export type PlanType = (typeof PLAN_TYPES)[keyof typeof PLAN_TYPES];

export const USER_STATUS = {
  ACTIVE: "active",
  SUSPENDED: "suspended",
} as const;

export type UserStatus = (typeof USER_STATUS)[keyof typeof USER_STATUS];

export const PLAN_CONFIG: Record<
  PlanType,
  {
    name: string;
    price: string;
    description: string;
    maxScheduledPosts: number; // -1 = unlimited
    maxChannels: number; // -1 = unlimited
    maxUsers: number; // -1 = unlimited
    aiEnabled: boolean;
    features: string[];
  }
> = {
  free: {
    name: "Free",
    price: "$0",
    description: "Get started with core social scheduling.",
    maxScheduledPosts: 4,
    maxChannels: 2,
    maxUsers: 1,
    aiEnabled: false,
    features: [
      "Up to 4 scheduled posts",
      "Connect up to 2 channels",
      "Kanban ideas board",
      "Calendar & list views",
    ],
  },
  pro: {
    name: "Pro",
    price: "$19",
    description: "For creators and growing teams.",
    maxScheduledPosts: -1,
    maxChannels: 8,
    maxUsers: 5,
    aiEnabled: true,
    features: [
      "Unlimited scheduled posts",
      "Connect all 8 channels",
      "AI Post Assistant",
      "AI Content Idea Generator",
      "Up to 5 team members",
    ],
  },
  premium: {
    name: "Premium",
    price: "$49",
    description: "Full SaaS workspace with priority controls.",
    maxScheduledPosts: -1,
    maxChannels: -1,
    maxUsers: -1,
    aiEnabled: true,
    features: [
      "Everything in Pro",
      "Unlimited team members",
      "Organization admin controls",
      "Priority publishing queue",
      "Dedicated support",
    ],
  },
};

export function canUseAIFeatures(plan?: string | null, role?: string | null): boolean {
  if (role === USER_ROLES.SUPER_ADMIN) return true;
  return plan === PLAN_TYPES.PRO || plan === PLAN_TYPES.PREMIUM;
}

export function isAdminRole(role?: string | null): boolean {
  return role === USER_ROLES.SUPER_ADMIN || role === USER_ROLES.ADMIN;
}

export function isSuperAdminRole(role?: string | null): boolean {
  return role === USER_ROLES.SUPER_ADMIN;
}
