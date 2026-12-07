export function LoadingSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading weather data">
      {/* Hero Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-[380px] animate-pulse rounded-xl border border-slate-200 bg-slate-200/70 lg:col-span-7 dark:border-slate-800 dark:bg-slate-800/60" />
        <div className="h-[380px] animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="divide-y divide-slate-200/70 dark:divide-slate-800">
            <div className="h-28 p-6" />
            <div className="h-28 p-6" />
            <div className="grid grid-cols-3 gap-4 p-6">
              <div className="h-12 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-12 rounded bg-slate-100 dark:bg-slate-800" />
              <div className="h-12 rounded bg-slate-100 dark:bg-slate-800" />
            </div>
          </div>
        </div>
      </div>

      {/* Forecast Skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-7 dark:border-slate-800 dark:bg-slate-900" />
        <div className="h-80 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-5 dark:border-slate-800 dark:bg-slate-900" />
      </div>
    </div>
  );
}
