export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-3xl border border-dashed border-deep/15 bg-dirt/20 px-6 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-plant">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#029B1F" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          {/* sprout */}
          <path d="M12 21v-8" />
          <path d="M12 13c0-3.5-2.5-6-6-6 0 3.5 2.5 6 6 6z" />
          <path d="M12 10c0-3 2-5.5 5.5-5.5C17.5 8 15.5 10 12 10z" />
        </svg>
      </div>
      <h3 className="mt-5 text-lg font-semibold text-deep">{title}</h3>
      <p className="mt-2 max-w-sm text-sm font-light text-deep/60">{message}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
