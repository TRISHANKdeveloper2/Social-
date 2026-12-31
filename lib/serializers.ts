import type { Types } from "mongoose";

function toIdString(val: unknown): string {
  if (!val) return "";
  if (typeof val === "string") return val;
  if (typeof (val as Types.ObjectId).toString === "function") {
    return (val as Types.ObjectId).toString();
  }
  return String(val);
}

function toIsoString(val: unknown): string | null {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString();
  if (typeof val === "string") return val;
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializePostDoc(doc: any) {
  const uc = doc.user_channel_id;
  const isPopulatedChannel = uc && typeof uc === "object" && "channel_type_id" in uc;
  const ct = isPopulatedChannel ? uc.channel_type_id : null;
  const isPopulatedType = ct && typeof ct === "object" && "type" in ct;

  return {
    id: toIdString(doc._id),
    user_id: toIdString(doc.user_id),
    content: doc.content,
    images: Array.isArray(doc.images) ? doc.images : [],
    video_url: doc.video_url ?? null,
    scheduled_at: toIsoString(doc.scheduled_at) ?? new Date().toISOString(),
    status: doc.status,
    published_at: toIsoString(doc.published_at),
    published_url: doc.published_url ?? null,
    error_message: doc.error_message ?? null,
    user_channel_id: isPopulatedChannel ? toIdString(uc._id) : toIdString(uc),
    user_channels: isPopulatedChannel
      ? {
          id: toIdString(uc._id),
          handle: uc.handle ?? null,
          profile_image: uc.profile_image ?? null,
          profile_url: uc.profile_url ?? null,
          channel_type_id: isPopulatedType
            ? toIdString(ct._id)
            : toIdString(uc.channel_type_id),
          provider_account_id: uc.provider_account_id ?? null,
          channel_types: isPopulatedType
            ? {
                id: toIdString(ct._id),
                type: ct.type,
                name: ct.name,
                color: ct.color,
                character_limit: ct.character_limit,
              }
            : undefined,
        }
      : undefined,
    created_at: toIsoString(doc.createdAt) ?? new Date().toISOString(),
    updated_at: toIsoString(doc.updatedAt) ?? new Date().toISOString(),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeIdeaDoc(doc: any) {
  return {
    id: toIdString(doc._id),
    title: doc.title,
    description: doc.description ?? "",
    images: Array.isArray(doc.images) ? doc.images : [],
    columnId: toIdString(doc.group_id),
    sortOrder: typeof doc.sort_order === "number" ? doc.sort_order : 0,
  };
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "workspace";
}
