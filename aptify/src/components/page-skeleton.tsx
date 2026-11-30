// Shown instantly while a landlord/tenant page loads its data.
// Pure markup (no data fetching), so it can be prefetched and displayed right away.
export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-6" role="status" aria-label="Loading">
      {/* Page title + subtitle */}
      <div className="space-y-3">
        <div className="h-8 w-56 rounded-lg bg-slate-200" />
        <div className="h-4 w-80 max-w-full rounded-lg bg-slate-200" />
      </div>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-white p-5 shadow-sm">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-4 h-7 w-32 rounded bg-slate-200" />
          </div>
        ))}
      </div>

      {/* Main content block */}
      <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="h-5 w-40 rounded bg-slate-200" />
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 rounded-xl bg-slate-100" />
        ))}
      </div>

      <span className="sr-only">Loading…</span>
    </div>
  );
}
