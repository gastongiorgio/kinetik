import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

interface EditorTimelineContentProps {
  temporal: boolean;
  positionMs: number;
  positionPx: number;
  durationMs: number;
  pixelsPerSecond: number;
  disabled?: boolean;
  onSeek: (positionMs: number) => void;
  children: ReactNode;
}

interface PlayheadDragSession {
  pointerId: number;
  startClientX: number;
  startPositionMs: number;
  startScrollLeft: number;
  pixelsPerSecond: number;
  viewport: HTMLElement;
}

export function EditorTimelineContent({
  temporal,
  positionMs,
  positionPx,
  durationMs,
  pixelsPerSecond,
  disabled = false,
  onSeek,
  children
}: EditorTimelineContentProps) {
  const dragSession = useRef<PlayheadDragSession | null>(null);

  const [dragging, setDragging] = useState(false);

  const unavailable = disabled || durationMs <= 0;

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (
      unavailable ||
      event.button !== 0 ||
      event.isPrimary === false ||
      dragSession.current !== null
    ) {
      return;
    }

    const viewport = event.currentTarget.closest<HTMLElement>(
      '[data-timeline-viewport]'
    );

    if (!viewport) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    dragSession.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startPositionMs: positionMs,
      startScrollLeft: viewport.scrollLeft,
      pixelsPerSecond,
      viewport
    };

    event.currentTarget.setPointerCapture?.(event.pointerId);

    setDragging(true);

    // Pausa la reproducción sin alterar el instante inicial.
    onSeek(positionMs);
  }

  function seekFromDrag(event: PointerEvent<HTMLDivElement>) {
    const session = dragSession.current;

    if (unavailable || !session || session.pointerId !== event.pointerId) {
      return;
    }

    const deltaX =
      event.clientX -
      session.startClientX +
      session.viewport.scrollLeft -
      session.startScrollLeft;

    const nextPosition =
      session.startPositionMs + (deltaX / session.pixelsPerSecond) * 1000;

    onSeek(Math.max(0, Math.min(durationMs, Math.round(nextPosition))));
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragSession.current?.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    seekFromDrag(event);
  }

  function clearDrag(pointerId: number) {
    if (dragSession.current?.pointerId !== pointerId) {
      return;
    }

    dragSession.current = null;

    setDragging(false);
  }

  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    if (dragSession.current?.pointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    seekFromDrag(event);
    clearDrag(event.pointerId);
  }

  function cancelDrag(event: PointerEvent<HTMLDivElement>) {
    clearDrag(event.pointerId);
  }

  if (!temporal) {
    return <>{children}</>;
  }

  return (
    <div
      data-timeline-content=""
      className="relative min-h-full w-max min-w-full"
    >
      <div
        aria-hidden="true"
        data-testid="timeline-playhead"
        data-dragging={dragging ? 'true' : undefined}
        className={`group/playhead absolute inset-y-0 z-30 ml-0.5 w-2 -translate-x-1/2 select-none ${
          unavailable ? 'pointer-events-none' : 'cursor-col-resize touch-none'
        }`}
        style={{ left: positionPx }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={cancelDrag}
        onLostPointerCapture={cancelDrag}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          data-testid="timeline-playhead-line"
          className={`pointer-events-none absolute inset-y-0 left-1/2 bg-primary ${
            dragging
              ? '-ml-px w-[3px]'
              : 'w-px group-hover/playhead:-ml-px group-hover/playhead:w-[3px]'
          }`}
        />
      </div>

      {children}
    </div>
  );
}
