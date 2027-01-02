export function OverviewSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-24 rounded-2xl border border-border bg-surface" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-52 rounded-2xl border border-border bg-surface" />
        <div className="lg:col-span-5 h-52 rounded-2xl border border-border bg-surface" />
      </div>
    </div>
  );
}

export function ExamsSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-12 w-full max-w-md rounded-xl bg-surface border border-border" />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-52 rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}

export function LeaderboardSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="h-44 rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-16 rounded-xl border border-border bg-surface"
          />
        ))}
      </div>
    </div>
  );
}

export function PerformanceSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-44 rounded-lg bg-surface border border-border" />
        <div className="h-4 w-72 rounded-md bg-surface border border-border" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl border border-border bg-surface"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-64 rounded-2xl border border-border bg-surface" />
        <div className="lg:col-span-5 h-64 rounded-2xl border border-border bg-surface" />
      </div>
      <div className="h-56 rounded-2xl border border-border bg-surface" />
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-32 rounded-2xl border border-border bg-surface" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 h-80 rounded-2xl border border-border bg-surface" />
        <div className="lg:col-span-5 h-64 rounded-2xl border border-border bg-surface" />
      </div>
    </div>
  );
}
