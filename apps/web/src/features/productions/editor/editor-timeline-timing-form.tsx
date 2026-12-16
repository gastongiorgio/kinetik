import { useState } from 'react';

import { Button } from '@/components/ui/button';

import {
  formatSceneDurationSeconds,
  parseTimelineSeconds
} from '../editor-scene-duration';

interface EditorTimelineTimingFormProps {
  startMs: number;
  durationMs: number;
  gain?: number;
  onApply: (
    startMs: number,
    durationMs: number,
    gain?: number
  ) => string | null;
}

export function EditorTimelineTimingForm({
  startMs,
  durationMs,
  gain,
  onApply
}: EditorTimelineTimingFormProps) {
  const [start, setStart] = useState(formatSceneDurationSeconds(startMs));

  const [duration, setDuration] = useState(
    formatSceneDurationSeconds(durationMs)
  );

  const initialVolume =
    gain === undefined ? '' : String(Number((gain * 100).toPrecision(12)));

  const [volume, setVolume] = useState(initialVolume);

  const [error, setError] = useState<string | null>(null);

  const parsedStart = parseTimelineSeconds(start);
  const parsedDuration = parseTimelineSeconds(duration);

  const endMs =
    parsedStart !== null && parsedDuration !== null
      ? parsedStart + parsedDuration
      : null;

  const fieldClass =
    'h-7 w-24 rounded-md border bg-background px-2 text-right text-xs tabular-nums outline-none focus-visible:ring-1 focus-visible:ring-ring';

  return (
    <form
      className="space-y-2 p-2"
      onSubmit={(event) => {
        event.preventDefault();

        if (parsedStart === null) {
          setError('Ingresá un inicio válido en segundos.');
          return;
        }

        if (parsedDuration === null || parsedDuration <= 0) {
          setError('Ingresá una duración válida en segundos.');
          return;
        }

        let nextGain = gain;

        if (gain !== undefined) {
          const normalized = volume.trim().replace(',', '.');

          const percentage = Number(normalized);

          if (
            !/^\d+(?:\.\d+)?$/.test(normalized) ||
            !Number.isFinite(percentage) ||
            percentage < 0 ||
            percentage > 400
          ) {
            setError('Ingresá un volumen válido entre 0 y 400 %.');
            return;
          }

          nextGain = volume === initialVolume ? gain : percentage / 100;
        }

        setError(onApply(parsedStart, parsedDuration, nextGain));
      }}
    >
      <p className="text-xs font-medium">
        {gain === undefined ? 'Tiempo del elemento' : 'Ajustes del audio'}
      </p>

      <label className="flex items-center justify-between gap-3 text-xs">
        <span>Inicio (s)</span>

        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={fieldClass}
          value={start}
          onChange={(event) => {
            setStart(event.target.value);
            setError(null);
          }}
        />
      </label>

      <label className="flex items-center justify-between gap-3 text-xs">
        <span>Duración (s)</span>

        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={fieldClass}
          value={duration}
          onChange={(event) => {
            setDuration(event.target.value);
            setError(null);
          }}
        />
      </label>

      <p className="text-xs tabular-nums text-muted-foreground">
        Final:{' '}
        {endMs !== null && Number.isSafeInteger(endMs)
          ? `${formatSceneDurationSeconds(endMs)} s`
          : '—'}
      </p>

      {gain !== undefined && (
        <>
          <div className="border-t" />

          <label className="flex items-center justify-between gap-3 text-xs">
            <span>Volumen (%)</span>

            <input
              type="text"
              inputMode="decimal"
              autoComplete="off"
              className={fieldClass}
              value={volume}
              onChange={(event) => {
                setVolume(event.target.value);
                setError(null);
              }}
            />
          </label>

          <p className="text-xs text-muted-foreground">
            100 % conserva el volumen original.
          </p>
        </>
      )}

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" size="sm" className="h-7 text-xs">
          Aplicar
        </Button>
      </div>
    </form>
  );
}
