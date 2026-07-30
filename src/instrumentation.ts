export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startAggregationScheduler } = await import("./lib/aggregator/scheduler");
    startAggregationScheduler();
  }
}
