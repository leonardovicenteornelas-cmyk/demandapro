export default function AssessorLoading() {
  return (
    <div className="space-y-6 animate-pulse pt-2">
      {/* Greeting skeleton */}
      <div>
        <div className="dp-skeleton h-4 w-12 mb-1" />
        <div className="dp-skeleton h-7 w-40" />
      </div>

      {/* CTA skeleton */}
      <div className="dp-skeleton h-40 w-full rounded-xl" />

      {/* List skeleton */}
      <div>
        <div className="dp-skeleton h-3 w-28 mb-3" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="dp-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="dp-skeleton h-3 w-8" />
                    <div className="dp-skeleton h-4 w-14 rounded-full" />
                  </div>
                  <div className="dp-skeleton h-4 w-36 mb-1" />
                  <div className="dp-skeleton h-3 w-48" />
                </div>
                <div className="dp-skeleton h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
