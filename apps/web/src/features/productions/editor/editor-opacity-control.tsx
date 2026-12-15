import { useId, useState } from 'react';

import { Grid2X2 } from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

interface EditorOpacityControlProps {
  elementId: string;
  opacity: number;
  canEdit: boolean;
  onChange: (opacity: number) => boolean;
}

export function EditorOpacityControl({
  elementId,
  opacity,
  canEdit,
  onChange
}: EditorOpacityControlProps) {
  const errorId = useId();

  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const [previousElementId, setPreviousElementId] = useState(elementId);

  if (previousElementId !== elementId) {
    setPreviousElementId(elementId);
    setOpen(false);
    setDraft(null);
    setInvalid(false);
  }

  const percentage = Math.round(opacity * 10000) / 100;

  function changePercentage(value: number): boolean {
    if (!canEdit || !Number.isFinite(value) || value < 0 || value > 100) {
      return false;
    }

    return onChange(value / 100);
  }

  function commit() {
    if (draft === null || !canEdit) {
      setDraft(null);
      return;
    }

    const normalized = draft.trim().replace(',', '.');

    if (
      !/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized) ||
      !changePercentage(Number(normalized))
    ) {
      setInvalid(true);
      setDraft(null);
      return;
    }

    setDraft(null);
    setInvalid(false);
  }

  return (
    <Popover.Root
      modal={false}
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        setDraft(null);
        setInvalid(false);
      }}
    >
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Opacidad"
          title="Cambiar la opacidad del elemento"
          className="data-[state=open]:bg-muted"
        >
          <Grid2X2 aria-hidden="true" />
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label="Ajustar opacidad"
          side="bottom"
          align="center"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 w-64 max-w-[calc(100vw-24px)] space-y-3 rounded-lg border bg-card p-3 text-card-foreground shadow-xl outline-none"
        >
          <h3 className="text-xs font-semibold">Opacidad</h3>

          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={percentage}
              disabled={!canEdit}
              aria-label="Nivel de opacidad"
              aria-valuetext={`${percentage}%`}
              className="h-4 min-w-0 flex-1 cursor-pointer accent-primary disabled:cursor-not-allowed"
              onChange={(event) => {
                if (changePercentage(Number(event.target.value))) {
                  setDraft(null);
                  setInvalid(false);
                }
              }}
            />

            <input
              type="text"
              inputMode="decimal"
              value={draft ?? String(percentage)}
              disabled={!canEdit}
              aria-label="Opacidad (%)"
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              className="h-8 w-14 rounded-md border border-input bg-field-surface px-1.5 text-center text-xs text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive disabled:opacity-60"
              onFocus={(event) => {
                setDraft(String(percentage));
                setInvalid(false);
                event.currentTarget.select();
              }}
              onChange={(event) => {
                setDraft(event.target.value);
                setInvalid(false);
              }}
              onBlur={commit}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  event.currentTarget.blur();
                }

                if (event.key === 'Escape') {
                  event.preventDefault();
                  event.stopPropagation();
                  setDraft(null);
                  setInvalid(false);
                }
              }}
            />

            <span className="text-xs text-muted-foreground">%</span>
          </div>

          {invalid && (
            <p id={errorId} role="alert" className="text-xs text-destructive">
              Ingresá un valor entre 0 y 100.
            </p>
          )}

          <p className="text-xs text-muted-foreground">
            0% transparente · 100% opaco
          </p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
