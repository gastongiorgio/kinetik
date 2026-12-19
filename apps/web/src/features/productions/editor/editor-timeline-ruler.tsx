import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent
} from 'react';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

interface EditorTimelineRulerProps {
  durationMs: number;
  pixelsPerSecond: number;
  positionMs: number;
  positionPx: number;
  disabled?: boolean;
  onSeek: (positionMs: number) => void;
}

interface RulerTick {
  timeMs: number;
  position: number;
  major: boolean;
}

const TARGET_MAJOR_TICK_WIDTH = 80;

const MAX_MAJOR_TICKS = 200;

const ADD_CONTAINER_WIDTH = 44;

function createRulerTicks(width: number, pixelsPerSecond: number): RulerTick[] {
  const pixelsPerMillisecond = pixelsPerSecond / 1000;

  const targetIntervalMs = Math.max(
    1,
    TARGET_MAJOR_TICK_WIDTH / pixelsPerMillisecond,
    width / MAX_MAJOR_TICKS / pixelsPerMillisecond
  );

  const magnitude = 10 ** Math.floor(Math.log10(targetIntervalMs));

  const normalized = targetIntervalMs / magnitude;

  const multiplier =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;

  const majorIntervalMs = multiplier * magnitude;

  const subdivisions = multiplier === 2 ? 4 : 5;

  const ticks: RulerTick[] = [];

  const majorCount = Math.floor(
    width / (majorIntervalMs * pixelsPerMillisecond)
  );

  for (let majorIndex = 0; majorIndex <= majorCount; majorIndex += 1) {
    const majorTimeMs = majorIndex * majorIntervalMs;

    for (let subdivision = 0; subdivision < subdivisions; subdivision += 1) {
      const timeMs = Math.round(
        majorTimeMs + (subdivision * majorIntervalMs) / subdivisions
      );

      const position = timeMs * pixelsPerMillisecond;

      if (position >= width) {
        break;
      }

      ticks.push({
        timeMs,
        position,
        major: subdivision === 0
      });
    }
  }

  return ticks;
}

export function EditorTimelineRuler({
  durationMs,
  pixelsPerSecond,
  positionMs,
  positionPx,
  disabled = false,
  onSeek
}: EditorTimelineRulerProps) {
  const activePointerId = useRef<number | null>(null);

  const unavailable = disabled || durationMs <= 0;
  const rulerRef = useRef<HTMLDivElement>(null);

  const [viewportWidth, setViewportWidth] = useState(0);

  useEffect(() => {
    const viewport = rulerRef.current?.closest<HTMLElement>(
      '[data-timeline-viewport]'
    );

    if (!viewport) {
      return;
    }

    function measure() {
      if (viewport) {
        setViewportWidth(Math.max(0, viewport.clientWidth - 4));
      }
    }

    const frame = window.requestAnimationFrame(measure);

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);

    observer?.observe(viewport);

    window.addEventListener('resize', measure);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const timelineWidth = (durationMs / 1000) * pixelsPerSecond;

  const width = Math.max(viewportWidth, timelineWidth + ADD_CONTAINER_WIDTH);

  const ticks = useMemo(
    () => createRulerTicks(width, pixelsPerSecond),
    [width, pixelsPerSecond]
  );

  function seekTo(position: number) {
    if (unavailable) {
      return;
    }

    onSeek(Math.max(0, Math.min(durationMs, Math.round(position))));
  }

  function seekAtPointer(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();

    const position = ((event.clientX - bounds.left) / pixelsPerSecond) * 1000;

    seekTo(position);
  }

  function startSeeking(event: PointerEvent<HTMLDivElement>) {
    if (
      unavailable ||
      event.button !== 0 ||
      event.isPrimary === false ||
      activePointerId.current !== null
    ) {
      return;
    }

    event.preventDefault();

    activePointerId.current = event.pointerId;

    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture?.(event.pointerId);

    seekAtPointer(event);
  }

  function moveSeeking(event: PointerEvent<HTMLDivElement>) {
    if (unavailable || activePointerId.current !== event.pointerId) {
      return;
    }

    event.preventDefault();

    seekAtPointer(event);
  }

  function finishSeeking(event: PointerEvent<HTMLDivElement>) {
    if (activePointerId.current !== event.pointerId) {
      return;
    }

    activePointerId.current = null;

    seekAtPointer(event);
  }

  function cancelSeeking(event: PointerEvent<HTMLDivElement>) {
    if (activePointerId.current === event.pointerId) {
      activePointerId.current = null;
    }
  }

  function handleKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (unavailable) {
      return;
    }

    const stepMs = event.shiftKey ? 1000 : 100;

    let nextPosition: number;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextPosition = positionMs + stepMs;
        break;

      case 'ArrowLeft':
      case 'ArrowDown':
        nextPosition = positionMs - stepMs;
        break;

      case 'Home':
        nextPosition = 0;
        break;

      case 'End':
        nextPosition = durationMs;
        break;

      case 'PageUp':
        nextPosition = positionMs + 1000;
        break;

      case 'PageDown':
        nextPosition = positionMs - 1000;
        break;

      default:
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    seekTo(nextPosition);
  }

  return (
    <div
      ref={rulerRef}
      role="group"
      aria-label="Regla temporal"
      className="sticky top-0 z-40 mx-0.5 h-6 shrink-0 overflow-hidden border-b border-border/60 bg-card select-none desktop:bg-background"
      style={{ width }}
    >
      {ticks.map((tick) => (
        <div
          key={tick.timeMs}
          data-time-ms={tick.timeMs}
          data-major-tick={tick.major}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-px"
          style={{ left: tick.position }}
        >
          {tick.major && (
            <span
              className={`absolute top-0 whitespace-nowrap text-[0.625rem] leading-none tabular-nums text-muted-foreground ${
                tick.timeMs === 0 ? 'left-0' : 'left-1/2 -translate-x-1/2'
              }`}
            >
              {formatSceneDurationSeconds(tick.timeMs)}s
            </span>
          )}

          <span
            className={`absolute bottom-0 left-0 w-px ${
              tick.major
                ? 'h-2.5 bg-muted-foreground/70'
                : 'h-1.5 bg-muted-foreground/40'
            }`}
          />
        </div>
      ))}

      <div
        role="slider"
        aria-label="Posición de reproducción"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={durationMs}
        aria-valuenow={positionMs}
        aria-valuetext={`${formatSceneDurationSeconds(positionMs)} s de ${formatSceneDurationSeconds(durationMs)} s`}
        aria-disabled={unavailable}
        tabIndex={unavailable ? -1 : 0}
        className={`absolute inset-0 z-10 touch-none outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-ring ${
          unavailable ? 'cursor-default' : 'cursor-col-resize'
        }`}
        onPointerDown={startSeeking}
        onPointerMove={moveSeeking}
        onPointerUp={finishSeeking}
        onPointerCancel={cancelSeeking}
        onLostPointerCapture={cancelSeeking}
        onKeyDown={handleKeyboard}
      >
        <div
          aria-hidden="true"
          data-testid="timeline-playhead-marker"
          className="pointer-events-none absolute bottom-0 h-2.5 w-3 -translate-x-1/2 bg-primary"
          style={{
            left: positionPx,
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)'
          }}
        />
      </div>
    </div>
  );
}
