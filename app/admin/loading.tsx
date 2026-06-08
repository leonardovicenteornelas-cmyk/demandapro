export default function AdminLoading() {
  return (
    <div className="space-y-8 animate-pulse">
      {/* Header skeleton */}
      <div>
        <div className="dp-skeleton h-8 w-48 mb-2" />
        <div className="dp-skeleton h-4 w-72" />
      </div>

      {/* Stat cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="dp-card p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="dp-skeleton h-3 w-20" />
              <div className="dp-skeleton h-9 w-9 rounded-xl" />
            </div>
            <div className="dp-skeleton h-8 w-16" />
          </div>
        ))}
      </div>

      {/* Content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="dp-card p-6">
          <div className="dp-skeleton h-5 w-36 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i}>
                <div className="dp-skeleton h-3 w-full mb-2" />
                <div className="dp-skeleton h-2 w-full rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="dp-card p-6">
          <div className="dp-skeleton h-5 w-36 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3 p-3">
                <div className="dp-skeleton h-2 w-2 rounded-full" />
                <div className="flex-1">
                  <div className="dp-skeleton h-3 w-32 mb-1" />
                  <div className="dp-skeleton h-2 w-24" />
                </div>
                <div className="dp-skeleton h-5 w-16 rounded-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
