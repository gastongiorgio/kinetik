import {
  EditorTimelineTrackRow,
  type TimelineTrackActions
} from './editor-timeline-track-row';

import { useState, type PointerEvent as ReactPointerEvent } from 'react';

import type {
  CompositionAudioClip,
  CompositionAudioPurpose,
  CompositionAudioTrack,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { AudioLines, Mic, Music } from 'lucide-react';

import {
  getAudioClipMoveBounds,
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

interface EditorTimelineAudioProps {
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
  previewStartMs: number;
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
  MUSIC: 'bg-amber-100 text-amber-950 dark:bg-amber-900 dark:text-amber-100',
  SOUND_EFFECT: 'bg-rose-100 text-rose-950 dark:bg-rose-900 dark:text-rose-100'
};

export function EditorTimelineAudio({
  trackActions = null,
  composition,
  durationMs,
  pixelsPerSecond,
  canEdit,
  selectionDisabled,
  selectedClipId,
  onSelectClip,
  onRelocateClip
}: EditorTimelineAudioProps) {
  const [drag, setDrag] = useState<AudioDragSession | null>(null);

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

  const tracks = composition.tracks.filter(
    (track) => track.type === 'AUDIO' && track.items.length > 0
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
    clip: CompositionAudioClip
  ) {
    if (
      selectionDisabled ||
      !track.enabled ||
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
      '[data-timeline-audio-row]'
    );

    if (!viewport || !sourceRow) {
      return;
    }

    const bounds = getAudioClipMoveBounds(composition, track.id, clip.id) ?? {
      minMs: clip.startMs,
      maxMs: clip.startMs,
      currentMs: clip.startMs
    };

    const rowRect = sourceRow.getBoundingClientRect();

    event.preventDefault();
    event.stopPropagation();

    onSelectClip(clip.id);

    setDrag({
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
      previewStartMs: clip.startMs,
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
      Math.abs(deltaY) >= VERTICAL_DRAG_THRESHOLD_PX;

    if (!started) {
      return activeDrag;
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

    const previewStartMs = clampLayerTimingValue(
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
          previewStartMs
        ).ok);

    return {
      ...activeDrag,
      started,
      valid,
      destination: target.destination,
      previewStartMs,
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
      (!next.destination && next.previewStartMs === next.bounds.currentMs)
    ) {
      return;
    }

    onRelocateClip(
      next.ownerId,
      next.clipId,
      next.destination ?? {
        kind: 'existing',
        trackId: next.ownerId
      },
      next.previewStartMs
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

        return (
          <EditorTimelineTrackRow
            key={track.id}
            track={track}
            actions={canEdit && !selectionDisabled ? trackActions : null}
            menuLeft={toPixels(durationMs) + 12}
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

              const startMs = dragging
                ? activeDrag.previewStartMs
                : clip.startMs;

              const endMs = startMs + clip.durationMs;

              return (
                <button
                  key={clip.id}
                  type="button"
                  data-timeline-audio-clip-id={clip.id}
                  data-timeline-track-id={track.id}
                  data-start-ms={startMs}
                  data-duration-ms={clip.durationMs}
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
                  onLostPointerCapture={(event) => cancelDrag(event.pointerId)}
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
                          event.currentTarget.releasePointerCapture(pointerId);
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
                  className={`absolute inset-y-0 flex min-w-0 touch-none select-none items-center gap-1 overflow-hidden rounded-sm px-1 text-left text-[0.625rem] leading-none ring-inset outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    audioColors[track.purpose]
                  } ${
                    selected ? 'ring-2 ring-primary' : 'ring-1 ring-border'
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
                    width: toPixels(clip.durationMs),
                    transform:
                      dragging && activeDrag.started
                        ? `translateY(${activeDrag.previewOffsetY}px)`
                        : undefined,
                    paddingInline:
                      toPixels(clip.durationMs) < 12 ? 0 : undefined
                  }}
                >
                  <Icon aria-hidden="true" className="size-3 shrink-0" />

                  <span className="min-w-0 flex-1 truncate">{name}</span>
                </button>
              );
            })}
          </EditorTimelineTrackRow>
        );
      })}
    </div>
  );
}
