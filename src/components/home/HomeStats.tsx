"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchStats } from "@/lib/api";
import type { Stats } from "@/lib/types";
import { useRealtime } from "@/hooks/useRealtime";
import { StatSkeleton } from "@/components/ui/Skeletons";

const tiles = [
  { key: "activeJobs", label: "Open positions", accent: "text-forest" },
  { key: "companies", label: "Green employers", accent: "text-sea" },
  { key: "newThisWeek", label: "New this week", accent: "text-forest" },
  { key: "expiringSoon", label: "Closing soon", accent: "text-sun" },
] as const;

export function HomeStats() {
  const [stats, setStats] = useState<Stats | null>(null);

  const load = useCallback(() => {
    fetchStats().then(setStats).catch(() => {});
  }, []);

  useEffect(load, [load]);
  useRealtime(load);

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="-mt-10 grid grid-cols-2 gap-4 rounded-3xl border border-deep/5 bg-white p-6 shadow-lg sm:p-8 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.key} className="flex flex-col items-center py-2 text-center">
            {stats ? (
              <span className={`text-3xl font-extrabold sm:text-4xl ${tile.accent}`}>
                {stats[tile.key]}
              </span>
            ) : (
              <StatSkeleton />
            )}
            <span className="mt-1.5 text-xs font-medium uppercase tracking-wide text-deep/50 sm:text-sm">
              {tile.label}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
