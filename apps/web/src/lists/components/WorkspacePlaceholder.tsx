import { Skeleton } from '@/components/Skeleton';

export function WorkspacePlaceholder() {
  return (
    <div role="status" aria-busy="true">
      <span className="sr-only">Loading list…</span>
      <Skeleton className="mb-5 h-9 w-52 rounded-full" />
      <Skeleton className="mb-5 h-14 rounded-2xl" />
      <Skeleton className="h-48 rounded-[24px]" />
    </div>
  );
}
