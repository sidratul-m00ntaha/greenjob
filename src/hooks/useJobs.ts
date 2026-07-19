"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { fetchJobs } from "@/lib/api";
import type { Job, JobsQuery } from "@/lib/types";
import { useRealtime } from "./useRealtime";

interface UseJobsResult {
  jobs: Job[];
  total: number;
  hasMore: boolean;
  loading: boolean; // first page for the current query
  loadingMore: boolean;
  error: string | null;
  live: boolean;
  loadMore: () => void;
}

/**
 * Fetches jobs for the given query with load-more pagination, and
 * transparently refetches everything loaded so far whenever the SSE
 * stream reports a change — this is what makes listings real-time.
 */
export function useJobs(query: JobsQuery): UseJobsResult {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef(1);
  const requestIdRef = useRef(0);
  const queryKey = JSON.stringify([query.q, query.location, query.category, query.status, query.featured, query.sort, query.limit]);
  const queryRef = useRef(query);
  queryRef.current = query;

  const load = useCallback(
    async (mode: "reset" | "more" | "refresh") => {
      const requestId = ++requestIdRef.current;
      const base = queryRef.current;
      const limit = base.limit ?? 9;
      try {
        if (mode === "reset") {
          pageRef.current = 1;
          setLoading(true);
          setError(null);
          const result = await fetchJobs({ ...base, page: 1, limit });
          if (requestId !== requestIdRef.current) return;
          setJobs(result.items);
          setTotal(result.total);
          setHasMore(result.hasMore);
        } else if (mode === "more") {
          setLoadingMore(true);
          const nextPage = pageRef.current + 1;
          const result = await fetchJobs({ ...base, page: nextPage, limit });
          if (requestId !== requestIdRef.current) return;
          pageRef.current = nextPage;
          setJobs((prev) => {
            const seen = new Set(prev.map((j) => j.id));
            return [...prev, ...result.items.filter((j) => !seen.has(j.id))];
          });
          setTotal(result.total);
          setHasMore(result.hasMore);
        } else {
          // realtime refresh: refetch every page loaded so far in one call
          const result = await fetchJobs({ ...base, page: 1, limit: limit * pageRef.current });
          if (requestId !== requestIdRef.current) return;
          setJobs(result.items);
          setTotal(result.total);
          setHasMore(result.hasMore);
        }
      } catch (e) {
        if (requestId !== requestIdRef.current) return;
        setError(e instanceof Error ? e.message : "Failed to load jobs");
      } finally {
        if (requestId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => void load("reset"), [queryKey, load]);

  const live = useRealtime(useCallback(() => void load("refresh"), [load]));
  const loadMore = useCallback(() => void load("more"), [load]);

  return { jobs, total, hasMore, loading, loadingMore, error, live, loadMore };
}
