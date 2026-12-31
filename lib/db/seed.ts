import { connectDB } from "@/lib/db/mongodb";
import { ChannelType, IdeaGroup } from "@/lib/models";

export const DEFAULT_CHANNEL_TYPES = [
  { type: "TWITTER", name: "Twitter / X", color: "#000000", character_limit: 280 },
  { type: "LINKEDIN", name: "LinkedIn", color: "#2867b2", character_limit: 3000 },
  { type: "INSTAGRAM", name: "Instagram", color: "#E4405F", character_limit: 2200 },
  { type: "THREADS", name: "Threads", color: "#000000", character_limit: 500 },
  { type: "FACEBOOK", name: "Facebook", color: "#1877F2", character_limit: 63206 },
  { type: "BLUESKY", name: "Bluesky", color: "#1285fe", character_limit: 300 },
  { type: "YOUTUBE", name: "YouTube", color: "#FF0000", character_limit: 100 },
  { type: "TIKTOK", name: "Tiktok", color: "#000000", character_limit: 100 },
] as const;

export const DEFAULT_IDEA_GROUPS = [
  { name: "Unassigned", sort_order: 0 },
  { name: "To Do", sort_order: 1 },
  { name: "In Progress", sort_order: 2 },
  { name: "Done", sort_order: 3 },
] as const;

let seedPromise: Promise<void> | null = null;

/**
 * Ensures base lookup collections (`channeltypes` and `ideagroups`) exist.
 * Idempotent and safe to call from API routes.
 */
export async function ensureBaseSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      await connectDB();

      const [channelCount, groupCount] = await Promise.all([
        ChannelType.estimatedDocumentCount(),
        IdeaGroup.estimatedDocumentCount(),
      ]);

      if (channelCount === 0) {
        await ChannelType.bulkWrite(
          DEFAULT_CHANNEL_TYPES.map((ct) => ({
            updateOne: {
              filter: { type: ct.type },
              update: { $setOnInsert: { ...ct, is_enabled: true } },
              upsert: true,
            },
          }))
        );
      }

      if (groupCount === 0) {
        await IdeaGroup.bulkWrite(
          DEFAULT_IDEA_GROUPS.map((g) => ({
            updateOne: {
              filter: { name: g.name },
              update: { $setOnInsert: g },
              upsert: true,
            },
          }))
        );
      }
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }

  return seedPromise;
}
