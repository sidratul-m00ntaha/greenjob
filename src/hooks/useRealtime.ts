"use client";

import { useEffect, useRef, useState } from "react";
import type { StoreEvent } from "@/lib/types";

/**
 * Shared SSE connection to /api/stream — one EventSource per browser tab,
 * no matter how many components subscribe. Browsers allow only ~6 parallel
 * HTTP/1.1 connections per origin, so per-component EventSources exhaust
 * the pool and starve regular fetches.
 */
const listeners = new Set<(event: StoreEvent) => void>();
const statusListeners = new Set<(connected: boolean) => void>();
let source: EventSource | null = null;
let isConnected = false;

function setConnected(value: boolean) {
  if (isConnected === value) return;
  isConnected = value;
  statusListeners.forEach((fn) => fn(value));
}

function ensureConnection() {
  if (source) return;
  source = new EventSource("/api/stream");
  source.onopen = () => setConnected(true);
  source.onerror = () => setConnected(false); // EventSource reconnects on its own
  source.onmessage = (message) => {
    const event = JSON.parse(message.data) as StoreEvent;
    if (event.type === "connected") {
      setConnected(true);
      return;
    }
    listeners.forEach((fn) => fn(event));
  };
}

function releaseConnection() {
  if (listeners.size === 0 && statusListeners.size === 0 && source) {
    source.close();
    source = null;
    isConnected = false;
  }
}

/**
 * Subscribes to store change events and returns live connection status.
 */
export function useRealtime(onChange?: (event: StoreEvent) => void): boolean {
  const [connected, setConnectedState] = useState(isConnected);
  const handlerRef = useRef(onChange);
  handlerRef.current = onChange;

  useEffect(() => {
    const listener = (event: StoreEvent) => handlerRef.current?.(event);
    listeners.add(listener);
    statusListeners.add(setConnectedState);
    ensureConnection();
    setConnectedState(isConnected);

    return () => {
      listeners.delete(listener);
      statusListeners.delete(setConnectedState);
      releaseConnection();
    };
  }, []);

  return connected;
}
