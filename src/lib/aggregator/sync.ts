import type { AggregatedJob, SyncInfo } from "../types";
import { applyExternalSync } from "../store";
import { activeSources } from "./index";

const globalSync = globalThis as unknown as { __greenjobSyncInflight?: Promise<SyncInfo> };

/**
 * Fetch all registered sources, then upsert/dedup/prune in one store pass.
 * Concurrent callers share the in-flight run. A source failure never wipes
 * previously aggregated jobs — its error is recorded and the rest proceed.
 */
export function runSync(): Promise<SyncInfo> {
  if (globalSync.__greenjobSyncInflight) return globalSync.__greenjobSyncInflight;
  globalSync.__greenjobSyncInflight = doSync().finally(() => {
    globalSync.__greenjobSyncInflight = undefined;
  });
  return globalSync.__greenjobSyncInflight;
}

async function doSync(): Promise<SyncInfo> {
  const collected: AggregatedJob[] = [];
  const errors: { source: string; message: string }[] = [];

  const enabled = activeSources();
  const results = await Promise.allSettled(
    enabled.map(async (source) => ({ source, jobs: await source.fetchJobs() }))
  );

  for (const [i, result] of results.entries()) {
    if (result.status === "fulfilled") {
      collected.push(...result.value.jobs);
    } else {
      errors.push({
        source: enabled[i].name,
        message: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  }

  const summary = await applyExternalSync(collected, errors);
  console.log(
    `[aggregator] sync done: +${summary.added} ~${summary.updated} -${summary.removed}` +
      (errors.length ? ` | errors: ${errors.map((e) => `${e.source}: ${e.message}`).join("; ")}` : "")
  );
  return summary;
}
