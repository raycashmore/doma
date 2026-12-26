import clsx from 'clsx';

export function Skeleton({ className }: { className: string }) {
  return <div className={clsx('bg-warm-bg-card-soft motion-safe:animate-pulse', className)} />;
}
