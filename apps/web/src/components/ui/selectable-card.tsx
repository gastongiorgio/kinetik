import type { ReactNode } from 'react';
import { CheckCircle } from 'lucide-react';

import { cn } from '@/lib/utils';

interface SelectableCardProps {
  label: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
  onOpen?: () => void;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  selectionDescription?: string;
  regionLabel?: string;
}

export function SelectableCard({
  label,
  selected,
  disabled = false,
  onSelect,
  onOpen,
  children,
  actions,
  className,
  selectionDescription,
  regionLabel
}: SelectableCardProps) {
  return (
    <section
      aria-label={regionLabel}
      className={cn(
        'workspace-panel relative isolate flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3 transition-colors',
        selected && 'workspace-selected',
        className
      )}
    >
      <button
        type="button"
        aria-label={label}
        aria-pressed={selected}
        disabled={disabled}
        title={selectionDescription}
        onClick={(event) => {
          if (onOpen && event.detail > 1) {
            return;
          }

          onSelect();
        }}
        onDoubleClick={onOpen}
        className="absolute inset-0 z-10 cursor-pointer disabled:cursor-default rounded-[inherit] outline-none transition-shadow hover:ring-1 hover:ring-ring/50 focus-visible:ring-2 focus-visible:ring-ring"
      />

      {selected && (
        <CheckCircle
          aria-hidden="true"
          className="pointer-events-none absolute top-3 right-3 z-20 size-4 text-success"
        />
      )}

      <div className="min-w-0 flex-1">{children}</div>

      {actions && (
        <div className="pointer-events-none relative z-20 flex flex-wrap items-center gap-2 *:pointer-events-auto">
          {actions}
        </div>
      )}
    </section>
  );
}
