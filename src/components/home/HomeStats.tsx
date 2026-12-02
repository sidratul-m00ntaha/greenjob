
"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchStats } from "@/lib/api";
import type { Stats } from "@/lib/types";
import { useRealtime } from "@/hooks/useRealtime";
import { StatSkeleton } from "@/components/ui/Skeletons";

// Statistics shown on the GreenPath homepage.
const tiles = [
  {
    key: "activeJobs",
    label: "Open Positions",
    accent: "text-forest",
  },
  {
    key: "companies",
    label: "Green Employers",
    accent: "text-sea",
  },
  {
    key: "newThisWeek",
    label: "New This Week",
    accent: "text-forest",
  },
  {
    key: "expiringSoon",
    label: "Closing Soon",
    accent: "text-sun",
  },
] as const;

export function HomeStats() {
  const [stats, setStats] = useState<Stats | null>(null);

  // Retrieve current job statistics from the API.
  const load = useCallback(() => {
    fetchStats()
      .then(setStats)
      .catch(() => {
        // Keep the existing statistics if refresh fails.
      });
  }, []);

  // Load statistics when the component first appears.
  useEffect(() => {
    load();
  }, [load]);

  // Refresh when the existing job system reports changes.
  useRealtime(load);

  return (
    <section
      aria-label="GreenPath job statistics"
      className="bg-white py-12 sm:py-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">

          {tiles.map((tile) => (
            <div
              key={tile.key}
              className="flex min-h-36 flex-col items-center justify-center rounded-2xl border border-deep/10 bg-white px-4 py-6 text-center shadow-sm transition-shadow hover:shadow-md"
            >
              {/* Statistic value */}
              {stats && (
                <span
                  className={`text-3xl font-extrabold sm:text-4xl ${tile.accent}`}
                >
                  {stats[tile.key]}
                </span>
              )}

              {/* Loading placeholder */}
              {!stats && <StatSkeleton />}

              {/* Statistic label */}
              <span className="mt-3 text-xs font-semibold uppercase tracking-wide text-deep/60 sm:text-sm">
                {tile.label}
              </span>
            </div>
          ))}

        </div>
      </div>
    </section>
  );
}
