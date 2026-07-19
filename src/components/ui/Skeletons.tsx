export function JobCardSkeleton() {
  return (
    <div className="rounded-2xl border border-deep/5 bg-white p-6 shadow-sm">
      <div className="skeleton h-5 w-24 rounded-full" />
      <div className="skeleton mt-4 h-6 w-3/4 rounded-md" />
      <div className="skeleton mt-2 h-4 w-1/2 rounded-md" />
      <div className="mt-5 space-y-2">
        <div className="skeleton h-4 w-full rounded-md" />
        <div className="skeleton h-4 w-2/3 rounded-md" />
      </div>
      <div className="mt-5 flex justify-between">
        <div className="skeleton h-4 w-24 rounded-md" />
        <div className="skeleton h-4 w-20 rounded-md" />
      </div>
    </div>
  );
}

export function JobGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 rounded-xl border border-deep/5 bg-white p-4">
          <div className="skeleton h-5 w-1/3 rounded-md" />
          <div className="skeleton h-5 w-1/5 rounded-md" />
          <div className="skeleton h-5 w-1/6 rounded-md" />
          <div className="skeleton ml-auto h-5 w-20 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function TimelineSkeleton() {
  return (
    <div className="space-y-8">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i}>
          <div className="skeleton h-5 w-40 rounded-md" />
          <div className="mt-4 space-y-3">
            <div className="skeleton h-20 w-full rounded-2xl" />
            <div className="skeleton h-20 w-full rounded-2xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function StatSkeleton() {
  return <div className="skeleton h-10 w-20 rounded-md" />;
}
