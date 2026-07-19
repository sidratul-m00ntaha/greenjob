"use client";

import { daysUntil } from "@/lib/types";

/** Compact deadline countdown, colored by urgency. */
export function DeadlineChip({ deadline }: { deadline: string }) {
  const days = daysUntil(deadline);
  const date = new Date(deadline).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  let tone = "text-deep/60";
  let label = `${days} days left`;
  if (days < 0) {
    tone = "text-deep/40";
    label = "Closed";
  } else if (days === 0) {
    tone = "text-canyon font-semibold";
    label = "Closes today";
  } else if (days <= 3) {
    tone = "text-canyon font-semibold";
  } else if (days <= 7) {
    tone = "text-sun font-medium";
  }

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs ${tone}`} title={`Deadline: ${date}`}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 3" />
      </svg>
      {label} · {date}
    </span>
  );
}
