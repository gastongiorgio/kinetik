import { useState, type PointerEvent as ReactPointerEvent } from 'react';

import type {
  CompositionScene,
  CompositionTemporalElementType,
  CompositionTemporalLayer,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import {
  Ellipsis,
  EyeOff,
  Image,
  Lock,
  Square,
  Type,
  Video
} from 'lucide-react';
import { Popover } from 'radix-ui';

import { EditorTimelineTimingForm } from './editor-timeline-timing-form';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

import {
  clampLayerTimingValue,
  getGlobalLayerMoveBounds,
  getGlobalLayerTrimBounds,
  type GlobalLayerTrimEdge,
  relocateGlobalLayer,
  type GlobalLayerDestination,
  getSceneLayerTimingBounds,
  type LayerTimingBounds,
  type TimelineLayerChange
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
    change: TimelineLayerChange
  ) => string | null;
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
const VERTICAL_DRAG_THRESHOLD_PX = 5;
const TRACK_INSERTION_EDGE_PX = 5;
const TRACK_INSERTION_MARGIN_PX = 18;

interface TimelineDragSession {
  operation: 'move' | GlobalLayerTrimEdge;
  composition: TemporalCompositionDocument;
  ownerId: string;
  scope: TimelineLayerScope;
  elementId: string;
  pointerId: number;
  originX: number;
  originY: number;
  originScrollTop: number;
  sourceRow: HTMLElement;
  rowCenterOffset: number;
  newTrackId: string | null;
  fullBounds: LayerTimingBounds;
  destination: GlobalLayerDestination | null;
  previewOffsetY: number;
  valid: boolean;
  originScrollLeft: number;
  pixelsPerSecond: number;
  viewport: HTMLElement;
  bounds: LayerTimingBounds;
  previewValueMs: number;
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

  const [timingMenuElementId, setTimingMenuElementId] = useState<string | null>(
    null
  );

  if (
    timingMenuElementId !== null &&
    (timingMenuElementId !== selectedElementId || !canEdit || selectionDisabled)
  ) {
    setTimingMenuElementId(null);
  }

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

  function getVerticalTarget(
    session: TimelineDragSession,
    clientY: number
  ): {
    destination: GlobalLayerDestination | null;
    offsetY: number;
    valid: boolean;
  } {
    const unchanged = {
      destination: null,
      offsetY: 0,
      valid: true
    };

    if (session.scope !== 'track' || !session.newTrackId) {
      return unchanged;
    }

    const deltaY =
      clientY -
      session.originY +
      session.viewport.scrollTop -
      session.originScrollTop;

    if (Math.abs(deltaY) < VERTICAL_DRAG_THRESHOLD_PX) {
      return unchanged;
    }

    const group = session.sourceRow.parentElement;

    if (!group) {
      return {
        destination: null,
        offsetY: deltaY,
        valid: false
      };
    }

    const trackRows = Array.from(
      group.querySelectorAll<HTMLElement>(
        '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
      )
    )
      .map((row) => ({
        row,
        rect: row.getBoundingClientRect(),
        trackId: row.dataset.timelineTrackId
      }))
      .filter((candidate) => candidate.trackId && candidate.rect.height > 0);

    const sourceRect = session.sourceRow.getBoundingClientRect();

    const targetY = clientY + session.rowCenterOffset;

    const first = trackRows[0];

    const last = trackRows[trackRows.length - 1];

    if (
      !first ||
      !last ||
      targetY < first.rect.top - TRACK_INSERTION_MARGIN_PX ||
      targetY > last.rect.bottom + TRACK_INSERTION_MARGIN_PX
    ) {
      return {
        destination: null,
        offsetY: deltaY,
        valid: false
      };
    }

    const candidate =
      trackRows.find((entry) => targetY <= entry.rect.bottom) ?? last;

    if (!candidate.trackId) {
      return unchanged;
    }

    const above = targetY <= candidate.rect.top + TRACK_INSERTION_EDGE_PX;

    const below = targetY >= candidate.rect.bottom - TRACK_INSERTION_EDGE_PX;

    if (above || below) {
      const placement = above ? 'above' : 'below';

      const sourceTrack = session.composition.tracks.find(
        (track) => track.id === session.ownerId
      );

      // Creating a track immediately beside its own
      // single element would not change visual ordering.
      if (
        candidate.trackId === session.ownerId &&
        sourceTrack?.items.length === 1
      ) {
        return unchanged;
      }

      const targetTop = above
        ? candidate.rect.top - sourceRect.height / 2
        : candidate.rect.bottom - sourceRect.height / 2;

      return {
        destination: {
          kind: 'new',
          trackId: session.newTrackId,
          referenceTrackId: candidate.trackId,
          placement
        },
        offsetY: targetTop - sourceRect.top,
        valid: true
      };
    }

    if (candidate.trackId === session.ownerId) {
      return unchanged;
    }

    return {
      destination: {
        kind: 'existing',
        trackId: candidate.trackId
      },
      offsetY: candidate.rect.top - sourceRect.top,
      valid: true
    };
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
      !event.isPrimary ||
      block.layer.element.locked
    ) {
      return;
    }

    const trimEdge =
      event.target instanceof Element
        ? event.target
            .closest('[data-timeline-trim-edge]')
            ?.getAttribute('data-timeline-trim-edge')
        : null;

    const operation: 'move' | GlobalLayerTrimEdge =
      trimEdge === 'trim-start' || trimEdge === 'trim-end' ? trimEdge : 'move';

    const viewport = event.currentTarget.closest<HTMLElement>(
      '[data-timeline-viewport]'
    );

    const sourceRow = event.currentTarget.closest<HTMLElement>(
      '[data-timeline-row]'
    );

    if (!viewport || !sourceRow) {
      return;
    }

    const horizontalBounds =
      operation === 'move'
        ? getMoveBounds(block)
        : block.scope === 'track'
          ? getGlobalLayerTrimBounds(
              composition,
              block.ownerId,
              block.layer.element.id,
              operation
            )
          : null;

    if (
      (operation !== 'move' || block.scope === 'scene') &&
      (!horizontalBounds || horizontalBounds.minMs === horizontalBounds.maxMs)
    ) {
      return;
    }

    if (
      block.scope === 'track' &&
      !composition.tracks.some(
        (track) =>
          track.type === 'OVERLAY' &&
          track.id === block.ownerId &&
          track.enabled
      )
    ) {
      return;
    }

    const bounds = horizontalBounds ?? {
      minMs: block.layer.startMs,
      maxMs: block.layer.startMs,
      currentMs: block.layer.startMs
    };

    const fullBounds =
      block.scope === 'track' && operation === 'move'
        ? {
            minMs: 0,
            maxMs: totalDurationMs - block.layer.durationMs,
            currentMs: block.layer.startMs
          }
        : bounds;

    const rowRect = sourceRow.getBoundingClientRect();

    event.preventDefault();
    event.stopPropagation();

    onSelectLayer(block.ownerId, block.layer.element.id);

    setDrag({
      operation,
      composition,
      ownerId: block.ownerId,
      scope: block.scope,
      elementId: block.layer.element.id,
      pointerId: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      originScrollLeft: viewport.scrollLeft,
      originScrollTop: viewport.scrollTop,
      sourceRow,
      rowCenterOffset: rowRect.top + rowRect.height / 2 - event.clientY,
      newTrackId:
        block.scope === 'track' && operation === 'move'
          ? crypto.randomUUID()
          : null,
      pixelsPerSecond,
      viewport,
      bounds,
      fullBounds,
      destination: null,
      previewOffsetY: 0,
      previewValueMs: bounds.currentMs,
      started: false,
      valid: true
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

    const deltaY =
      event.clientY -
      activeDrag.originY +
      activeDrag.viewport.scrollTop -
      activeDrag.originScrollTop;

    const started =
      activeDrag.started ||
      Math.abs(deltaX) >= DRAG_THRESHOLD_PX ||
      (activeDrag.operation === 'move' &&
        activeDrag.scope === 'track' &&
        Math.abs(deltaY) >= VERTICAL_DRAG_THRESHOLD_PX);

    if (!started) {
      return activeDrag;
    }

    if (activeDrag.operation !== 'move') {
      return {
        ...activeDrag,
        started,
        previewValueMs: clampLayerTimingValue(
          activeDrag.bounds.currentMs +
            (deltaX / activeDrag.pixelsPerSecond) * 1000,
          activeDrag.bounds
        )
      };
    }

    const target = getVerticalTarget(activeDrag, event.clientY);

    const bounds =
      target.destination || !target.valid
        ? activeDrag.fullBounds
        : activeDrag.bounds;

    const previewValueMs = clampLayerTimingValue(
      bounds.currentMs + (deltaX / activeDrag.pixelsPerSecond) * 1000,
      bounds
    );

    const valid =
      target.valid &&
      (!target.destination ||
        relocateGlobalLayer(
          composition,
          activeDrag.ownerId,
          activeDrag.elementId,
          target.destination,
          previewValueMs
        ).ok);

    return {
      ...activeDrag,
      started,
      destination: target.destination,
      previewOffsetY: target.offsetY,
      previewValueMs,
      valid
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

    if (!next.started || !next.valid) {
      return;
    }

    if (next.destination) {
      onChangeLayerTiming(next.ownerId, next.elementId, {
        kind: 'relocate',
        destination: next.destination,
        startMs: next.previewValueMs
      });

      return;
    }

    if (next.previewValueMs === next.bounds.currentMs) {
      return;
    }

    onChangeLayerTiming(next.ownerId, next.elementId, {
      kind: next.operation,
      valueMs: next.previewValueMs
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
          data-timeline-drop={
            activeDrag?.started &&
            activeDrag.destination?.kind === 'existing' &&
            activeDrag.destination.trackId === row.trackId
              ? activeDrag.valid
                ? 'valid'
                : 'invalid'
              : undefined
          }
          data-timeline-track-id={row.trackId}
          data-timeline-track-type={row.trackId ? 'OVERLAY' : undefined}
          className={`relative h-7 shrink-0 rounded-sm bg-muted/60 data-[timeline-drop=valid]:ring-1 data-[timeline-drop=valid]:ring-primary data-[timeline-drop=invalid]:ring-1 data-[timeline-drop=invalid]:ring-destructive ${
            row.enabled ? '' : 'opacity-50'
          }`}
        >
          {activeDrag?.started &&
            activeDrag.destination?.kind === 'new' &&
            activeDrag.destination.referenceTrackId === row.trackId && (
              <div
                aria-hidden="true"
                data-timeline-insertion-marker={
                  activeDrag.destination.placement
                }
                className={`pointer-events-none absolute inset-x-0 z-20 h-0.5 rounded-full ${
                  activeDrag.valid ? 'bg-primary' : 'bg-destructive'
                } ${
                  activeDrag.destination.placement === 'above'
                    ? '-top-px'
                    : '-bottom-px'
                }`}
              />
            )}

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

            const previewDeltaMs =
              dragging && activeDrag
                ? activeDrag.previewValueMs - activeDrag.bounds.currentMs
                : 0;

            const displayStartMs =
              dragging && activeDrag?.operation !== 'trim-end'
                ? startMs + previewDeltaMs
                : startMs;

            const displayDurationMs =
              dragging && activeDrag?.operation === 'trim-start'
                ? durationMs - previewDeltaMs
                : dragging && activeDrag?.operation === 'trim-end'
                  ? durationMs + previewDeltaMs
                  : durationMs;

            const endMs = displayStartMs + displayDurationMs;

            const bounds =
              canEdit && !selectionDisabled && row.enabled
                ? getMoveBounds(block)
                : null;

            const movable =
              scope === 'track'
                ? canEdit &&
                  !selectionDisabled &&
                  row.enabled &&
                  !element.locked
                : bounds !== null && bounds.minMs < bounds.maxMs;

            const trimEdges: GlobalLayerTrimEdge[] = [];

            if (
              scope === 'track' &&
              canEdit &&
              !selectionDisabled &&
              row.enabled &&
              !element.locked
            ) {
              for (const edge of ['trim-start', 'trim-end'] as const) {
                const edgeBounds = getGlobalLayerTrimBounds(
                  composition,
                  ownerId,
                  element.id,
                  edge
                );

                if (edgeBounds && edgeBounds.minMs < edgeBounds.maxMs) {
                  trimEdges.push(edge);
                }
              }
            }

            const canOpenTimingMenu =
              scope === 'track' &&
              canEdit &&
              !selectionDisabled &&
              row.enabled &&
              !element.locked;

            const description =
              `${element.name} · ${layerLabels[element.type]} · ` +
              `${formatSceneDurationSeconds(displayStartMs)}–` +
              `${formatSceneDurationSeconds(endMs)} s`;

            return (
              <Popover.Root
                key={`${ownerId}:${element.id}`}
                open={
                  timingMenuElementId === element.id &&
                  selected &&
                  canOpenTimingMenu &&
                  !activeDrag
                }
                onOpenChange={(open) => {
                  setTimingMenuElementId((current) =>
                    open ? element.id : current === element.id ? null : current
                  );
                }}
              >
                <Popover.Anchor asChild>
                  <button
                    type="button"
                    data-timeline-element-id={element.id}
                    data-timeline-element-type={element.type}
                    data-timeline-scene-id={
                      scope === 'scene' ? ownerId : undefined
                    }
                    data-timeline-track-id={
                      scope === 'track' ? ownerId : undefined
                    }
                    data-start-ms={displayStartMs}
                    data-timeline-drop-valid={
                      dragging && activeDrag?.started
                        ? String(activeDrag.valid)
                        : undefined
                    }
                    data-timeline-dragging={
                      dragging && activeDrag?.started ? 'true' : undefined
                    }
                    data-duration-ms={displayDurationMs}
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
                    onLostPointerCapture={(event) =>
                      cancelDrag(event.pointerId)
                    }
                    onContextMenu={(event) => {
                      if (!canOpenTimingMenu || activeDrag) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();

                      onSelectLayer(ownerId, element.id);
                      setTimingMenuElementId(element.id);
                    }}
                    onKeyDown={(event) => {
                      if (
                        canOpenTimingMenu &&
                        !activeDrag &&
                        (event.key === 'ContextMenu' ||
                          (event.shiftKey && event.key === 'F10'))
                      ) {
                        event.preventDefault();
                        event.stopPropagation();

                        onSelectLayer(ownerId, element.id);
                        setTimingMenuElementId(element.id);
                        return;
                      }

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
                    className={`group/clip absolute inset-y-0 flex min-w-0 touch-none select-none items-center gap-1 overflow-hidden rounded-sm px-1 text-left text-[0.625rem] leading-none ring-inset transition-colors hover:brightness-95 dark:hover:brightness-125 outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      layerColors[element.type]
                    } ${
                      selected ? 'ring-2 ring-primary' : 'ring-1 ring-border'
                    } ${element.visible ? '' : 'opacity-50'} ${
                      dragging && activeDrag?.started
                        ? activeDrag.valid
                          ? 'z-10 cursor-grabbing'
                          : 'z-10 cursor-not-allowed ring-2 ring-destructive'
                        : movable
                          ? 'cursor-grab'
                          : 'cursor-pointer'
                    }`}
                    style={{
                      left: toPixels(displayStartMs),
                      cursor:
                        dragging &&
                        activeDrag?.started &&
                        activeDrag.operation !== 'move'
                          ? 'ew-resize'
                          : undefined,
                      transform:
                        dragging && activeDrag?.started
                          ? `translateY(${activeDrag.previewOffsetY}px)`
                          : undefined,
                      width: toPixels(displayDurationMs),
                      paddingInline:
                        toPixels(displayDurationMs) < 12 ? 0 : undefined
                    }}
                  >
                    {trimEdges.map((edge) => (
                      <span
                        key={edge}
                        aria-hidden="true"
                        data-timeline-trim-edge={edge}
                        title={
                          edge === 'trim-start'
                            ? 'Ajustar inicio'
                            : 'Ajustar final'
                        }
                        className={`absolute inset-y-0 z-20 cursor-ew-resize border-x border-current/30 bg-background/40 transition-opacity ${
                          edge === 'trim-start'
                            ? 'left-0 rounded-l-sm'
                            : 'right-0 rounded-r-sm'
                        } ${
                          selected
                            ? 'opacity-100'
                            : 'opacity-0 group-hover/clip:opacity-100 group-focus-visible/clip:opacity-100'
                        }`}
                        style={{
                          width: Math.min(7, toPixels(displayDurationMs) / 3)
                        }}
                      />
                    ))}

                    <Icon aria-hidden="true" className="size-3 shrink-0" />

                    <span className="min-w-0 flex-1 truncate">
                      {element.name}
                    </span>

                    {!element.visible && (
                      <EyeOff aria-hidden="true" className="size-3 shrink-0" />
                    )}

                    {element.locked && (
                      <Lock aria-hidden="true" className="size-3 shrink-0" />
                    )}
                  </button>
                </Popover.Anchor>

                {selected && canOpenTimingMenu && !activeDrag && (
                  <Popover.Trigger asChild>
                    <button
                      type="button"
                      aria-label={`Tiempo del elemento: ${element.name}`}
                      title="Editar tiempo"
                      className="absolute z-30 flex size-5 items-center justify-center rounded bg-background/90 text-foreground shadow-sm hover:bg-background focus-visible:ring-1 focus-visible:ring-ring"
                      style={{
                        top: toPixels(displayDurationMs) < 44 ? -22 : 4,
                        left:
                          toPixels(displayStartMs) +
                          Math.max(0, toPixels(displayDurationMs) - 28)
                      }}
                    >
                      <Ellipsis aria-hidden="true" className="size-3.5" />
                    </button>
                  </Popover.Trigger>
                )}

                <Popover.Portal>
                  <Popover.Content
                    aria-label="Tiempo del elemento"
                    side="top"
                    align="start"
                    sideOffset={6}
                    collisionPadding={8}
                    className="z-50 w-56 max-w-[calc(100vw-24px)] rounded-lg border bg-card text-card-foreground shadow-lg outline-none"
                  >
                    <EditorTimelineTimingForm
                      key={`${element.id}:${layer.startMs}:${layer.durationMs}`}
                      startMs={layer.startMs}
                      durationMs={layer.durationMs}
                      onApply={(startMs, durationMs) => {
                        const error = onChangeLayerTiming(ownerId, element.id, {
                          kind: 'set-interval',
                          startMs,
                          durationMs
                        });

                        if (error === null) {
                          setTimingMenuElementId(null);
                        }

                        return error;
                      }}
                    />
                  </Popover.Content>
                </Popover.Portal>
              </Popover.Root>
            );
          })}
        </div>
      ))}
    </div>
  );
}
