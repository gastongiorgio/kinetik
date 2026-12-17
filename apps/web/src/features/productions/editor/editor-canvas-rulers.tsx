import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import type { CanvasDimensions } from '@kinetik/contracts';

import type { ActiveSafeAreaGuide } from './editor-safe-area-guides';

interface EditorCanvasRulersProps {
  canvas: CanvasDimensions;
  canvasRef: RefObject<HTMLDivElement | null>;
  stageRef: RefObject<HTMLDivElement | null>;
  visible: boolean;
  zoom: number;
  activeGuide: ActiveSafeAreaGuide | null;
}

interface WorkspaceLayout {
  stageLeft: number;
  stageTop: number;
  stageWidth: number;
  stageHeight: number;
  canvasLeft: number;
  canvasTop: number;
  canvasWidth: number;
  canvasHeight: number;
}

interface RulerTick {
  value: number;
  position: number;
  major: boolean;
}

const RULER_SIZE = 24;
const TARGET_MAJOR_SPACING = 44;
const MAX_MAJOR_TICKS = 100;

function createTicks(
  extent: number,
  displayedSize: number,
  origin: number
): RulerTick[] {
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

  for (
    let majorIndex = 0;
    majorIndex <= Math.floor(extent / majorStep);
    majorIndex += 1
  ) {
    for (let minorIndex = 0; minorIndex < subdivisions; minorIndex += 1) {
      const value =
        majorIndex * majorStep + (minorIndex * majorStep) / subdivisions;

      if (value > extent) {
        break;
      }

      ticks.push({
        value,
        position: origin + (value / extent) * displayedSize,
        major: minorIndex === 0
      });
    }
  }

  return ticks;
}

function fallbackLayout(
  canvas: CanvasDimensions,
  visible: boolean
): WorkspaceLayout {
  return {
    stageLeft: visible ? RULER_SIZE : 0,
    stageTop: visible ? RULER_SIZE : 0,
    stageWidth: canvas.width,
    stageHeight: canvas.height,
    canvasLeft: 0,
    canvasTop: 0,
    canvasWidth: canvas.width,
    canvasHeight: canvas.height
  };
}

export function EditorCanvasRulers({
  canvas,
  canvasRef,
  stageRef,
  visible,
  zoom,
  activeGuide
}: EditorCanvasRulersProps) {
  const overlayRef = useRef<HTMLDivElement>(null);

  const [measuredLayout, setMeasuredLayout] = useState<WorkspaceLayout | null>(
    null
  );

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    const stage = stageRef.current;
    const canvasElement = canvasRef.current;

    if (!overlay || !stage || !canvasElement) {
      return;
    }

    function measure() {
      if (!overlay || !stage || !canvasElement) {
        return;
      }

      const overlayBounds = overlay.getBoundingClientRect();
      const stageBounds = stage.getBoundingClientRect();
      const canvasBounds = canvasElement.getBoundingClientRect();

      if (
        stageBounds.width <= 0 ||
        stageBounds.height <= 0 ||
        canvasBounds.width <= 0 ||
        canvasBounds.height <= 0
      ) {
        return;
      }

      const stageOriginX = stageBounds.left + stage.clientLeft;

      const stageOriginY = stageBounds.top + stage.clientTop;

      const next: WorkspaceLayout = {
        stageLeft: stageOriginX - overlayBounds.left,
        stageTop: stageOriginY - overlayBounds.top,
        stageWidth: stage.clientWidth || stageBounds.width,
        stageHeight: stage.clientHeight || stageBounds.height,
        canvasLeft: canvasBounds.left - stageOriginX,
        canvasTop: canvasBounds.top - stageOriginY,
        canvasWidth: canvasBounds.width,
        canvasHeight: canvasBounds.height
      };

      setMeasuredLayout((current) => {
        if (
          current &&
          (Object.keys(next) as Array<keyof WorkspaceLayout>).every(
            (key) => current[key] === next[key]
          )
        ) {
          return current;
        }

        return next;
      });
    }

    const frame = window.requestAnimationFrame(measure);

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);

    observer?.observe(stage);
    observer?.observe(canvasElement);
    observer?.observe(overlay);

    stage.addEventListener('scroll', measure, {
      passive: true
    });

    window.addEventListener('resize', measure);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      stage.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [canvas.width, canvas.height, canvasRef, stageRef, visible, zoom]);

  const layout = measuredLayout ?? fallbackLayout(canvas, visible);

  const horizontalTicks = visible
    ? createTicks(canvas.width, layout.canvasWidth, layout.canvasLeft)
    : [];

  const verticalTicks = visible
    ? createTicks(canvas.height, layout.canvasHeight, layout.canvasTop)
    : [];

  const rulerTop = visible ? RULER_SIZE : 0;

  const verticalOffset = Math.max(0, layout.stageTop - rulerTop);

  const horizontalGuide =
    activeGuide?.side === 'top' || activeGuide?.side === 'bottom';

  const reversedGuide =
    activeGuide?.side === 'bottom' || activeGuide?.side === 'right';

  const guideRatio = activeGuide
    ? reversedGuide
      ? 1 - activeGuide.value
      : activeGuide.value
    : 0;

  const guideCoordinate = Math.round(
    guideRatio * (horizontalGuide ? canvas.height : canvas.width)
  );

  const guidePosition = horizontalGuide
    ? layout.canvasTop + guideRatio * layout.canvasHeight
    : layout.canvasLeft + guideRatio * layout.canvasWidth;

  return (
    <div
      ref={overlayRef}
      data-testid="canvas-workspace-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-5 select-none"
    >
      {activeGuide && (
        <div
          className="absolute overflow-hidden"
          style={{
            left: layout.stageLeft,
            top: rulerTop,
            width: layout.stageWidth,
            height: layout.stageHeight + verticalOffset
          }}
        >
          <div
            data-testid="active-safe-area-guide-extension"
            data-guide-side={activeGuide.side}
            data-coordinate={guideCoordinate}
            className={`absolute border-selected-border ${
              horizontalGuide ? 'inset-x-0 border-t' : 'inset-y-0 border-l'
            }`}
            style={
              horizontalGuide
                ? { top: guidePosition + verticalOffset }
                : { left: guidePosition }
            }
          />
        </div>
      )}

      {visible && (
        <div data-testid="canvas-rulers" className="absolute inset-0">
          <div
            data-testid="canvas-ruler-corner"
            className="absolute top-0 left-0 flex size-6 items-center justify-center border-r border-b bg-background text-[0.5625rem] text-muted-foreground"
          >
            px
          </div>

          <div
            data-testid="canvas-ruler-horizontal"
            className="absolute top-0 h-6 overflow-hidden border-b bg-background"
            style={{
              left: layout.stageLeft,
              width: layout.stageWidth
            }}
          >
            {horizontalTicks
              .filter(
                (tick) =>
                  tick.position >= 0 && tick.position < layout.stageWidth
              )
              .map((tick) => (
                <div
                  key={tick.value}
                  data-ruler-value={tick.value}
                  data-major-tick={tick.major}
                  className="absolute inset-y-0"
                  style={{ left: tick.position }}
                >
                  {tick.major && (
                    <span className="absolute top-0.5 left-1 whitespace-nowrap text-[0.625rem] leading-none tabular-nums text-muted-foreground">
                      {tick.value}
                    </span>
                  )}

                  <span
                    className={`absolute bottom-0 w-px ${
                      tick.major
                        ? 'h-2.5 bg-muted-foreground/70'
                        : 'h-1 bg-muted-foreground/35'
                    }`}
                  />
                </div>
              ))}

            {activeGuide && !horizontalGuide && (
              <span
                data-testid="canvas-ruler-guide-marker"
                className="absolute top-0 z-10 rounded-sm bg-primary px-1 text-[0.625rem] leading-4 font-medium whitespace-nowrap text-primary-foreground"
                style={{ left: guidePosition }}
              >
                {guideCoordinate}
              </span>
            )}
          </div>

          <div
            data-testid="canvas-ruler-vertical"
            className="absolute left-0 w-6 overflow-hidden border-r bg-background"
            style={{
              top: rulerTop,
              height: layout.stageHeight + verticalOffset
            }}
          >
            {verticalTicks
              .filter(
                (tick) =>
                  tick.position >= 0 && tick.position < layout.stageHeight
              )
              .map((tick) => (
                <div
                  key={tick.value}
                  data-ruler-value={tick.value}
                  data-major-tick={tick.major}
                  className="absolute inset-x-0"
                  style={{ top: tick.position + verticalOffset }}
                >
                  {tick.major && (
                    <span className="absolute top-1 left-0.5 whitespace-nowrap text-[0.625rem] leading-none tabular-nums text-muted-foreground [writing-mode:vertical-rl]">
                      {tick.value}
                    </span>
                  )}

                  <span
                    className={`absolute right-0 h-px ${
                      tick.major
                        ? 'w-2.5 bg-muted-foreground/70'
                        : 'w-1 bg-muted-foreground/35'
                    }`}
                  />
                </div>
              ))}

            {activeGuide && horizontalGuide && (
              <span
                data-testid="canvas-ruler-guide-marker"
                className="absolute left-0 z-10 rounded-sm bg-primary py-1 text-[0.625rem] leading-4 font-medium whitespace-nowrap text-primary-foreground [writing-mode:vertical-rl]"
                style={{ top: guidePosition + verticalOffset }}
              >
                {guideCoordinate}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
