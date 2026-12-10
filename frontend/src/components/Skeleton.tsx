export function SkeletonLine({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-slate-200 ${className}`} />;
}

export function PageSkeleton() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="rounded-md border border-[#E2E8F0] bg-white p-4">
            <SkeletonLine className="h-3 w-24" />
            <SkeletonLine className="mt-3 h-7 w-20" />
          </div>
        ))}
      </div>
      <div className="rounded-md border border-[#E2E8F0] bg-white p-4 space-y-3">
        <SkeletonLine className="h-4 w-48" />
        <SkeletonLine className="h-10 w-full" />
        <SkeletonLine className="h-10 w-full" />
        <SkeletonLine className="h-10 w-full" />
      </div>
    </div>
  );
}
