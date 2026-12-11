export function StatFilterSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
      {Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          className={`h-[104px] animate-pulse rounded-card border border-line bg-surface ${i === 0 ? 'col-span-2 sm:col-span-1' : ''}`}
        />
      ))}
    </div>
  );
}
