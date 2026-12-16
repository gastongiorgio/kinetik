import { useState, type PointerEvent as ReactPointerEvent } from 'react';

import type {
  CompositionScene,
  CompositionTemporalElementType,
  CompositionTemporalLayer,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { EyeOff, Image, Lock, Square, Type, Video } from 'lucide-react';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

import {
  clampLayerTimingValue,
  getGlobalLayerMoveBounds,
  getSceneLayerTimingBounds,
  type LayerTimingBounds,
  type LayerTimingChange
} from '../editor-layer-timing';

interface SceneDurationPreview {
  sceneId: string;
  durationMs: number;
}

interface EditorTimelineLayersProps {
  composition: TemporalCompositionDocument;
  canEdit: boolean;
  onChangeLayerTiming: (
    ownerId: string,
    elementId: string,
    change: LayerTimingChange
  ) => void;
  pixelsPerSecond: number;
  activeSceneId: string;
  selectedElementId: string | null;
  sceneDurationPreview: SceneDurationPreview | null;
  selectionDisabled: boolean;
  onSelectLayer: (ownerId: string, elementId: string) => void;
}

type TimelineLayerScope = 'scene' | 'track';

interface TimelineLayerBlock {
  ownerId: string;
  scope: TimelineLayerScope;
  ownerLabel: string;
  layer: CompositionTemporalLayer;
  startMs: number;
}

interface TimelineRow {
  key: string;
  trackId?: string;
  enabled: boolean;
  blocks: TimelineLayerBlock[];
}

const layerIcons = {
  TEXT: Type,
  IMAGE: Image,
  VIDEO: Video,
  SHAPE: Square
} satisfies Record<CompositionTemporalElementType, typeof Type>;

const layerLabels: Record<CompositionTemporalElementType, string> = {
  TEXT: 'Texto',
  IMAGE: 'Imagen',
  VIDEO: 'Video',
  SHAPE: 'Forma'
};

const layerColors: Record<CompositionTemporalElementType, string> = {
  TEXT: 'bg-cyan-100 text-cyan-950 dark:bg-cyan-900 dark:text-cyan-100',
  IMAGE: 'bg-teal-100 text-teal-950 dark:bg-teal-900 dark:text-teal-100',
  VIDEO: 'bg-blue-100 text-blue-950 dark:bg-blue-900 dark:text-blue-100',
  SHAPE: 'bg-slate-200 text-slate-900 dark:bg-slate-700 dark:text-slate-100'
};

function buildLocalRows(
  scenes: readonly CompositionScene[],
  preview: SceneDurationPreview | null
) {
  const rows: TimelineRow[] = [];

  let sceneStartMs = 0;

  for (const [sceneIndex, scene] of scenes.entries()) {
    const orderedLayers = [...scene.layers].reverse();

    for (const [rowIndex, layer] of orderedLayers.entries()) {
      const row = rows[rowIndex] ?? {
        key: `local-${rowIndex}`,
        enabled: true,
        blocks: []
      };

      row.blocks.push({
        ownerId: scene.id,
        scope: 'scene',
        ownerLabel: `Escena ${sceneIndex + 1}`,
        layer,
        startMs: sceneStartMs + layer.startMs
      });

      rows[rowIndex] = row;
    }

    sceneStartMs +=
      preview?.sceneId === scene.id ? preview.durationMs : scene.durationMs;
  }

  return {
    rows,
    totalDurationMs: sceneStartMs
  };
}

function buildTimelineRows(
  composition: TemporalCompositionDocument,
  preview: SceneDurationPreview | null
) {
  const local = buildLocalRows(composition.scenes, preview);

  const globalRows: TimelineRow[] = composition.tracks
    .filter((track) => track.type === 'OVERLAY')
    .reverse()
    .map((track) => ({
      key: track.id,
      trackId: track.id,
      enabled: track.enabled,
      blocks: track.items.map((layer) => ({
        ownerId: track.id,
        scope: 'track',
        ownerLabel: track.name,
        layer,
        startMs: layer.startMs
      }))
    }));

  return {
    rows: [...globalRows, ...local.rows],
    totalDurationMs: local.totalDurationMs
  };
}

const DRAG_THRESHOLD_PX = 3;

interface TimelineDragSession {
  composition: TemporalCompositionDocument;
  ownerId: string;
  scope: TimelineLayerScope;
  elementId: string;
  pointerId: number;
  originX: number;
  originScrollLeft: number;
  pixelsPerSecond: number;
  viewport: HTMLElement;
  bounds: LayerTimingBounds;
  previewStartMs: number;
  started: boolean;
}

export function EditorTimelineLayers({
  composition,
  canEdit,
  onChangeLayerTiming,
  pixelsPerSecond,
  activeSceneId,
  selectedElementId,
  sceneDurationPreview,
  selectionDisabled,
  onSelectLayer
}: EditorTimelineLayersProps) {
  const [drag, setDrag] = useState<TimelineDragSession | null>(null);

  const activeDrag =
    drag &&
    canEdit &&
    !selectionDisabled &&
    drag.composition === composition &&
    drag.pixelsPerSecond === pixelsPerSecond &&
    (drag.scope === 'track' || drag.ownerId === activeSceneId) &&
    drag.elementId === selectedElementId
      ? drag
      : null;

  if (drag && !activeDrag) {
    setDrag(null);
  }

  const { rows, totalDurationMs } = buildTimelineRows(
    composition,
    sceneDurationPreview
  );

  if (rows.length === 0) {
    return null;
  }

  function getMoveBounds(block: TimelineLayerBlock): LayerTimingBounds | null {
    const elementId = block.layer.element.id;

    return block.scope === 'track'
      ? getGlobalLayerMoveBounds(composition, block.ownerId, elementId)
      : getSceneLayerTimingBounds(
          composition,
          block.ownerId,
          elementId,
          'move'
        );
  }

  function startDrag(
    event: ReactPointerEvent<HTMLButtonElement>,
    block: TimelineLayerBlock
  ) {
    if (
      !canEdit ||
      selectionDisabled ||
      activeDrag ||
      event.button !== 0 ||
      !event.isPrimary
    ) {
      return;
    }

    const bounds = getMoveBounds(block);

    const viewport = event.currentTarget.closest<HTMLElement>(
      '[data-timeline-viewport]'
    );

    if (!bounds || !viewport || bounds.minMs === bounds.maxMs) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    onSelectLayer(block.ownerId, block.layer.element.id);

    setDrag({
      composition,
      ownerId: block.ownerId,
      scope: block.scope,
      elementId: block.layer.element.id,
      pointerId: event.pointerId,
      originX: event.clientX,
      originScrollLeft: viewport.scrollLeft,
      pixelsPerSecond,
      viewport,
      bounds,
      previewStartMs: bounds.currentMs,
      started: false
    });

    event.currentTarget.focus({
      preventScroll: true
    });

    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function calculateDrag(
    event: ReactPointerEvent<HTMLButtonElement>
  ): TimelineDragSession | null {
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) {
      return null;
    }

    const deltaX =
      event.clientX -
      activeDrag.originX +
      activeDrag.viewport.scrollLeft -
      activeDrag.originScrollLeft;

    const started = activeDrag.started || Math.abs(deltaX) >= DRAG_THRESHOLD_PX;

    const previewStartMs = started
      ? clampLayerTimingValue(
          activeDrag.bounds.currentMs +
            (deltaX / activeDrag.pixelsPerSecond) * 1000,
          activeDrag.bounds
        )
      : activeDrag.bounds.currentMs;

    return {
      ...activeDrag,
      started,
      previewStartMs
    };
  }

  function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const next = calculateDrag(event);

    if (next) {
      event.preventDefault();
      setDrag(next);
    }
  }

  function finishDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const next = calculateDrag(event);

    if (!next) {
      return;
    }

    setDrag(null);

    if (!next.started || next.previewStartMs === next.bounds.currentMs) {
      return;
    }

    onChangeLayerTiming(next.ownerId, next.elementId, {
      kind: 'move',
      valueMs: next.previewStartMs
    });
  }

  function cancelDrag(pointerId?: number) {
    setDrag((current) =>
      current && (pointerId === undefined || current.pointerId === pointerId)
        ? null
        : current
    );
  }

  function toPixels(milliseconds: number) {
    return (milliseconds / 1000) * pixelsPerSecond;
  }

  return (
    <div
      role="group"
      aria-label="Elementos de la línea de tiempo"
      className="space-y-0.5 px-0.5 pb-1"
      style={{ minWidth: toPixels(totalDurationMs) + 48 }}
    >
      {rows.map((row, rowIndex) => (
        <div
          key={row.key}
          data-timeline-row={rowIndex}
          data-timeline-track-id={row.trackId}
          data-timeline-track-type={row.trackId ? 'OVERLAY' : undefined}
          className={`relative h-7 shrink-0 rounded-sm bg-muted/60 ${
            row.enabled ? '' : 'opacity-50'
          }`}
        >
          {row.blocks.map((block) => {
            const { ownerId, scope, ownerLabel, layer, startMs } = block;

            const { element, durationMs } = layer;

            const selected =
              element.id === selectedElementId &&
              (scope === 'track' || ownerId === activeSceneId);

            const Icon = layerIcons[element.type];

            const dragging =
              activeDrag?.ownerId === ownerId &&
              activeDrag.scope === scope &&
              activeDrag.elementId === element.id;

            const displayStartMs =
              dragging && activeDrag
                ? startMs + activeDrag.previewStartMs - layer.startMs
                : startMs;

            const endMs = displayStartMs + durationMs;

            const bounds =
              canEdit && !selectionDisabled && row.enabled
                ? getMoveBounds(block)
                : null;

            const movable = bounds !== null && bounds.minMs < bounds.maxMs;

            const description =
              `${element.name} · ${layerLabels[element.type]} · ` +
              `${formatSceneDurationSeconds(displayStartMs)}–` +
              `${formatSceneDurationSeconds(endMs)} s`;

            return (
              <button
                key={`${ownerId}:${element.id}`}
                type="button"
                data-timeline-element-id={element.id}
                data-timeline-element-type={element.type}
                data-timeline-scene-id={scope === 'scene' ? ownerId : undefined}
                data-timeline-track-id={scope === 'track' ? ownerId : undefined}
                data-start-ms={displayStartMs}
                data-timeline-dragging={
                  dragging && activeDrag?.started ? 'true' : undefined
                }
                data-duration-ms={durationMs}
                aria-label={
                  `Seleccionar en línea de tiempo: ${element.name}, ` +
                  ownerLabel
                }
                aria-pressed={selected}
                title={
                  description +
                  (element.locked ? ' · Bloqueado' : '') +
                  (!element.visible ? ' · Oculto' : '') +
                  (!row.enabled ? ' · Pista desactivada' : '')
                }
                disabled={selectionDisabled || !row.enabled}
                onClick={() => onSelectLayer(ownerId, element.id)}
                onPointerDown={(event) => startDrag(event, block)}
                onPointerMove={moveDrag}
                onPointerUp={finishDrag}
                onPointerCancel={(event) => cancelDrag(event.pointerId)}
                onLostPointerCapture={(event) => cancelDrag(event.pointerId)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape' && dragging) {
                    event.preventDefault();
                    event.stopPropagation();

                    const pointerId = activeDrag?.pointerId;

                    cancelDrag();

                    if (
                      pointerId !== undefined &&
                      event.currentTarget.hasPointerCapture?.(pointerId)
                    ) {
                      event.currentTarget.releasePointerCapture(pointerId);
                    }

                    return;
                  }

                  if (
                    event.key === 'ArrowLeft' ||
                    event.key === 'ArrowRight' ||
                    event.key === 'ArrowUp' ||
                    event.key === 'ArrowDown'
                  ) {
                    event.stopPropagation();
                  }
                }}
                className={`absolute inset-y-0 flex min-w-0 touch-none select-none items-center gap-1 overflow-hidden rounded-sm px-1 text-left text-[0.625rem] leading-none ring-inset transition-colors hover:brightness-95 dark:hover:brightness-125 outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  layerColors[element.type]
                } ${
                  selected ? 'ring-2 ring-primary' : 'ring-1 ring-border'
                } ${element.visible ? '' : 'opacity-50'} ${
                  dragging && activeDrag?.started
                    ? 'z-10 cursor-grabbing'
                    : movable
                      ? 'cursor-grab'
                      : 'cursor-pointer'
                }`}
                style={{
                  left: toPixels(displayStartMs),
                  width: toPixels(durationMs),
                  paddingInline: toPixels(durationMs) < 12 ? 0 : undefined
                }}
              >
                <Icon aria-hidden="true" className="size-3 shrink-0" />

                <span className="min-w-0 flex-1 truncate">{element.name}</span>

                {!element.visible && (
                  <EyeOff aria-hidden="true" className="size-3 shrink-0" />
                )}

                {element.locked && (
                  <Lock aria-hidden="true" className="size-3 shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
