import { useState } from 'react';

import { Clapperboard, Minus, Plus, Square } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface TimelineZoomSettings {
  value: number;
  min: number;
  max: number;
  step: number;
  disabled: boolean;
  canReset: boolean;
  onChange: (value: number) => void;
}

interface EditorZoomControlProps {
  canvasZoom: number;
  onCanvasZoomChange: (value: number) => void;
  timeline: TimelineZoomSettings | undefined;
}

const CANVAS_MIN_ZOOM = 75;
const CANVAS_MAX_ZOOM = 300;
const CANVAS_ZOOM_STEP = 1;
const DEFAULT_ZOOM = 100;

export function EditorZoomControl({
  canvasZoom,
  onCanvasZoomChange,
  timeline
}: EditorZoomControlProps) {
  const [timeMode, setTimeMode] = useState(false);

  const temporal = timeMode ? timeline : undefined;
  const isTemporal = temporal !== undefined;

  const value = temporal?.value ?? canvasZoom;
  const min = temporal?.min ?? CANVAS_MIN_ZOOM;
  const max = temporal?.max ?? CANVAS_MAX_ZOOM;
  const step = temporal?.step ?? CANVAS_ZOOM_STEP;
  const disabled = temporal?.disabled ?? false;

  const canReset = temporal?.canReset ?? canvasZoom !== DEFAULT_ZOOM;

  const ModeIcon = isTemporal ? Clapperboard : Square;

  function changeZoom(nextValue: number) {
    if (disabled || !Number.isFinite(nextValue)) {
      return;
    }

    const clamped = Math.min(max, Math.max(min, nextValue));

    if (temporal) {
      temporal.onChange(clamped);
    } else {
      onCanvasZoomChange(clamped);
    }
  }

  return (
    <div className="flex min-w-0 shrink-0 items-center gap-1">
      {timeline && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 shrink-0 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground"
            aria-label={
              isTemporal
                ? 'Cambiar zoom a lienzo'
                : 'Cambiar zoom a línea de tiempo'
            }
            title={
              isTemporal
                ? 'Cambiar al zoom del lienzo'
                : 'Cambiar al zoom de la línea de tiempo'
            }
            disabled={timeline.disabled}
            onClick={() => setTimeMode((current) => !current)}
          >
            <ModeIcon aria-hidden="true" className="size-3.5" />

            {isTemporal ? 'Tiempo' : 'Lienzo'}
          </Button>

          <div aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />
        </>
      )}

      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={isTemporal ? 'Reducir zoom temporal' : 'Alejar lienzo'}
        title={isTemporal ? 'Reducir zoom temporal' : 'Alejar lienzo'}
        disabled={disabled || value <= min}
        onClick={() => changeZoom(value - step)}
      >
        <Minus aria-hidden="true" />
      </Button>

      <input
        type="range"
        aria-label={isTemporal ? 'Zoom temporal' : 'Zoom del lienzo'}
        aria-valuetext={
          isTemporal ? `${value}%` : `${value}% del ajuste automático`
        }
        title={isTemporal ? 'Zoom temporal' : 'Zoom del lienzo'}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => changeZoom(Number(event.target.value))}
        className="h-4 w-24 min-w-0 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-50"
      />

      <Button
        type="button"
        variant="ghost"
        size="icon-xs"
        aria-label={isTemporal ? 'Aumentar zoom temporal' : 'Acercar lienzo'}
        title={isTemporal ? 'Aumentar zoom temporal' : 'Acercar lienzo'}
        disabled={disabled || value >= max}
        onClick={() => changeZoom(value + step)}
      >
        <Plus aria-hidden="true" />
      </Button>

      <span className="min-w-11 shrink-0 text-center text-xs font-medium tabular-nums">
        {value}%
      </span>

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-6 shrink-0 px-2 text-xs"
        aria-label={
          isTemporal
            ? 'Restablecer zoom temporal'
            : 'Ajustar al espacio disponible'
        }
        title={
          isTemporal
            ? 'Restablecer zoom temporal al 100%'
            : 'Restablecer el ajuste automático (100%)'
        }
        disabled={disabled || !canReset}
        onClick={() => changeZoom(DEFAULT_ZOOM)}
      >
        Ajustar
      </Button>
    </div>
  );
}
