import { useEffect, useRef, useState, type PointerEvent } from 'react';

import {
  compositionSafeAreaMarginsSchema,
  type CanvasDimensions,
  type CompositionSafeAreaMargins
} from '@kinetik/contracts';

interface EditorSafeAreaGuidesProps {
  canvas: CanvasDimensions;
  margins: CompositionSafeAreaMargins;
  canEdit: boolean;
  onChange: (margins: CompositionSafeAreaMargins) => void;
  rulersVisible: boolean;
  shadeMargins?: boolean;
  onActiveGuideChange: (guide: ActiveSafeAreaGuide | null) => void;
}

type MarginSide = keyof CompositionSafeAreaMargins;

export interface ActiveSafeAreaGuide {
  side: MarginSide;
  value: number;
}

interface GuideDragSession {
  side: MarginSide;
  pointerId: number;
  initialClient: number;
  displayedExtent: number;
  initialMargins: CompositionSafeAreaMargins;
}

const guides = [
  {
    side: 'top',
    label: 'superior',
    horizontal: true
  },
  {
    side: 'bottom',
    label: 'inferior',
    horizontal: true
  },
  {
    side: 'left',
    label: 'izquierdo',
    horizontal: false
  },
  {
    side: 'right',
    label: 'derecho',
    horizontal: false
  }
] as const;

const oppositeSides: Record<MarginSide, MarginSide> = {
  top: 'bottom',
  bottom: 'top',
  left: 'right',
  right: 'left'
};

function isHorizontal(side: MarginSide): boolean {
  return side === 'top' || side === 'bottom';
}

function getDirection(side: MarginSide): number {
  return side === 'bottom' || side === 'right' ? -1 : 1;
}

function getExtent(side: MarginSide, canvas: CanvasDimensions): number {
  return isHorizontal(side) ? canvas.height : canvas.width;
}

function getClientPosition(
  side: MarginSide,
  event: PointerEvent<HTMLButtonElement>
): number {
  return isHorizontal(side) ? event.clientY : event.clientX;
}

function updateMargin(
  margins: CompositionSafeAreaMargins,
  side: MarginSide,
  canvas: CanvasDimensions,
  deltaPixels: number
): CompositionSafeAreaMargins {
  if (!Number.isFinite(deltaPixels) || deltaPixels === 0) {
    return margins;
  }

  const extent = getExtent(side, canvas);

  const max = Math.max(0, 1 - margins[oppositeSides[side]] - 1 / extent);

  const requested = Math.round(margins[side] * extent + deltaPixels) / extent;

  const value = Math.max(0, Math.min(max, requested));

  if (value === margins[side]) {
    return margins;
  }

  const result = compositionSafeAreaMarginsSchema.safeParse({
    ...margins,
    [side]: value
  });

  return result.success ? result.data : margins;
}

export function EditorSafeAreaGuides({
  canvas,
  margins,
  canEdit,
  onChange,
  rulersVisible,
  shadeMargins = false,
  onActiveGuideChange
}: EditorSafeAreaGuidesProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<GuideDragSession | null>(null);

  const [preview, setPreview] = useState<{
    base: CompositionSafeAreaMargins;
    margins: CompositionSafeAreaMargins;
    side: MarginSide;
  } | null>(null);

  const activePreview = canEdit && preview?.base === margins ? preview : null;

  const displayedMargins = activePreview?.margins ?? margins;

  const [hoveredSide, setHoveredSide] = useState<MarginSide | null>(null);

  const activeSide = canEdit ? (activePreview?.side ?? hoveredSide) : null;

  const activeValue = activeSide === null ? null : displayedMargins[activeSide];

  useEffect(() => {
    onActiveGuideChange(
      activeSide !== null && activeValue !== null
        ? {
            side: activeSide,
            value: activeValue
          }
        : null
    );
  }, [activeSide, activeValue, onActiveGuideChange]);

  useEffect(() => () => onActiveGuideChange(null), [onActiveGuideChange]);

  function clearDrag() {
    dragRef.current = null;
    setPreview(null);
  }

  function startDrag(side: MarginSide, event: PointerEvent<HTMLButtonElement>) {
    if (
      !canEdit ||
      event.button !== 0 ||
      event.isPrimary === false ||
      dragRef.current
    ) {
      return;
    }

    const bounds = overlayRef.current?.parentElement?.getBoundingClientRect();

    if (!bounds) {
      return;
    }

    const displayedExtent = isHorizontal(side) ? bounds.height : bounds.width;

    if (displayedExtent <= 0) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    dragRef.current = {
      side,
      pointerId: event.pointerId,
      initialClient: getClientPosition(side, event),
      displayedExtent,
      initialMargins: margins
    };

    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function getDragMargins(
    session: GuideDragSession,
    event: PointerEvent<HTMLButtonElement>
  ): CompositionSafeAreaMargins {
    const clientDelta =
      getClientPosition(session.side, event) - session.initialClient;

    const deltaPixels =
      (clientDelta / session.displayedExtent) *
      getExtent(session.side, canvas) *
      getDirection(session.side);

    return updateMargin(
      session.initialMargins,
      session.side,
      canvas,
      deltaPixels
    );
  }

  function moveDrag(event: PointerEvent<HTMLButtonElement>) {
    const session = dragRef.current;

    if (!session || session.pointerId !== event.pointerId) {
      return;
    }

    if (!canEdit || session.initialMargins !== margins) {
      clearDrag();
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    setPreview({
      base: session.initialMargins,
      margins: getDragMargins(session, event),
      side: session.side
    });
  }

  function finishDrag(event: PointerEvent<HTMLButtonElement>) {
    const session = dragRef.current;

    if (!session || session.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    const next =
      canEdit && session.initialMargins === margins
        ? getDragMargins(session, event)
        : margins;

    clearDrag();

    if (next !== margins) {
      onChange(next);
    }
  }

  function cancelDrag(event: PointerEvent<HTMLButtonElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      clearDrag();
    }
  }

  return (
    <div
      ref={overlayRef}
      data-testid="safe-area-guides"
      className="pointer-events-none absolute inset-0 z-5"
    >
      {shadeMargins && (
        <div
          aria-hidden="true"
          data-testid="safe-area-shading"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          {[
            {
              side: 'top',
              style: {
                top: 0,
                left: 0,
                right: 0,
                height: `${displayedMargins.top * 100}%`
              }
            },
            {
              side: 'bottom',
              style: {
                bottom: 0,
                left: 0,
                right: 0,
                height: `${displayedMargins.bottom * 100}%`
              }
            },
            {
              side: 'left',
              style: {
                top: `${displayedMargins.top * 100}%`,
                bottom: `${displayedMargins.bottom * 100}%`,
                left: 0,
                width: `${displayedMargins.left * 100}%`
              }
            },
            {
              side: 'right',
              style: {
                top: `${displayedMargins.top * 100}%`,
                bottom: `${displayedMargins.bottom * 100}%`,
                right: 0,
                width: `${displayedMargins.right * 100}%`
              }
            }
          ].map(({ side, style }) => (
            <div
              key={side}
              data-testid={`safe-area-shade-${side}`}
              className="absolute bg-black/25"
              style={{
                ...style,
                backgroundImage:
                  'repeating-linear-gradient(135deg, rgb(148 163 184 / 0.28) 0 1px, transparent 1px 8px)'
              }}
            />
          ))}
        </div>
      )}

      {guides.map(({ side, label, horizontal }) => {
        const dragging = activePreview?.side === side;

        const value = displayedMargins[side] * getExtent(side, canvas);

        return (
          <div
            key={side}
            data-testid={`safe-area-guide-${side}`}
            className={`absolute border-dashed border-selected-border ${
              horizontal ? 'inset-x-0 border-t' : 'inset-y-0 border-l'
            }`}
            style={{ [side]: `${displayedMargins[side] * 100}%` }}
          >
            {canEdit && (
              <button
                type="button"
                aria-label={`Mover guía de margen ${label}`}
                title={`Arrastrar margen ${label}`}
                className={`pointer-events-auto absolute touch-none border-0 bg-transparent p-0 outline-none focus-visible:ring-1 focus-visible:ring-primary ${
                  horizontal
                    ? 'inset-x-0 top-0 h-3 -translate-y-1/2 cursor-ns-resize'
                    : 'inset-y-0 left-0 w-3 -translate-x-1/2 cursor-ew-resize'
                }`}
                onPointerEnter={() => setHoveredSide(side)}
                onPointerLeave={() =>
                  setHoveredSide((current) =>
                    current === side ? null : current
                  )
                }
                onPointerDown={(event) => startDrag(side, event)}
                onPointerMove={moveDrag}
                onPointerUp={finishDrag}
                onPointerCancel={cancelDrag}
                onLostPointerCapture={cancelDrag}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && dragRef.current) {
                    event.preventDefault();
                    event.stopPropagation();

                    const pointerId = dragRef.current.pointerId;

                    clearDrag();

                    if (event.currentTarget.hasPointerCapture?.(pointerId)) {
                      event.currentTarget.releasePointerCapture(pointerId);
                    }

                    return;
                  }

                  if (dragRef.current || !canEdit) {
                    return;
                  }

                  const negativeKey = horizontal ? 'ArrowUp' : 'ArrowLeft';

                  const positiveKey = horizontal ? 'ArrowDown' : 'ArrowRight';

                  if (event.key !== negativeKey && event.key !== positiveKey) {
                    return;
                  }

                  event.preventDefault();
                  event.stopPropagation();

                  const step = event.shiftKey ? 10 : 1;

                  const delta =
                    (event.key === negativeKey ? -step : step) *
                    getDirection(side);

                  const next = updateMargin(margins, side, canvas, delta);

                  if (next !== margins) {
                    onChange(next);
                  }
                }}
              />
            )}

            {dragging && !rulersVisible && (
              <span
                aria-hidden="true"
                className={`absolute z-10 rounded-md border bg-card px-1.5 py-1 text-xs whitespace-nowrap tabular-nums text-foreground shadow-sm ${
                  horizontal
                    ? 'top-1 left-1/2 -translate-x-1/2'
                    : 'top-1/2 left-1 -translate-y-1/2'
                }`}
              >
                {Math.round(value)} px
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
