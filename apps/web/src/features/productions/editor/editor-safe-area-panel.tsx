import { useId, useState, type ReactNode } from 'react';

import { Check, Pencil, X } from 'lucide-react';

import {
  applySafeAreaProfile,
  compositionSafeAreaMarginsSchema,
  listSafeAreaProfiles,
  matchSafeAreaProfile,
  getSafeAreaBounds,
  safeAreaMarginsToUnits,
  type CanvasDimensions,
  type ContentType,
  type SafeAreaProfileId,
  type CompositionSafeArea,
  type CompositionSafeAreaMargins,
  type SafeAreaUnit
} from '@kinetik/contracts';

interface EditorSafeAreaPanelProps {
  canvas: CanvasDimensions;
  contentType: ContentType;
  safeArea: CompositionSafeArea;
  canEdit: boolean;
  onChange: (safeArea: CompositionSafeArea) => void;
  guidesVisible: boolean;
  children?: ReactNode;
}

type MarginSide = keyof CompositionSafeAreaMargins;

const profileLabels: Record<SafeAreaProfileId, string> = {
  REELS_ORGANIC: 'Reels orgánicos',
  STORIES_ORGANIC: 'Historias orgánicas',
  CAROUSEL_ORGANIC: 'Carruseles orgánicos',
  INSTAGRAM_VERTICAL_CONSERVATIVE: 'Instagram Ads (conservador)',
  DESIGN_5_PERCENT: 'Margen de diseño (5 %)'
};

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
  contentType,
  safeArea,
  canEdit,
  onChange,
  guidesVisible,
  children
}: EditorSafeAreaPanelProps) {
  const unitId = useId();
  const [unit, setUnit] = useState<SafeAreaUnit>('PX');
  const [editing, setEditing] = useState<MarginSide | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const dimensions = {
    width: canvas.width,
    height: canvas.height
  };

  const profiles = listSafeAreaProfiles(contentType, dimensions);

  const selectedProfile =
    matchSafeAreaProfile(contentType, dimensions, safeArea.margins) ?? 'CUSTOM';

  const values = safeAreaMarginsToUnits(safeArea.margins, dimensions, unit);

  const bounds = getSafeAreaBounds(safeArea.margins, dimensions);

  const suffix = unit === 'PX' ? 'px' : '%';

  function cancelEditing() {
    setEditing(null);
    setDraft('');
    setError(null);
  }

  function changeProfile(value: string) {
    if (!canEdit) {
      return;
    }

    const profile = profiles.find((candidate) => candidate.id === value);

    if (!profile) {
      return;
    }

    cancelEditing();

    const next = applySafeAreaProfile(
      safeArea,
      contentType,
      dimensions,
      profile.id
    );

    if (next && next !== safeArea) {
      onChange(next);
    }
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
    <section aria-label="Zona segura" className="space-y-2 text-xs">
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

      <label className="block space-y-1">
        <span className="font-medium">Perfil de márgenes</span>

        <select
          aria-label="Perfil de márgenes"
          value={selectedProfile}
          disabled={!canEdit}
          className={`${fieldClassName} h-8 w-full`}
          onChange={(event) => changeProfile(event.target.value)}
        >
          <option value="CUSTOM" disabled>
            Personalizado
          </option>

          {profiles.map((profile) => (
            <option key={profile.id} value={profile.id}>
              {profileLabels[profile.id]}
            </option>
          ))}
        </select>
      </label>

      {children}

      <div className="flex items-center justify-between gap-2">
        <label htmlFor={unitId} className="text-muted-foreground">
          Unidad
        </label>

        <select
          id={unitId}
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
