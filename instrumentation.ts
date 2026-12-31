declare global {
  var __socialSchedulerStarted: boolean | undefined;
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;
  if (global.__socialSchedulerStarted) return;

  global.__socialSchedulerStarted = true;

  const { processDueScheduledPosts } = await import("@/lib/social-publisher");

  const runTick = async () => {
    try {
      const result = await processDueScheduledPosts();
      if (result.processed > 0) {
        console.log(
          `[scheduler] processed=${result.processed} published=${result.published} failed=${result.failed}`
        );
      }
    } catch (err) {
      console.error("[scheduler] tick error:", err);
    }
  };

  // Run an initial catch-up shortly after server boot, then every 60 seconds
  setTimeout(runTick, 10_000).unref?.();
  setInterval(runTick, 60_000).unref?.();
}
