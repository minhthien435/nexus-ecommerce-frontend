export default function CartSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-pulse">
      {/* Left items column skeleton */}
      <div className="lg:col-span-8 flex flex-col gap-4">
        {[1, 2, 3].map((key) => (
          <div key={key} className="rounded border border-line bg-surface p-4">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-line">
              <div className="w-40 h-4 bg-surface-container rounded" />
              <div className="w-20 h-3 bg-surface-container rounded" />
            </div>
            <div className="flex gap-4 items-center">
              <div className="w-20 h-20 bg-surface-container rounded shrink-0" />
              <div className="flex-1 flex flex-col gap-2">
                <div className="w-3/4 h-4 bg-surface-container rounded" />
                <div className="w-1/3 h-3 bg-surface-container rounded" />
              </div>
              <div className="w-24 h-6 bg-surface-container rounded hidden sm:block" />
            </div>
          </div>
        ))}
      </div>

      {/* Right summary column skeleton */}
      <div className="lg:col-span-4">
        <div className="rounded border border-line bg-surface p-6 flex flex-col gap-4">
          <div className="w-32 h-6 bg-surface-container rounded mb-2" />
          <div className="w-full h-4 bg-surface-container rounded" />
          <div className="w-full h-4 bg-surface-container rounded" />
          <div className="w-full h-4 bg-surface-container rounded" />
          <div className="w-full h-8 bg-surface-container rounded my-2" />
          <div className="w-full h-11 bg-surface-container rounded" />
        </div>
      </div>
    </div>
  )
}
