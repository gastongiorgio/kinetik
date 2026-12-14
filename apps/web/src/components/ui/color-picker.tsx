import {
  useEffect,
  useState,
  type KeyboardEvent,
  type PointerEvent
} from 'react';

import { Check, Pencil, X } from 'lucide-react';
import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

interface HsvColor {
  hue: number;
  saturation: number;
  value: number;
}

interface ColorPickerProps {
  label: string;
  value: string;
  compact?: boolean;
  disabled?: boolean;
  onPreview: (color: string | null) => void;
  onCommit: (color: string) => void;
}

const RECENT_COLORS_KEY = 'kinetik.recentColors.v1';
const MAX_RECENT_COLORS = 6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function normalizeHex(value: string): string | null {
  const normalized = value.trim().replace(/^#/, '');

  return /^[0-9a-fA-F]{6}$/.test(normalized)
    ? `#${normalized.toUpperCase()}`
    : null;
}

function hexToHsv(hex: string): HsvColor {
  const normalized = normalizeHex(hex) ?? '#FFFFFF';

  const r = parseInt(normalized.slice(1, 3), 16) / 255;
  const g = parseInt(normalized.slice(3, 5), 16) / 255;
  const b = parseInt(normalized.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;

  let hue = 0;

  if (delta !== 0) {
    if (max === r) {
      hue = ((g - b) / delta) % 6;
    } else if (max === g) {
      hue = (b - r) / delta + 2;
    } else {
      hue = (r - g) / delta + 4;
    }

    hue = (hue * 60 + 360) % 360;
  }

  return {
    hue,
    saturation: max === 0 ? 0 : delta / max,
    value: max
  };
}

function hsvToHex(color: HsvColor): string {
  const hue = ((color.hue % 360) + 360) % 360;
  const saturation = clamp(color.saturation, 0, 1);
  const value = clamp(color.value, 0, 1);

  const chroma = value * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = value - chroma;

  let rgb: [number, number, number];

  if (hue < 60) {
    rgb = [chroma, x, 0];
  } else if (hue < 120) {
    rgb = [x, chroma, 0];
  } else if (hue < 180) {
    rgb = [0, chroma, x];
  } else if (hue < 240) {
    rgb = [0, x, chroma];
  } else if (hue < 300) {
    rgb = [x, 0, chroma];
  } else {
    rgb = [chroma, 0, x];
  }

  return (
    '#' +
    rgb
      .map((channel) =>
        Math.round((channel + m) * 255)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
      .toUpperCase()
  );
}

function readRecentColors(): string[] {
  try {
    const stored = localStorage.getItem(RECENT_COLORS_KEY);

    if (!stored) {
      return [];
    }

    const parsed: unknown = JSON.parse(stored);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const colors = parsed
      .filter((item): item is string => typeof item === 'string')
      .map(normalizeHex)
      .filter((item): item is string => item !== null);

    return [...new Set(colors)].slice(0, MAX_RECENT_COLORS);
  } catch {
    return [];
  }
}

function rememberColor(color: string): void {
  try {
    const colors = [
      color,
      ...readRecentColors().filter((item) => item !== color)
    ].slice(0, MAX_RECENT_COLORS);

    localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(colors));
  } catch {
    // El selector sigue funcionando si el almacenamiento no esta disponible.
  }
}

export function ColorPickerContent({
  value,
  label,
  onPreview,
  onConfirm,
  onCancel
}: {
  value: string;
  label: string;
  onPreview: (color: string | null) => void;
  onConfirm: (color: string) => void;
  onCancel: () => void;
}) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hex, setHex] = useState(() => normalizeHex(value) ?? '#FFFFFF');

  const [recentColors] = useState(readRecentColors);

  const validHex = normalizeHex(hex);
  const preview = hsvToHex(hsv);

  const radians = (hsv.hue * Math.PI) / 180;
  const markerX = 50 + Math.cos(radians) * hsv.saturation * 50;
  const markerY = 50 + Math.sin(radians) * hsv.saturation * 50;

  function confirmColor(color: string) {
    rememberColor(color);
    onConfirm(color);
  }

  function updateColor(next: HsvColor) {
    const color = hsvToHex(next);

    setHsv(next);
    setHex(color);
    onPreview(color);
  }

  function updateHex(next: string) {
    setHex(next);

    const normalized = normalizeHex(next);

    if (normalized) {
      setHsv(hexToHsv(normalized));
      onPreview(normalized);
    }
  }

  function updateWheelColor(next: HsvColor) {
    updateColor({
      ...next,
      value: next.value === 0 ? 1 : next.value
    });
  }

  function updateFromPointer(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();

    if (rect.width <= 0 || rect.height <= 0) {
      return;
    }

    const x = (event.clientX - rect.left - rect.width / 2) / (rect.width / 2);

    const y = (event.clientY - rect.top - rect.height / 2) / (rect.height / 2);

    const distance = Math.sqrt(x * x + y * y);

    const hue =
      distance === 0
        ? hsv.hue
        : ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;

    updateWheelColor({
      hue,
      saturation: clamp(distance, 0, 1),
      value: hsv.value
    });
  }

  function handleWheelKeyboard(event: KeyboardEvent<HTMLButtonElement>) {
    const step = event.shiftKey ? 10 : 1;

    switch (event.key) {
      case 'ArrowLeft':
        event.preventDefault();
        updateWheelColor({
          ...hsv,
          hue: (hsv.hue - step + 360) % 360
        });
        break;

      case 'ArrowRight':
        event.preventDefault();
        updateWheelColor({
          ...hsv,
          hue: (hsv.hue + step) % 360
        });
        break;

      case 'ArrowUp':
        event.preventDefault();
        updateWheelColor({
          ...hsv,
          saturation: clamp(hsv.saturation + step / 100, 0, 1)
        });
        break;

      case 'ArrowDown':
        event.preventDefault();
        updateWheelColor({
          ...hsv,
          saturation: clamp(hsv.saturation - step / 100, 0, 1)
        });
        break;
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold">{label}</h3>

      <div className="flex justify-center py-1">
        <button
          type="button"
          aria-label="Rueda cromática"
          title="Arrastrá para elegir un color. Las flechas ajustan tono y saturación."
          className="relative aspect-square w-44 max-w-full touch-none cursor-crosshair rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
          style={{
            background:
              'radial-gradient(circle, white 0%, transparent 100%), conic-gradient(from 90deg, red, yellow, lime, cyan, blue, magenta, red)'
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) {
              return;
            }

            event.currentTarget.setPointerCapture?.(event.pointerId);

            updateFromPointer(event);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
              updateFromPointer(event);
            }
          }}
          onKeyDown={handleWheelKeyboard}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_#111]"
            style={{
              left: `${markerX}%`,
              top: `${markerY}%`
            }}
          />
        </button>
      </div>

      <div className="space-y-1">
        <label className="block text-xs text-muted-foreground">
          Brillo
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(hsv.value * 100)}
            onChange={(event) =>
              updateColor({
                ...hsv,
                value: Number(event.target.value) / 100
              })
            }
            className="mt-1 block h-3 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border [&::-webkit-slider-thumb]:border-neutral-500 [&::-webkit-slider-thumb]:bg-white [&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border [&::-moz-range-thumb]:border-neutral-500 [&::-moz-range-thumb]:bg-white"
            style={{
              background: `linear-gradient(to right, #000000, ${hsvToHex({
                ...hsv,
                value: 1
              })})`
            }}
          />
        </label>
      </div>

      <div className="flex items-end gap-2">
        <div
          aria-hidden="true"
          className="size-9 shrink-0 rounded-md border"
          style={{ backgroundColor: preview }}
        />

        <label className="min-w-0 flex-1 space-y-1">
          <span className="text-xs text-muted-foreground">Hexadecimal</span>

          <input
            type="text"
            spellCheck={false}
            value={hex}
            maxLength={7}
            aria-invalid={validHex === null}
            onChange={(event) => updateHex(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();

                if (validHex) {
                  confirmColor(validHex);
                }
              }
            }}
            className="block h-9 w-full min-w-0 rounded-md border border-input bg-field-surface px-2 font-mono text-sm uppercase outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </label>
      </div>

      {validHex === null && (
        <p role="alert" className="text-xs text-destructive">
          Ingresá un color hexadecimal válido de seis dígitos.
        </p>
      )}

      <div className="space-y-2 border-t pt-3">
        <p className="text-xs font-medium">Colores recientes</p>

        {recentColors.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Los colores que confirmes aparecerán aquí.
          </p>
        ) : (
          <div className="grid grid-cols-6 gap-1.5">
            {recentColors.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Usar color ${color}`}
                title={color}
                aria-pressed={validHex === color}
                className="aspect-square rounded-md border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:ring-2 aria-pressed:ring-primary"
                style={{ backgroundColor: color }}
                onClick={() => updateHex(color)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-end gap-2 border-t pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          <X aria-hidden="true" />
          Cancelar
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={validHex === null}
          onClick={() => {
            if (validHex) {
              confirmColor(validHex);
            }
          }}
        >
          <Check aria-hidden="true" />
          Confirmar
        </Button>
      </div>
    </div>
  );
}

export function ColorPicker({
  label,
  value,
  compact = false,
  disabled = false,
  onPreview,
  onCommit
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    return () => onPreview(null);
  }, [onPreview]);

  function changeOpen(next: boolean) {
    if (next && disabled) {
      return;
    }

    if (!next) {
      onPreview(null);
    }

    setOpen(next);
  }

  function confirmColor(color: string) {
    if (disabled) {
      return;
    }

    onCommit(color);
    changeOpen(false);
  }

  return (
    <Popover.Root
      modal={false}
      open={open && !disabled}
      onOpenChange={changeOpen}
    >
      <div
        className={`flex min-w-0 items-center ${compact ? 'gap-1' : 'gap-2'}`}
      >
        <span
          aria-hidden="true"
          className={`shrink-0 rounded border ${compact ? 'size-4' : 'size-5'}`}
          style={{ backgroundColor: value }}
        />

        <span
          className={`font-mono uppercase ${compact ? 'text-xs' : 'text-sm'}`}
        >
          {value}
        </span>

        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size={compact ? 'icon-xs' : 'icon-sm'}
            disabled={disabled}
            aria-label={`Editar ${label.toLowerCase()}`}
            title={`Editar ${label.toLowerCase()}`}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
          </Button>
        </Popover.Trigger>
      </div>

      <Popover.Portal>
        <Popover.Content
          aria-label={`Editar ${label.toLowerCase()}`}
          side="left"
          align="start"
          sideOffset={12}
          collisionPadding={12}
          className="z-50 w-72 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto overscroll-contain rounded-xl border bg-card p-3 text-card-foreground shadow-xl outline-none"
        >
          <ColorPickerContent
            value={value}
            label={label}
            onPreview={onPreview}
            onConfirm={confirmColor}
            onCancel={() => changeOpen(false)}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
