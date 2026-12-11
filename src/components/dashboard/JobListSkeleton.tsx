export function JobListSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading jobs</span>
      <ul aria-hidden className="space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="flex animate-pulse items-center gap-4 rounded-card border border-line bg-surface p-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-2/5 rounded bg-lavenderSoft" />
              <div className="h-3 w-3/5 rounded bg-lavenderSoft/70" />
            </div>
            <div className="h-6 w-20 rounded-full bg-lavenderSoft" />
          </li>
        ))}
      </ul>
    </div>
  );
}
