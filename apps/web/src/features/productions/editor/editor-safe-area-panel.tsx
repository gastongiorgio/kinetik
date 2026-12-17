import { useState } from 'react';

import { Check, Eye, EyeOff, Pencil, X } from 'lucide-react';

import {
  compositionSafeAreaMarginsSchema,
  getSafeAreaBounds,
  safeAreaMarginsToUnits,
  type CanvasDimensions,
  type CompositionSafeArea,
  type CompositionSafeAreaMargins,
  type SafeAreaUnit
} from '@kinetik/contracts';

interface EditorSafeAreaPanelProps {
  canvas: CanvasDimensions;
  safeArea: CompositionSafeArea;
  canEdit: boolean;
  onChange: (safeArea: CompositionSafeArea) => void;
  guidesVisible: boolean;
  onGuidesVisibilityChange: (visible: boolean) => void;
}

type MarginSide = keyof CompositionSafeAreaMargins;

const sides = [
  { id: 'top', label: 'Superior' },
  { id: 'bottom', label: 'Inferior' },
  { id: 'left', label: 'Izquierdo' },
  { id: 'right', label: 'Derecho' }
] as const;

const formatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
  useGrouping: false
});

const iconButtonClassName =
  'inline-flex size-6 shrink-0 items-center justify-center rounded-control text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50';

const fieldClassName =
  'h-7 min-w-0 rounded-md border border-input bg-field-surface px-2 text-xs text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

export function EditorSafeAreaPanel({
  canvas,
  safeArea,
  canEdit,
  onChange,
  guidesVisible,
  onGuidesVisibilityChange
}: EditorSafeAreaPanelProps) {
  const [unit, setUnit] = useState<SafeAreaUnit>('PX');
  const [editing, setEditing] = useState<MarginSide | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const dimensions = {
    width: canvas.width,
    height: canvas.height
  };

  const values = safeAreaMarginsToUnits(safeArea.margins, dimensions, unit);

  const bounds = getSafeAreaBounds(safeArea.margins, dimensions);

  const suffix = unit === 'PX' ? 'px' : '%';

  function cancelEditing() {
    setEditing(null);
    setDraft('');
    setError(null);
  }

  function beginEditing(side: MarginSide) {
    if (!canEdit) {
      return;
    }

    setEditing(side);
    setDraft(String(values[side]));
    setError(null);
  }

  function confirmMargin() {
    if (!canEdit || editing === null) {
      return;
    }

    const normalized = draft.trim().replace(',', '.');

    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
      setError('Ingresá un margen numérico no negativo.');
      return;
    }

    const value = Number(normalized);

    const reference =
      unit === 'PERCENT'
        ? 100
        : editing === 'left' || editing === 'right'
          ? dimensions.width
          : dimensions.height;

    const result = compositionSafeAreaMarginsSchema.safeParse({
      ...safeArea.margins,
      [editing]: value / reference
    });

    if (!result.success) {
      setError('Los márgenes deben conservar un área útil positiva.');
      return;
    }

    const hasChanged =
      result.data[editing] !== safeArea.margins[editing] &&
      value !== values[editing];

    cancelEditing();

    if (hasChanged) {
      onChange({
        ...safeArea,
        margins: result.data
      });
    }
  }

  return (
    <section
      aria-label="Zona segura"
      className="mt-1.5 space-y-2 border-t pt-2 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-medium">Zona segura</h3>

        <label className="flex cursor-pointer items-center gap-1.5">
          <input
            type="checkbox"
            aria-label="Activar zona segura"
            checked={safeArea.enabled}
            disabled={!canEdit}
            className="size-3.5 accent-primary"
            onChange={(event) => {
              cancelEditing();
              onChange({
                ...safeArea,
                enabled: event.target.checked
              });
            }}
          />
          <span className="text-muted-foreground">
            {safeArea.enabled ? 'Activa' : 'Inactiva'}
          </span>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor="editor-safe-area-unit"
          className="text-muted-foreground"
        >
          Unidad
        </label>

        <select
          id="editor-safe-area-unit"
          className={fieldClassName}
          value={unit}
          onChange={(event) => {
            cancelEditing();
            setUnit(event.target.value === 'PX' ? 'PX' : 'PERCENT');
          }}
        >
          <option value="PX">Píxeles</option>
          <option value="PERCENT">Porcentaje</option>
        </select>
      </div>

      <div className="flex items-center justify-between gap-2">
        <span className="text-muted-foreground">Guías</span>

        <button
          type="button"
          aria-label="Mostrar guías de zona segura"
          aria-pressed={guidesVisible}
          title={guidesVisible ? 'Ocultar guías' : 'Mostrar guías'}
          className={`${iconButtonClassName} ${
            guidesVisible ? 'bg-primary/15 text-primary' : ''
          }`}
          onClick={() => onGuidesVisibilityChange(!guidesVisible)}
        >
          {guidesVisible ? (
            <Eye aria-hidden="true" className="size-4" />
          ) : (
            <EyeOff aria-hidden="true" className="size-4" />
          )}
        </button>
      </div>

      <div className="space-y-1">
        {sides.map(({ id, label }) => (
          <div
            key={id}
            className="flex min-w-0 items-center justify-between gap-2"
          >
            <span className="text-muted-foreground">{label}</span>

            {editing === id ? (
              <div className="flex min-w-0 items-center gap-0.5">
                <input
                  autoFocus
                  type="text"
                  inputMode="decimal"
                  aria-label={`Margen ${label.toLowerCase()}`}
                  aria-invalid={Boolean(error)}
                  value={draft}
                  disabled={!canEdit}
                  className={`${fieldClassName} w-20 tabular-nums`}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setError(null);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      confirmMargin();
                    }

                    if (event.key === 'Escape') {
                      event.preventDefault();
                      event.stopPropagation();
                      cancelEditing();
                    }
                  }}
                />

                <button
                  type="button"
                  aria-label={`Confirmar margen ${label.toLowerCase()}`}
                  disabled={!canEdit}
                  className={iconButtonClassName}
                  onClick={confirmMargin}
                >
                  <Check aria-hidden="true" className="size-3.5" />
                </button>

                <button
                  type="button"
                  aria-label={`Cancelar margen ${label.toLowerCase()}`}
                  className={iconButtonClassName}
                  onClick={cancelEditing}
                >
                  <X aria-hidden="true" className="size-3.5" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <span
                  data-testid={`safe-area-margin-${id}`}
                  className="tabular-nums"
                >
                  {formatter.format(values[id])} {suffix}
                </span>

                <button
                  type="button"
                  aria-label={`Editar margen ${label.toLowerCase()}`}
                  title={`Editar margen ${label.toLowerCase()}`}
                  disabled={!canEdit}
                  className={iconButtonClassName}
                  onClick={() => beginEditing(id)}
                >
                  <Pencil aria-hidden="true" className="size-3.5" />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {guidesVisible && sides.every(({ id }) => safeArea.margins[id] === 0) && (
        <p className="text-[0.6875rem] text-muted-foreground">
          Los márgenes de 0 px coinciden con los bordes del lienzo.
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <p className="text-[0.6875rem] text-muted-foreground">
        Área útil: {formatter.format(bounds.width)} ×{' '}
        {formatter.format(bounds.height)} px
      </p>
    </section>
  );
}
