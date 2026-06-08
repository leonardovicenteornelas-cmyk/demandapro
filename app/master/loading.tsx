export default function MasterLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Header skeleton */}
      <div>
        <div className="dp-skeleton h-8 w-40 mb-2" />
        <div className="dp-skeleton h-4 w-64" />
      </div>

      {/* Stat cards skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="dp-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="dp-skeleton h-4 w-24" />
              <div className="dp-skeleton h-10 w-10 rounded-xl" />
            </div>
            <div className="dp-skeleton h-8 w-16" />
          </div>
        ))}
      </div>

      {/* Table skeleton */}
      <div className="dp-card p-6">
        <div className="dp-skeleton h-5 w-40 mb-4" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-4 py-3 border-b" style={{ borderColor: '#E2E8F0' }}>
              <div className="dp-skeleton h-4 w-32" />
              <div className="dp-skeleton h-4 w-16" />
              <div className="dp-skeleton h-4 w-48" />
              <div className="dp-skeleton h-5 w-14 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
