import { useEffect, useRef } from 'react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

interface ContextualDeleteConfirmationProps {
  title: string;
  description?: string;
  confirmLabel?: string;
  canConfirm: boolean;
  onConfirm: () => void;
}

export function ContextualDeleteConfirmation({
  title,
  description,
  confirmLabel = 'Eliminar',
  canConfirm,
  onConfirm
}: ContextualDeleteConfirmationProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus({
      preventScroll: true
    });
  }, []);

  return (
    <div
      data-testid="contextual-delete-confirmation"
      className="min-w-0 space-y-2 px-2 py-1.5"
    >
      <p className="text-xs font-semibold text-foreground">{title}</p>

      {description && (
        <p className="text-xs wrap-break-word text-muted-foreground">
          {description}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-1.5">
        <Popover.Close asChild>
          <Button ref={cancelRef} type="button" variant="outline" size="xs">
            Cancelar
          </Button>
        </Popover.Close>

        <Popover.Close asChild>
          <Button
            type="button"
            variant="destructive"
            size="xs"
            disabled={!canConfirm}
            onClick={() => {
              if (canConfirm) {
                onConfirm();
              }
            }}
          >
            {confirmLabel}
          </Button>
        </Popover.Close>
      </div>
    </div>
  );
}
