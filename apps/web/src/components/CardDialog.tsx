import { Dialog } from './Dialog';
import type { ReactNode } from 'react';

type CardDialogProps = {
  title: string;
  onDismiss: () => void;
  children: ReactNode;
};

/** A centred dialog with a visible title. */
export function CardDialog({ title, onDismiss, children }: CardDialogProps) {
  return (
    <Dialog
      label={title}
      onDismiss={onDismiss}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-[28px] border border-warm-border bg-warm-bg-card p-0 text-warm-text-primary shadow-[0_24px_60px_rgba(61,46,34,0.2)] backdrop:bg-[#2D2D2D99]"
    >
      <div className="p-5">
        <h2 className="font-warm-display text-[22px] font-semibold">{title}</h2>
        {children}
      </div>
    </Dialog>
  );
}
