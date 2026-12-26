import { Skeleton } from './Skeleton';

export function StartupPlaceholder({ message }: { message: string }) {
  return (
    <section role="status" aria-busy="true" className="min-h-full">
      <span className="sr-only">{message}</span>
      <div
        aria-hidden="true"
        className="grid min-h-[70vh] gap-px overflow-hidden rounded-[28px] bg-warm-border min-[1100px]:grid-cols-[300px_minmax(0,1fr)]"
      >
        <div className="hidden bg-warm-bg-card p-5 min-[1100px]:block">
          <Skeleton className="mb-5 h-7 w-36 rounded-full" />
          <Skeleton className="mb-5 h-10 rounded-full" />
          <Skeleton className="mb-2 h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
        <div className="bg-warm-bg-card p-5">
          <Skeleton className="mb-5 h-8 w-52 rounded-full" />
          <Skeleton className="mb-7 h-14 rounded-2xl" />
          <Skeleton className="mb-3 h-12 rounded-xl" />
          <Skeleton className="mb-3 h-12 rounded-xl" />
          <Skeleton className="h-12 w-4/5 rounded-xl" />
        </div>
      </div>
    </section>
  );
}
