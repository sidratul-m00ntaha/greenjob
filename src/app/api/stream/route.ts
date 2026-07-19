import { NextRequest } from "next/server";
import { subscribe } from "@/lib/store";
import type { StoreEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Server-Sent Events stream. Every connected client receives a "change"
 * event whenever a job is created, updated, or deleted, so all pages can
 * refresh their data instantly without polling.
 */
export async function GET(request: NextRequest) {
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      const send = (event: StoreEvent) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // controller already closed; unsubscribe handles cleanup
        }
      };

      send({ type: "connected", at: new Date().toISOString() });
      const unsubscribe = subscribe(send);

      // comment-only heartbeat keeps proxies from closing the idle stream
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          cleanup();
        }
      }, 25000);

      const cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
