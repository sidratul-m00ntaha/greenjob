import type { JobSource } from "./types";
import { reliefWebSource } from "./sources/reliefweb";
import { remotiveSource } from "./sources/remotive";
import { remoteOkSource } from "./sources/remoteok";
import { greenhouseSource } from "./sources/greenhouse";

/**
 * Registered aggregation sources. To integrate a new portal, add an adapter
 * in ./sources and list it here — nothing else needs to change.
 *
 * Note: BDJobs is intentionally NOT included. It offers no official API or
 * RSS feed, and its Terms of Service prohibit automated collection. If a
 * data partnership or written permission is obtained, add an adapter here.
 */
export const sources: JobSource[] = [
  reliefWebSource,
  remotiveSource,
  remoteOkSource,
  greenhouseSource,
];

/** Sources whose prerequisites (e.g. API credentials) are satisfied. */
export function activeSources(): JobSource[] {
  return sources.filter((s) => s.enabled?.() ?? true);
}
