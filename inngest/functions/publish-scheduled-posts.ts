import { inngest } from "../client";
import { processDueScheduledPosts, publishPostById } from "@/lib/social-publisher";

export const publishScheduledPostsCron = inngest.createFunction(
  {
    id: "publish-scheduled-posts-cron",
    name: "Publish Scheduled Posts",
    triggers: [{ cron: "*/10 * * * *" }],
  },
  async ({ step, logger }) => {
    const summary = await step.run("process-due-scheduled-posts", async () => {
      return processDueScheduledPosts();
    });
    logger.info("Processed due scheduled posts", summary);
    return summary;
  }
);

export const publishScheduledPost = inngest.createFunction(
  {
    id: "publish-scheduled-post",
    name: "Publish Scheduled Post",
    triggers: { event: "post/publish.requested" },
  },
  async ({ event, step, logger }) => {
    const result = await step.run("publish-single-post", async () => {
      return publishPostById(event.data.postId);
    });
    logger.info("Publish single post result", result);
    if (!result.published && !result.skipped) {
      throw new Error(result.error || "Failed to publish post");
    }
    return result;
  }
);