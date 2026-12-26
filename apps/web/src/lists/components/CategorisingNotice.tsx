import { Sparkles } from 'lucide-react';

export function CategorisingNotice({ propertyName }: { propertyName: string }) {
  return (
    <div role="status" className="flex min-h-48 flex-col items-center justify-center gap-2 px-4 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-warm-section-spend text-warm-accent motion-safe:animate-pulse">
        <Sparkles size={18} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold">Categorising items…</p>
      <p className="text-xs text-warm-text-secondary">Organising them into {propertyName} groups.</p>
    </div>
  );
}
