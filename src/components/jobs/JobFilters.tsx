"use client";

import { useEffect, useState } from "react";
import { JOB_CATEGORIES } from "@/lib/types";

export interface FilterValues {
  q: string;
  location: string;
  category: string;
}

/**
 * Keyword / location / category filter bar. Text inputs are debounced
 * (300ms) so results filter as the user types without spamming the API.
 */
export function JobFilters({
  value,
  onChange,
}: {
  value: FilterValues;
  onChange: (next: FilterValues) => void;
}) {
  const [q, setQ] = useState(value.q);
  const [location, setLocation] = useState(value.location);

  useEffect(() => {
    const t = setTimeout(() => {
      if (q !== value.q || location !== value.location) {
        onChange({ ...value, q, location });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q, location, value, onChange]);

  const hasFilters = value.q || value.location || value.category;

  return (
    <div className="rounded-2xl border border-deep/5 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto]">
        <div className="relative">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-deep/40" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Job title, company, or keyword…"
            className="w-full rounded-xl border border-deep/10 bg-white py-2.5 pl-10 pr-3 text-sm text-deep placeholder:text-deep/40 focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
            aria-label="Search jobs"
          />
        </div>

        <div className="relative">
          <svg className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-deep/40" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <input
            type="search"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="Location (e.g. Dhaka, Remote)"
            className="w-full rounded-xl border border-deep/10 bg-white py-2.5 pl-10 pr-3 text-sm text-deep placeholder:text-deep/40 focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
            aria-label="Filter by location"
          />
        </div>

        <select
          value={value.category}
          onChange={(e) => onChange({ ...value, category: e.target.value })}
          className="w-full rounded-xl border border-deep/10 bg-white px-3 py-2.5 text-sm text-deep focus:border-lime focus:outline-none focus:ring-2 focus:ring-lime/30"
          aria-label="Filter by category"
        >
          <option value="">All categories</option>
          {JOB_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setQ("");
            setLocation("");
            onChange({ q: "", location: "", category: "" });
          }}
          disabled={!hasFilters}
          className="rounded-xl border border-deep/10 px-4 py-2.5 text-sm font-medium text-deep/70 transition-colors hover:border-canyon/40 hover:text-canyon disabled:cursor-not-allowed disabled:opacity-40"
        >
          Clear
        </button>
      </div>
    </div>
  );
}
