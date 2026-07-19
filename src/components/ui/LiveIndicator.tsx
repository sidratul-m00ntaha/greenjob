export function LiveIndicator({ connected }: { connected: boolean }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-deep/10 px-3 py-1 text-xs font-medium text-deep/70"
      title={connected ? "Real-time updates connected" : "Reconnecting…"}
    >
      <span
        className={`h-2 w-2 rounded-full ${connected ? "live-dot bg-lime" : "bg-stone"}`}
      />
      {connected ? "Live" : "Connecting…"}
    </span>
  );
}
