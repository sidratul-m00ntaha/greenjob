"use client";

import { useEffect, useRef, useState } from "react";
import type { StoreEvent } from "@/lib/types";

/**
 * Subscribes to the /api/stream SSE endpoint and invokes `onChange`
 * whenever the job store changes. Returns connection status for the
 * live indicator. Reconnection is handled natively by EventSource.
 */
export function useRealtime(onChange?: (event: StoreEvent) => void): boolean {
  const [connected, setConnected] = useState(false);
  const handlerRef = useRef(onChange);
  handlerRef.current = onChange;

  useEffect(() => {
    const source = new EventSource("/api/stream");

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    source.onmessage = (message) => {
      const event = JSON.parse(message.data) as StoreEvent;
      if (event.type === "connected") {
        setConnected(true);
        return;
      }
      handlerRef.current?.(event);
    };

    return () => source.close();
  }, []);

  return connected;
}
