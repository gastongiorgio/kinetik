import { useId, useState } from 'react';

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Crosshair,
  Lock,
  LockOpen
} from 'lucide-react';

import type {
  CompositionCanvas,
  CompositionTemporalElement,
  CompositionTransform
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

import type { ElementUpdate } from '../editor-element-update';

interface EditorPositionPanelProps {
  canvas: CompositionCanvas;
  element: CompositionTemporalElement;
  canEdit: boolean;
  onUpdate: (changes: ElementUpdate) => boolean;
}

const numberFormatter = new Intl.NumberFormat('es-AR', {
  maximumFractionDigits: 2,
  useGrouping: false
});

function formatNumber(value: number): string {
  return numberFormatter.format(Math.abs(value) < 0.005 ? 0 : value);
}

function parseNumber(value: string): number | null {
  const normalized = value.trim().replace(',', '.');

  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) {
    return null;
  }

  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : null;
}

interface NumericFieldProps {
  label: string;
  displayLabel: string;
  value: number;
  disabled: boolean;
  positive?: boolean;
  onCommit: (value: number) => boolean;
}

function NumericField({
  label,
  displayLabel,
  value,
  disabled,
  positive = false,
  onCommit
}: NumericFieldProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;

  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const formatted = formatNumber(value);

  function commit() {
    if (draft === null || disabled) {
      setDraft(null);
      return;
    }

    if (draft.trim() === formatted) {
      setDraft(null);
      setInvalid(false);
      return;
    }

    const parsed = parseNumber(draft);

    if (parsed === null || (positive && parsed <= 0) || !onCommit(parsed)) {
      setInvalid(true);
      setDraft(null);
      return;
    }

    setInvalid(false);
    setDraft(null);
  }

  return (
    <div className="min-w-0 space-y-1">
      <label
        htmlFor={inputId}
        className="block text-[0.6875rem] font-medium text-muted-foreground"
        title={label}
      >
        {displayLabel}
      </label>

      <input
        id={inputId}
        type="text"
        inputMode="decimal"
        value={draft ?? formatted}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid}
        aria-describedby={invalid ? errorId : undefined}
        title={label}
        onFocus={(event) => {
          setInvalid(false);
          setDraft(formatted);
          event.currentTarget.select();
        }}
        onChange={(event) => {
          setInvalid(false);
          setDraft(event.target.value);
        }}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.blur();
          }

          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            setDraft(null);
            setInvalid(false);
          }
        }}
        className="h-8 w-full min-w-0 rounded-md border border-input bg-field-surface px-1.5 text-xs text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-invalid:border-destructive"
      />

      {invalid && (
        <span
          id={errorId}
          role="alert"
          className="block text-[0.6875rem] text-destructive"
        >
          Valor no válido.
        </span>
      )}
    </div>
  );
}
const alignmentOptions = [
  {
    id: 'top',
    label: 'Arriba',
    icon: ArrowUp,
    description: 'Alinea el elemento con el borde superior.'
  },
  {
    id: 'left',
    label: 'Izquierda',
    icon: ArrowLeft,
    description: 'Alinea el elemento con el borde izquierdo.'
  },
  {
    id: 'bottom',
    label: 'Abajo',
    icon: ArrowDown,
    description: 'Alinea el elemento con el borde inferior.'
  },
  {
    id: 'right',
    label: 'Derecha',
    icon: ArrowRight,
    description: 'Alinea el elemento con el borde derecho.'
  },
  {
    id: 'center',
    label: 'Centrar',
    icon: Crosshair,
    description: 'Coloca el elemento en el centro del lienzo.'
  }
] as const;

type Alignment = (typeof alignmentOptions)[number]['id'];

function getAlignedTransform(
  canvas: CompositionCanvas,
  transform: CompositionTransform,
  alignment: Alignment
): Partial<CompositionTransform> {
  const radians = ((transform.rotation % 360) * Math.PI) / 180;

  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));

  const rotatedWidth = transform.width * cos + transform.height * sin;

  const rotatedHeight = transform.width * sin + transform.height * cos;

  switch (alignment) {
    case 'left':
      return {
        x: (rotatedWidth - transform.width) / 2
      };

    case 'right':
      return {
        x: canvas.width - (rotatedWidth + transform.width) / 2
      };

    case 'center':
      return {
        x: (canvas.width - transform.width) / 2,
        y: (canvas.height - transform.height) / 2
      };
    case 'top':
      return {
        y: (rotatedHeight - transform.height) / 2
      };

    case 'bottom':
      return {
        y: canvas.height - (rotatedHeight + transform.height) / 2
      };
  }
}

function createTransformUpdate(
  element: CompositionTemporalElement,
  transform: Partial<CompositionTransform>
): ElementUpdate {
  switch (element.type) {
    case 'TEXT':
      return { type: 'TEXT', transform };

    case 'IMAGE':
      return { type: 'IMAGE', transform };

    case 'VIDEO':
      return { type: 'VIDEO', transform };

    case 'SHAPE': {
      if (element.properties.shape === 'RECTANGLE') {
        const nextWidth = transform.width ?? element.transform.width;

        const nextHeight = transform.height ?? element.transform.height;

        const maximumRadius = Math.min(nextWidth, nextHeight) / 2;

        if (element.properties.cornerRadius > maximumRadius) {
          return {
            type: 'SHAPE',
            transform,
            properties: {
              cornerRadius: maximumRadius
            }
          };
        }
      }

      return { type: 'SHAPE', transform };
    }
  }
}

export function EditorPositionPanel({
  canvas,
  element,
  canEdit,
  onUpdate
}: EditorPositionPanelProps) {
  const [lockRatio, setLockRatio] = useState(
    element.type === 'IMAGE' || element.type === 'VIDEO'
  );

  const transform = element.transform;

  function updateTransform(changes: Partial<CompositionTransform>): boolean {
    if (!canEdit) {
      return false;
    }

    return onUpdate(createTransformUpdate(element, changes));
  }

  function resize(dimension: 'width' | 'height', value: number): boolean {
    if (value <= 0 || !Number.isFinite(value)) {
      return false;
    }

    if (!lockRatio) {
      return updateTransform({
        [dimension]: value
      });
    }

    const ratio = transform.width / transform.height;

    return updateTransform(
      dimension === 'width'
        ? {
            width: value,
            height: value / ratio
          }
        : {
            width: value * ratio,
            height: value
          }
    );
  }

  return (
    <div className="space-y-3 pb-1 text-xs">
      <div className="space-y-2">
        <h3 className="font-semibold">Alinear al lienzo</h3>

        <div className="grid grid-cols-2 gap-1.5">
          {alignmentOptions.map((option) => {
            const Icon = option.icon;

            return (
              <Button
                key={option.id}
                type="button"
                size="xs"
                variant="outline"
                disabled={!canEdit}
                title={option.description}
                className={
                  option.id === 'center'
                    ? 'col-span-2 h-8 min-w-0 gap-1.5'
                    : 'h-8 min-w-0 justify-start gap-1.5 px-2'
                }
                onClick={() => {
                  updateTransform(
                    getAlignedTransform(canvas, transform, option.id)
                  );
                }}
              >
                <Icon aria-hidden="true" className="size-3.5 shrink-0" />

                {option.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2 border-t pt-2.5">
        <h3 className="font-semibold">Tamaño y ubicación</h3>

        <div className="grid grid-cols-3 items-start gap-1.5">
          <NumericField
            label="Ancho (px)"
            displayLabel="Ancho"
            value={transform.width}
            disabled={!canEdit}
            positive
            onCommit={(value) => resize('width', value)}
          />

          <NumericField
            label="Alto (px)"
            displayLabel="Alto"
            value={transform.height}
            disabled={!canEdit}
            positive
            onCommit={(value) => resize('height', value)}
          />

          <div className="min-w-0 space-y-1">
            <span className="block text-[0.6875rem] font-medium text-muted-foreground">
              Relación
            </span>

            <Button
              type="button"
              variant={lockRatio ? 'default' : 'outline'}
              size="sm"
              disabled={!canEdit}
              aria-label="Conservar proporciones"
              aria-pressed={lockRatio}
              title={
                lockRatio
                  ? 'Mantiene las proporciones al cambiar el ancho o el alto.'
                  : 'Permite cambiar el ancho y el alto de forma independiente.'
              }
              className="h-8 w-full min-w-0 px-1"
              onClick={() => setLockRatio((current) => !current)}
            >
              {lockRatio ? (
                <Lock aria-hidden="true" />
              ) : (
                <LockOpen aria-hidden="true" />
              )}
            </Button>
          </div>

          <NumericField
            label="Horizontal (px)"
            displayLabel="Horizontal"
            value={transform.x}
            disabled={!canEdit}
            onCommit={(x) => updateTransform({ x })}
          />

          <NumericField
            label="Vertical (px)"
            displayLabel="Vertical"
            value={transform.y}
            disabled={!canEdit}
            onCommit={(y) => updateTransform({ y })}
          />

          <NumericField
            label="Rotación (°)"
            displayLabel="Rotación"
            value={transform.rotation}
            disabled={!canEdit}
            onCommit={(rotation) => updateTransform({ rotation })}
          />
        </div>

        <p className="text-[0.6875rem] text-muted-foreground">
          Medidas en píxeles y rotación en grados.
        </p>
      </div>
    </div>
  );
}
