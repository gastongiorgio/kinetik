import { useEffect, useRef, useState } from 'react';

import type { CanvasDimensions } from '@kinetik/contracts';

interface EditorCanvasRulersProps {
  canvas: CanvasDimensions;
}

interface RulerTick {
  value: number;
  position: number;
  major: boolean;
}

const TARGET_MAJOR_SPACING = 64;
const MAX_MAJOR_TICKS = 100;

function createTicks(extent: number, displayedSize: number): RulerTick[] {
  const target = Math.max(
    1,
    (extent / Math.max(1, displayedSize)) * TARGET_MAJOR_SPACING,
    extent / MAX_MAJOR_TICKS
  );

  const magnitude = 10 ** Math.floor(Math.log10(target));
  const normalized = target / magnitude;

  const multiplier =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

  const majorStep = multiplier * magnitude;

  const subdivisions = majorStep < 5 ? majorStep : multiplier === 2 ? 4 : 5;

  const ticks: RulerTick[] = [];

  const majorCount = Math.floor(extent / majorStep);

  for (let majorIndex = 0; majorIndex <= majorCount; majorIndex += 1) {
    for (let minorIndex = 0; minorIndex < subdivisions; minorIndex += 1) {
      const value =
        majorIndex * majorStep + (minorIndex * majorStep) / subdivisions;

      if (value >= extent) {
        break;
      }

      ticks.push({
        value,
        position: (value / extent) * 100,
        major: minorIndex === 0
      });
    }
  }

  return ticks;
}

export function EditorCanvasRulers({ canvas }: EditorCanvasRulersProps) {
  const rulersRef = useRef<HTMLDivElement>(null);

  const [displayedSize, setDisplayedSize] = useState<CanvasDimensions | null>(
    null
  );

  useEffect(() => {
    const element = rulersRef.current?.parentElement;

    if (!element) {
      return;
    }

    function measure() {
      const bounds = element!.getBoundingClientRect();

      if (bounds.width <= 0 || bounds.height <= 0) {
        return;
      }

      setDisplayedSize((current) => {
        if (
          current?.width === bounds.width &&
          current.height === bounds.height
        ) {
          return current;
        }

        return {
          width: bounds.width,
          height: bounds.height
        };
      });
    }

    const frame = window.requestAnimationFrame(measure);

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);

    observer?.observe(element);

    window.addEventListener('resize', measure);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const horizontalTicks = createTicks(
    canvas.width,
    displayedSize?.width ?? canvas.width
  );

  const verticalTicks = createTicks(
    canvas.height,
    displayedSize?.height ?? canvas.height
  );

  return (
    <div
      ref={rulersRef}
      data-testid="canvas-rulers"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-5 select-none"
    >
      <div
        data-testid="canvas-ruler-corner"
        className="absolute right-full bottom-full flex size-6 items-center justify-center border border-border/60 bg-card text-[0.5625rem] text-muted-foreground"
      >
        px
      </div>

      <div
        data-testid="canvas-ruler-horizontal"
        className="absolute inset-x-0 bottom-full h-6 overflow-hidden border-b border-border/60 bg-card"
      >
        {horizontalTicks.map((tick) => (
          <div
            key={tick.value}
            data-ruler-value={tick.value}
            data-major-tick={tick.major}
            className="absolute inset-y-0"
            style={{ left: `${tick.position}%` }}
          >
            {tick.major && (
              <span className="absolute top-0.5 left-1 text-[0.625rem] leading-none tabular-nums text-muted-foreground">
                {tick.value}
              </span>
            )}

            <span
              className={`absolute bottom-0 w-px ${
                tick.major
                  ? 'h-2.5 bg-muted-foreground/80'
                  : 'h-1.5 bg-muted-foreground/40'
              }`}
            />
          </div>
        ))}
      </div>

      <div
        data-testid="canvas-ruler-vertical"
        className="absolute inset-y-0 right-full w-6 overflow-hidden border-r border-border/60 bg-card"
      >
        {verticalTicks.map((tick) => (
          <div
            key={tick.value}
            data-ruler-value={tick.value}
            data-major-tick={tick.major}
            className="absolute inset-x-0"
            style={{ top: `${tick.position}%` }}
          >
            {tick.major && (
              <span className="absolute top-1 left-0.5 text-[0.625rem] leading-none tabular-nums text-muted-foreground [writing-mode:vertical-rl]">
                {tick.value}
              </span>
            )}

            <span
              className={`absolute right-0 h-px ${
                tick.major
                  ? 'w-2.5 bg-muted-foreground/80'
                  : 'w-1.5 bg-muted-foreground/40'
              }`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
