import type { ReactNode } from 'react';

type MessagePanelProps = {
  title: string;
  role?: 'alert';
  children: ReactNode;
};

export function MessagePanel({ title, role, children }: MessagePanelProps) {
  return (
    <section
      role={role}
      className="rounded-[28px] border border-warm-border bg-warm-bg-card p-8 text-sm text-warm-text-secondary"
    >
      <h2 className="mb-2 font-warm-display text-xl font-semibold text-warm-text-primary">{title}</h2>
      {children}
    </section>
  );
}
