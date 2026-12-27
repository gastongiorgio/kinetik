import type { NarrationMismatch } from '../editor-track-management';
import { contextualMenuAudioClasses } from '@/components/ui/contextual-menu-trigger';

import { Popover } from 'radix-ui';

import { EditorTimelineTimingForm } from './editor-timeline-timing-form';

import {
  EditorTimelineTrackRow,
  type TimelineTrackActions
} from './editor-timeline-track-row';

import { EditorTimelineSubtitles } from './editor-timeline-subtitles';
import {
  Fragment,
  useState,
  type PointerEvent as ReactPointerEvent
} from 'react';

import type {
  CompositionAudioClip,
  CompositionAudioPurpose,
  CompositionAudioTrack,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { AudioLines, Ellipsis, Mic, Music } from 'lucide-react';

import {
  getAudioClipMoveBounds,
  getAudioClipTrimBounds,
  type AudioClipTrimEdge,
  relocateAudioClip,
  type AudioClipDestination
} from '../editor-audio-tracks';

import {
  clampLayerTimingValue,
  type LayerTimingBounds
} from '../editor-layer-timing';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

import {
  resolveTimelineTrackTarget,
  VERTICAL_DRAG_THRESHOLD_PX
} from './editor-timeline-drop-target';

export type AudioClipChange =
  | {
      kind: AudioClipTrimEdge;
      valueMs: number;
    }
  | {
      kind: 'settings';
      startMs: number;
      durationMs: number;
      gain: number;
    };

export type AudioClipEditHandler = (
  trackId: string,
  clipId: string,
  change: AudioClipChange
) => string | null;

interface EditorTimelineAudioProps {
  issues?: NarrationMismatch[];
  onEditClip: AudioClipEditHandler;
  trackActions?: TimelineTrackActions | null;
  composition: TemporalCompositionDocument;
  durationMs: number;
  pixelsPerSecond: number;
  canEdit: boolean;
  selectionDisabled: boolean;
  selectedClipId: string | null;
  onSelectClip: (id: string | null) => void;
  onRelocateClip: (
    trackId: string,
    clipId: string,
    destination: AudioClipDestination,
    startMs: number
  ) => void;
}

interface AudioDragSession {
  fromSubtitle: boolean;
  operation: 'move' | AudioClipTrimEdge;
  composition: TemporalCompositionDocument;
  ownerId: string;
  clipId: string;
  pointerId: number;
  originX: number;
  originY: number;
  originScrollLeft: number;
  originScrollTop: number;
  viewport: HTMLElement;
  sourceRow: HTMLElement;
  rowCenterOffset: number;
  newTrackId: string;
  pixelsPerSecond: number;
  bounds: LayerTimingBounds;
  fullBounds: LayerTimingBounds;
  sourceItemCount: number;
  destination: AudioClipDestination | null;
  previewValueMs: number;
  previewOffsetY: number;
  started: boolean;
  valid: boolean;
}

const DRAG_THRESHOLD_PX = 3;

const audioIcons = {
  NARRATION: Mic,
  MUSIC: Music,
  SOUND_EFFECT: AudioLines
} satisfies Record<CompositionAudioPurpose, typeof Music>;

const audioColors: Record<CompositionAudioPurpose, string> = {
  NARRATION:
    'bg-violet-100 text-violet-950 dark:bg-violet-900 dark:text-violet-100',
  MUSIC: 'bg-green-100 text-green-950 dark:bg-[#166534] dark:text-[#DCFCE7]',
  SOUND_EFFECT: 'bg-rose-100 text-rose-950 dark:bg-rose-900 dark:text-rose-100'
};

export function EditorTimelineAudio({
  onEditClip,
  trackActions = null,
  composition,
  durationMs,
  pixelsPerSecond,
  canEdit,
  selectionDisabled,
  selectedClipId,
  onSelectClip,
  issues = [],
  onRelocateClip
}: EditorTimelineAudioProps) {
  const [drag, setDrag] = useState<AudioDragSession | null>(null);

  const [settingsClipId, setSettingsClipId] = useState<string | null>(null);

  if (
    settingsClipId !== null &&
    (settingsClipId !== selectedClipId || !canEdit || selectionDisabled)
  ) {
    setSettingsClipId(null);
  }

  const activeDrag =
    drag &&
    canEdit &&
    !selectionDisabled &&
    drag.composition === composition &&
    drag.pixelsPerSecond === pixelsPerSecond &&
    drag.clipId === selectedClipId
      ? drag
      : null;

  if (drag && !activeDrag) {
    setDrag(null);
  }

  const tracks = composition.tracks
    .filter((track) => track.type === 'AUDIO' && track.items.length > 0)
    .sort(
      (a, b) =>
        Number(a.type === 'AUDIO' && a.purpose === 'MUSIC') -
        Number(b.type === 'AUDIO' && b.purpose === 'MUSIC')
    );

  if (tracks.length === 0) {
    return null;
  }

  function toPixels(milliseconds: number) {
    return (milliseconds / 1000) * pixelsPerSecond;
  }

  function startDrag(
    event: ReactPointerEvent<HTMLButtonElement>,
    track: CompositionAudioTrack,
    clip: CompositionAudioClip,
    fromSubtitle = false
  ) {
    if (
      selectionDisabled ||
      !track.enabled ||
      issues.some((i) => i.clipId === clip.id) ||
      activeDrag ||
      event.button !== 0 ||
      !event.isPrimary
    ) {
      return;
    }

    if (!canEdit) {
      return;
    }

    const viewport = event.currentTarget.closest<HTMLElement>(
      '[data-timeline-viewport]'
    );

    const sourceRow = event.currentTarget.closest<HTMLElement>(
      fromSubtitle
        ? '[data-timeline-subtitle-row]'
        : '[data-timeline-audio-row]'
    );

    if (!viewport || !sourceRow) {
      return;
    }

    const edge =
      event.target instanceof Element
        ? event.target
            .closest('[data-timeline-trim-edge]')
            ?.getAttribute('data-timeline-trim-edge')
        : null;

    const operation: 'move' | AudioClipTrimEdge =
      edge === 'trim-start' || edge === 'trim-end' ? edge : 'move';

    const availableBounds =
      operation === 'move'
        ? getAudioClipMoveBounds(composition, track.id, clip.id)
        : getAudioClipTrimBounds(composition, track.id, clip.id, operation);

    if (
      operation !== 'move' &&
      (!availableBounds || availableBounds.minMs >= availableBounds.maxMs)
    ) {
      return;
    }

    const bounds = availableBounds ?? {
      minMs: clip.startMs,
      maxMs: clip.startMs,
      currentMs: clip.startMs
    };

    const rowRect = sourceRow.getBoundingClientRect();

    event.preventDefault();
    event.stopPropagation();

    setSettingsClipId(null);
    onSelectClip(clip.id);

    setDrag({
      fromSubtitle,
      operation,
      composition,
      ownerId: track.id,
      clipId: clip.id,
      pointerId: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      originScrollLeft: viewport.scrollLeft,
      originScrollTop: viewport.scrollTop,
      viewport,
      sourceRow,
      rowCenterOffset: rowRect.top + rowRect.height / 2 - event.clientY,
      newTrackId: crypto.randomUUID(),
      pixelsPerSecond,
      bounds,
      fullBounds: {
        minMs: 0,
        maxMs: durationMs - clip.durationMs,
        currentMs: clip.startMs
      },
      sourceItemCount: track.items.length,
      destination: null,
      previewValueMs: bounds.currentMs,
      previewOffsetY: 0,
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
  ): AudioDragSession | null {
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
        Math.abs(deltaY) >= VERTICAL_DRAG_THRESHOLD_PX);

    if (!started) {
      return activeDrag;
    }

    if (activeDrag.fromSubtitle || activeDrag.operation !== 'move') {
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

    const target = resolveTimelineTrackTarget(
      activeDrag,
      event.clientY,
      'AUDIO',
      activeDrag.sourceItemCount
    );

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
        relocateAudioClip(
          composition,
          activeDrag.ownerId,
          activeDrag.clipId,
          target.destination,
          previewValueMs
        ).ok);

    return {
      ...activeDrag,
      started,
      valid,
      destination: target.destination,
      previewValueMs,
      previewOffsetY: target.offsetY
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

    if (
      !next.started ||
      !next.valid ||
      (!next.destination && next.previewValueMs === next.bounds.currentMs)
    ) {
      return;
    }

    if (next.operation !== 'move') {
      onEditClip(next.ownerId, next.clipId, {
        kind: next.operation,
        valueMs: next.previewValueMs
      });

      return;
    }

    onRelocateClip(
      next.ownerId,
      next.clipId,
      next.destination ?? {
        kind: 'existing',
        trackId: next.ownerId
      },
      next.previewValueMs
    );
  }

  function cancelDrag(pointerId?: number) {
    setDrag((current) =>
      current && (pointerId === undefined || current.pointerId === pointerId)
        ? null
        : current
    );
  }

  return (
    <div
      role="group"
      aria-label="Pistas de audio"
      className="space-y-0.5 px-0.5 pb-1"
      style={{
        minWidth: toPixels(durationMs) + 48
      }}
    >
      {tracks.map((track) => {
        if (track.type !== 'AUDIO') {
          return null;
        }

        const Icon = audioIcons[track.purpose];

        const audioRow = (
          <EditorTimelineTrackRow
            track={track}
            actions={canEdit && !selectionDisabled ? trackActions : null}
            selectedClipId={selectedClipId}
            data-timeline-audio-row=""
            data-timeline-track-id={track.id}
            data-timeline-track-type="AUDIO"
            data-timeline-audio-purpose={track.purpose}
            data-timeline-drop={
              activeDrag?.started &&
              activeDrag.destination?.kind === 'existing' &&
              activeDrag.destination.trackId === track.id
                ? activeDrag.valid
                  ? 'valid'
                  : 'invalid'
                : undefined
            }
            className={`relative h-7 shrink-0 rounded-sm bg-muted/60 data-[timeline-drop=valid]:ring-1 data-[timeline-drop=valid]:ring-primary data-[timeline-drop=invalid]:ring-1 data-[timeline-drop=invalid]:ring-destructive ${
              track.enabled ? '' : 'opacity-50'
            }`}
          >
            {activeDrag?.started &&
              activeDrag.destination?.kind === 'new' &&
              activeDrag.destination.referenceTrackId === track.id && (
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

            {track.items.map((clip) => {
              const resource = composition.resources.find(
                (candidate) =>
                  candidate.id.toLowerCase() === clip.resourceId.toLowerCase()
              );

              const name = resource?.name ?? 'Audio';

              const selected = selectedClipId === clip.id;

              const dragging =
                activeDrag?.clipId === clip.id &&
                activeDrag.ownerId === track.id;

              const previewDeltaMs =
                dragging && activeDrag
                  ? activeDrag.previewValueMs - activeDrag.bounds.currentMs
                  : 0;

              const startMs =
                dragging && activeDrag.operation !== 'trim-end'
                  ? clip.startMs + previewDeltaMs
                  : clip.startMs;

              const displayDurationMs =
                dragging && activeDrag.operation === 'trim-start'
                  ? clip.durationMs - previewDeltaMs
                  : dragging && activeDrag.operation === 'trim-end'
                    ? clip.durationMs + previewDeltaMs
                    : clip.durationMs;

              const sourceStartMs =
                dragging && activeDrag.operation === 'trim-start'
                  ? clip.sourceStartMs + previewDeltaMs
                  : clip.sourceStartMs;

              const endMs = startMs + displayDurationMs;

              const mismatch = issues.some((i) => i.clipId === clip.id);
              const editable =
                !mismatch && canEdit && !selectionDisabled && track.enabled;

              const trimEdges: AudioClipTrimEdge[] = [];

              if (editable) {
                for (const edge of ['trim-start', 'trim-end'] as const) {
                  const bounds = getAudioClipTrimBounds(
                    composition,
                    track.id,
                    clip.id,
                    edge
                  );

                  if (bounds && bounds.minMs < bounds.maxMs) {
                    trimEdges.push(edge);
                  }
                }
              }

              return (
                <Popover.Root
                  key={clip.id}
                  open={
                    settingsClipId === clip.id &&
                    selected &&
                    editable &&
                    !activeDrag
                  }
                  onOpenChange={(open) => {
                    setSettingsClipId(open ? clip.id : null);
                  }}
                >
                  <button
                    type="button"
                    data-timeline-audio-clip-id={clip.id}
                    aria-invalid={mismatch || undefined}
                    data-timeline-track-id={track.id}
                    data-start-ms={startMs}
                    data-duration-ms={displayDurationMs}
                    data-source-start-ms={sourceStartMs}
                    data-audio-gain={clip.gain}
                    data-timeline-dragging={
                      dragging && activeDrag.started ? 'true' : undefined
                    }
                    data-timeline-drop-valid={
                      dragging && activeDrag.started
                        ? String(activeDrag.valid)
                        : undefined
                    }
                    aria-label={`Seleccionar audio en línea de tiempo: ${name}`}
                    aria-pressed={selected}
                    disabled={selectionDisabled || !track.enabled}
                    title={
                      `${name} · ${track.name} · ` +
                      `${formatSceneDurationSeconds(startMs)}–` +
                      `${formatSceneDurationSeconds(endMs)} s` +
                      (track.enabled ? '' : ' · Pista desactivada')
                    }
                    onClick={() => onSelectClip(clip.id)}
                    onPointerDown={(event) => startDrag(event, track, clip)}
                    onPointerMove={moveDrag}
                    onPointerUp={finishDrag}
                    onPointerCancel={(event) => cancelDrag(event.pointerId)}
                    onLostPointerCapture={(event) =>
                      cancelDrag(event.pointerId)
                    }
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();

                        if (dragging) {
                          const pointerId = activeDrag.pointerId;

                          cancelDrag();

                          if (
                            event.currentTarget.hasPointerCapture?.(pointerId)
                          ) {
                            event.currentTarget.releasePointerCapture(
                              pointerId
                            );
                          }
                        } else {
                          onSelectClip(null);
                        }

                        return;
                      }

                      if (event.key.startsWith('Arrow')) {
                        event.stopPropagation();
                      }
                    }}
                    className={`group/clip absolute inset-y-0 flex min-w-0 touch-none select-none items-center gap-1 overflow-hidden rounded-sm px-1 text-left text-[0.625rem] leading-none ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      audioColors[track.purpose]
                    } ${
                      mismatch
                        ? 'ring-2 ring-destructive'
                        : selected
                          ? 'ring-2 ring-primary'
                          : 'ring-1 ring-border'
                    } ${
                      dragging && activeDrag.started
                        ? activeDrag.valid
                          ? 'z-10 cursor-grabbing'
                          : 'z-10 cursor-not-allowed ring-2 ring-destructive'
                        : canEdit && track.enabled
                          ? 'cursor-grab'
                          : 'cursor-pointer'
                    }`}
                    style={{
                      left: toPixels(startMs),
                      width: toPixels(displayDurationMs),
                      cursor:
                        dragging && activeDrag.operation !== 'move'
                          ? 'ew-resize'
                          : undefined,
                      transform:
                        dragging && activeDrag.started
                          ? `translateY(${activeDrag.previewOffsetY}px)`
                          : undefined,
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

                    <span className="min-w-0 flex-1 truncate">{name}</span>
                  </button>

                  {selected && editable && !activeDrag && (
                    <>
                      <Popover.Trigger asChild>
                        <button
                          type="button"
                          aria-label={`Ajustes del audio: ${name}`}
                          title="Editar tiempo y volumen"
                          className={`absolute z-30 flex size-5 items-center justify-center rounded ${contextualMenuAudioClasses[track.purpose]}`}
                          style={{
                            top: toPixels(displayDurationMs) < 44 ? -22 : 4,
                            left:
                              toPixels(startMs) +
                              Math.max(0, toPixels(displayDurationMs) - 34)
                          }}
                        >
                          <Ellipsis aria-hidden="true" className="size-3.5" />
                        </button>
                      </Popover.Trigger>

                      <Popover.Portal>
                        <Popover.Content
                          aria-label="Ajustes del audio"
                          side="top"
                          align="end"
                          sideOffset={6}
                          collisionPadding={8}
                          className="z-50 w-56 max-w-[calc(100vw-24px)] rounded-lg border bg-card text-card-foreground shadow-lg outline-none"
                        >
                          <EditorTimelineTimingForm
                            key={`${clip.id}:${clip.startMs}:${clip.durationMs}:${clip.gain}`}
                            startMs={clip.startMs}
                            durationMs={clip.durationMs}
                            gain={clip.gain}
                            onApply={(startMs, durationMs, gain) => {
                              if (gain === undefined) {
                                return 'El volumen no está disponible.';
                              }

                              const error = onEditClip(track.id, clip.id, {
                                kind: 'settings',
                                startMs,
                                durationMs,
                                gain
                              });

                              if (error === null) {
                                setSettingsClipId(null);
                              }

                              return error;
                            }}
                          />
                        </Popover.Content>
                      </Popover.Portal>
                    </>
                  )}
                </Popover.Root>
              );
            })}
          </EditorTimelineTrackRow>
        );
        return (
          <Fragment key={track.id}>
            {track.purpose === 'NARRATION' && (
              <EditorTimelineSubtitles
                audioTrack={track}
                issues={issues}
                preview={
                  activeDrag?.started &&
                  activeDrag.operation === 'move' &&
                  activeDrag.ownerId === track.id
                    ? {
                        clipId: activeDrag.clipId,
                        deltaMs:
                          activeDrag.previewValueMs -
                          activeDrag.bounds.currentMs
                      }
                    : undefined
                }
                linkedDrag={
                  canEdit && !selectionDisabled && track.enabled
                    ? {
                        start: (event, id) => {
                          const clip = track.items.find(
                            (item) => item.id.toLowerCase() === id.toLowerCase()
                          );
                          if (clip) startDrag(event, track, clip, true);
                        },
                        move: moveDrag,
                        finish: (event) => {
                          const moved = calculateDrag(event)?.started ?? false;
                          finishDrag(event);
                          return moved;
                        },
                        cancel: cancelDrag
                      }
                    : undefined
                }
                composition={composition}
                durationMs={durationMs}
                pixelsPerSecond={pixelsPerSecond}
                trackActions={
                  canEdit && !selectionDisabled ? trackActions : null
                }
              />
            )}
            {audioRow}
          </Fragment>
        );
      })}
    </div>
  );
}
