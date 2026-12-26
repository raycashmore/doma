import { X } from 'lucide-react';
import type { ReactNode } from 'react';

import { Dialog } from '@/components/Dialog';
import { leaveField } from '@/components/leaveField';
import { useMediaQuery } from '@/components/useMediaQuery';

type DetailsPanelProps = {
  label: string;
  onDismiss: () => void;
  children: ReactNode;
};

/** A bottom sheet on narrow screens and a side panel on wide ones. Crossing between them keeps its contents. */
export function DetailsPanel({ label, onDismiss, children }: DetailsPanelProps) {
  const isWide = useMediaQuery('(min-width: 900px)');

  return (
    <Dialog
      label={label}
      modal={!isWide}
      onDismiss={onDismiss}
      className="mx-0 mb-0 mt-auto max-h-[82vh] w-full max-w-none overflow-y-auto rounded-t-[28px] border border-warm-border bg-warm-bg-card p-0 text-warm-text-primary shadow-[0_-12px_40px_rgba(61,46,34,0.18)] backdrop:bg-[#2D2D2D99] max-[899px]:motion-safe:animate-in max-[899px]:motion-safe:slide-in-from-bottom max-[899px]:motion-safe:duration-300 min-[900px]:static min-[900px]:m-0 min-[900px]:h-full min-[900px]:max-h-none min-[900px]:rounded-[24px] min-[900px]:bg-warm-bg min-[900px]:shadow-none"
    >
      <div className="flex min-h-full flex-col p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] min-[900px]:p-4">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h3 className="text-base font-semibold">{label}</h3>
          <button
            type="button"
            aria-label={`Close ${label.toLowerCase()}`}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-warm-bg-dark text-warm-text-on-dark"
            onClick={() => {
              leaveField();
              onDismiss();
            }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </Dialog>
  );
}
