import { runSync } from "./sync";

const globalSched = globalThis as unknown as { __greenjobScheduler?: boolean };

/**
 * Starts the periodic aggregation loop. Called once from instrumentation.ts
 * when the server boots; the globalThis guard prevents duplicates under
 * dev-mode HMR. Interval configurable via AGGREGATION_INTERVAL_MINUTES
 * (default 180 = every 3 hours).
 */
export function startAggregationScheduler(): void {
  if (globalSched.__greenjobScheduler) return;
  globalSched.__greenjobScheduler = true;

  const minutes = Math.max(15, Number(process.env.AGGREGATION_INTERVAL_MINUTES) || 180);
  const run = () => runSync().catch((e) => console.error("[aggregator] sync failed:", e));

  // small delay so the server finishes booting before the first fetch
  setTimeout(run, 5000);
  setInterval(run, minutes * 60 * 1000);
  console.log(`[aggregator] scheduler started (every ${minutes} min)`);
}
