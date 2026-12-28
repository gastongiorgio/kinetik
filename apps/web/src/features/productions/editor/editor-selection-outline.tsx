import type { CSSProperties, PointerEvent } from 'react';

import { RotateCw } from 'lucide-react';

import {
  RESIZE_HANDLES,
  getResizeCursor,
  type ResizeHandle
} from './editor-element-resize';

import type {
  CompositionCanvas,
  CompositionTransform
} from '@kinetik/contracts';

interface EditorSelectionOutlineProps {
  transform: CompositionTransform;
  canvas: Pick<CompositionCanvas, 'width' | 'height'>;
  isText: boolean;
}

function hasOverflow(
  transform: CompositionTransform,
  canvas: Pick<CompositionCanvas, 'width' | 'height'>
): boolean {
  const radians = ((transform.rotation % 360) * Math.PI) / 180;

  const cos = Math.abs(Math.cos(radians));
  const sin = Math.abs(Math.sin(radians));

  const rotatedWidth = transform.width * cos + transform.height * sin;

  const rotatedHeight = transform.width * sin + transform.height * cos;

  const centerX = transform.x + transform.width / 2;

  const centerY = transform.y + transform.height / 2;

  const epsilon = 0.000001;

  return (
    centerX - rotatedWidth / 2 < -epsilon ||
    centerY - rotatedHeight / 2 < -epsilon ||
    centerX + rotatedWidth / 2 > canvas.width + epsilon ||
    centerY + rotatedHeight / 2 > canvas.height + epsilon
  );
}

export function EditorSelectionOutline({
  transform,
  canvas,
  isText
}: EditorSelectionOutlineProps) {
  const position: CSSProperties = {
    left: `${(transform.x / canvas.width) * 100}%`,
    top: `${(transform.y / canvas.height) * 100}%`,
    width: `${(transform.width / canvas.width) * 100}%`,
    height: `${(transform.height / canvas.height) * 100}%`,
    transform: `rotate(${transform.rotation}deg)`
  };

  const overflow = hasOverflow(transform, canvas);

  const solidClass = isText
    ? 'absolute inset-0 -bottom-0.5 outline outline-solid outline-selected-border'
    : 'absolute inset-0 border-2 border-solid border-selected-border';

  const dashedClass = isText
    ? 'absolute inset-0 -bottom-0.5 outline outline-dashed outline-selected-border'
    : 'absolute inset-0 border-2 border-dashed border-selected-border';

  return (
    <div
      data-testid="element-selection-overlay"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-10"
    >
      {overflow && (
        <div
          data-testid="element-selection-overflow"
          className="absolute"
          style={position}
        >
          <span className={dashedClass} />
        </div>
      )}

      <div className="absolute inset-0 overflow-hidden">
        <div
          data-testid="element-selection-solid"
          className="absolute"
          style={position}
        >
          <span className={solidClass} />
        </div>
      </div>
    </div>
  );
}

interface EditorResizeHandlesProps {
  isText: boolean;
  labelPrefix?: string;
  transform: CompositionTransform;
  canvas: Pick<CompositionCanvas, 'width' | 'height'>;
  onStart: (
    event: PointerEvent<HTMLButtonElement>,
    handle: ResizeHandle
  ) => void;
  onMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onFinish: (event: PointerEvent<HTMLButtonElement>) => void;
  onCancel: () => void;
}

export function EditorResizeHandles({
  isText,
  labelPrefix = 'Redimensionar',
  transform,
  canvas,
  onStart,
  onMove,
  onFinish,
  onCancel
}: EditorResizeHandlesProps) {
  const position: CSSProperties = {
    left: `${(transform.x / canvas.width) * 100}%`,
    top: `${(transform.y / canvas.height) * 100}%`,
    width: `${(transform.width / canvas.width) * 100}%`,
    height: `${(transform.height / canvas.height) * 100}%`,
    transform: `rotate(${transform.rotation}deg)`
  };

  return (
    <div
      role="group"
      aria-label="Controles de redimensionamiento"
      className="pointer-events-none absolute inset-0 z-10"
    >
      <div className="absolute" style={position}>
        {RESIZE_HANDLES.map((handle) => {
          const corner = handle.x !== 0 && handle.y !== 0;

          const shapeClass = corner
            ? 'size-2.5 rounded-full'
            : handle.x === 0
              ? 'h-1.5 w-3.5 rounded-full'
              : 'h-3.5 w-1.5 rounded-full';

          const label = `${labelPrefix}: ${handle.label.toLowerCase()}`;

          return (
            <button
              key={handle.id}
              type="button"
              tabIndex={-1}
              aria-label={label}
              title={
                corner
                  ? `${handle.label}: escalar proporcionalmente`
                  : isText
                    ? handle.x === 0
                      ? `${handle.label}: modificar altura y adaptar el texto`
                      : `${handle.label}: redistribuir el texto`
                    : `${handle.label}: modificar ${
                        handle.x === 0 ? 'altura' : 'ancho'
                      }`
              }
              className="pointer-events-auto absolute flex size-5 -translate-x-1/2 -translate-y-1/2 touch-none select-none items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{
                left: `${(handle.x + 1) * 50}%`,
                top: `${(handle.y + 1) * 50}%`,
                cursor: getResizeCursor(handle.id, transform.rotation)
              }}
              onClick={(event) => {
                event.stopPropagation();
              }}
              onPointerDown={(event) => onStart(event, handle.id)}
              onPointerMove={onMove}
              onPointerUp={onFinish}
              onPointerCancel={onCancel}
              onLostPointerCapture={onCancel}
              onKeyDown={(event) => {
                if (event.key !== 'Escape') {
                  return;
                }

                event.preventDefault();
                event.stopPropagation();
                onCancel();
              }}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none shrink-0 border border-selected-border bg-white shadow-sm ${shapeClass}`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface EditorRotationHandleProps {
  transform: CompositionTransform;
  canvas: Pick<CompositionCanvas, 'width' | 'height'>;
  rotating: boolean;
  onStart: (event: PointerEvent<HTMLButtonElement>) => void;
  onMove: (event: PointerEvent<HTMLButtonElement>) => void;
  onFinish: (event: PointerEvent<HTMLButtonElement>) => void;
  onCancel: () => void;
}

export function EditorRotationHandle({
  transform,
  canvas,
  rotating,
  onStart,
  onMove,
  onFinish,
  onCancel
}: EditorRotationHandleProps) {
  const position: CSSProperties = {
    left: `${(transform.x / canvas.width) * 100}%`,
    top: `${(transform.y / canvas.height) * 100}%`,
    width: `${(transform.width / canvas.width) * 100}%`,
    height: `${(transform.height / canvas.height) * 100}%`,
    transform: `rotate(${transform.rotation}deg)`
  };

  const displayedAngle = new Intl.NumberFormat('es-AR', {
    maximumFractionDigits: 2
  }).format(transform.rotation);

  return (
    <div
      data-testid="element-rotation-overlay"
      className="pointer-events-none absolute inset-0 z-10"
    >
      <div className="absolute" style={position}>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Rotar elemento"
          title="Arrastrá para rotar. Shift: incrementos de 15°. Escape: cancelar."
          className="pointer-events-auto absolute top-[calc(100%+28px)] left-1/2 flex size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none select-none items-center justify-center rounded-full border border-selected-border bg-selected-border text-primary-foreground shadow-sm outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
          onPointerDown={onStart}
          onPointerMove={onMove}
          onPointerUp={onFinish}
          onPointerCancel={onCancel}
          onLostPointerCapture={onCancel}
          onClick={(event) => {
            event.stopPropagation();
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') {
              return;
            }

            event.preventDefault();
            event.stopPropagation();

            onCancel();
          }}
        >
          <RotateCw aria-hidden="true" className="pointer-events-none size-4" />
        </button>

        {rotating && (
          <div className="absolute top-[calc(100%+56px)] left-1/2 -translate-x-1/2">
            <span
              data-testid="element-rotation-angle"
              className="block whitespace-nowrap rounded-md border bg-card px-2 py-1 text-xs font-medium tabular-nums text-card-foreground shadow-sm"
              style={{
                transform: `rotate(${-transform.rotation}deg)`
              }}
            >
              {displayedAngle}°
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
