import type { NarrationMismatch } from '../editor-track-management';
import {
  EditorTimelineTrackRow,
  type TimelineTrackActions
} from './editor-timeline-track-row';

import type {
  CompositionAudioTrack,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { Captions, Pencil, Scissors } from 'lucide-react';
import { useRef, useState, type PointerEvent } from 'react';
import { Popover } from 'radix-ui';
import { Button } from '@/components/ui/button';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

type DragEvent = PointerEvent<HTMLButtonElement>;
interface EditorTimelineSubtitlesProps {
  issues?: NarrationMismatch[];
  preview?: { clipId: string; deltaMs: number } | undefined;
  linkedDrag?:
    | {
        start: (event: DragEvent, id: string) => void;
        move: (event: DragEvent) => void;
        finish: (event: DragEvent) => boolean;
        cancel: (pointerId?: number) => void;
      }
    | undefined;
  audioTrack?: CompositionAudioTrack;
  trackActions?: TimelineTrackActions | null;
  composition: TemporalCompositionDocument;
  durationMs: number;
  pixelsPerSecond: number;
}

export function EditorTimelineSubtitles({
  issues = [],
  audioTrack,
  linkedDrag,
  preview,
  trackActions = null,
  composition,
  durationMs,
  pixelsPerSecond
}: EditorTimelineSubtitlesProps) {
  const suppressClick = useRef(false);
  const [editing, setEditing] = useState<{
    trackId: string;
    blockId: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const owners = new Set(
    (audioTrack ? [audioTrack] : composition.tracks).flatMap((t) =>
      t.type === 'AUDIO' && t.purpose === 'NARRATION'
        ? t.items.map((c) => c.id.toLowerCase())
        : []
    )
  );
  const tracks = composition.tracks
    .filter((t) => t.type === 'SUBTITLE')
    .filter((t) => {
      const linked =
        !!t.narrationLink && owners.has(t.narrationLink.clipId.toLowerCase());
      return t.items.length > 0 && linked === Boolean(audioTrack);
    });
  // Only combine non-overlapping fragments attached to the same narration row.
  const lanes: (typeof tracks)[] = [];
  for (const t of tracks) {
    const lane =
      audioTrack &&
      lanes.find((group) =>
        group.every((other) =>
          other.items.every((a) =>
            t.items.every(
              (b) =>
                a.startMs + a.durationMs <= b.startMs ||
                b.startMs + b.durationMs <= a.startMs
            )
          )
        )
      );
    if (lane) lane.push(t);
    else lanes.push([t]);
  }
  if (tracks.length === 0) {
    return null;
  }

  function toPixels(milliseconds: number) {
    return (milliseconds / 1000) * pixelsPerSecond;
  }

  return (
    <div
      role="group"
      aria-label="Pistas de subtítulos"
      className={audioTrack ? 'space-y-0.5' : 'space-y-0.5 px-0.5 pb-1'}
      style={{
        minWidth: toPixels(durationMs) + 48
      }}
    >
      {lanes.map((lane) => {
        const track = lane[0]!;

        return (
          <EditorTimelineTrackRow
            key={track.id}
            track={track}
            fragments={lane}
            actions={trackActions}
            data-timeline-subtitle-row=""
            data-timeline-track-id={track.id}
            data-timeline-track-type="SUBTITLE"
            className={`relative h-7 shrink-0 rounded-sm bg-muted/60 ${
              lane.some((t) => t.enabled) ? '' : 'opacity-50'
            }`}
          >
            {lane
              .flatMap((track) =>
                track.items.map((block, index) => ({ track, block, index }))
              )
              .map(({ track, block, index }) => {
                const clipId = track.narrationLink?.clipId;
                const mismatch = issues.find((i) => i.trackId === track.id);
                const marked = mismatch?.blockId === block.id;
                const drag =
                  !mismatch && track.enabled && clipId ? linkedDrag : undefined;
                const moving =
                  preview &&
                  preview.clipId.toLowerCase() === clipId?.toLowerCase();
                const startMs = block.startMs + (moving ? preview.deltaMs : 0);
                const endMs = startMs + block.durationMs;

                return (
                  <Popover.Root
                    key={block.id}
                    open={
                      !!trackActions &&
                      editing?.trackId === track.id &&
                      editing.blockId === block.id
                    }
                    onOpenChange={(open) => {
                      setEditing(
                        open ? { trackId: track.id, blockId: block.id } : null
                      );
                      setError(null);
                    }}
                  >
                    <Popover.Trigger asChild>
                      <button
                        type="button"
                        disabled={!trackActions || !!mismatch}
                        aria-invalid={marked || undefined}
                        aria-label={'Editar subtítulo: ' + block.text}
                        data-timeline-subtitle-block-id={block.id}
                        data-timeline-track-id={track.id}
                        data-start-ms={startMs}
                        onPointerDown={(event) => {
                          suppressClick.current = false;
                          if (drag && clipId) drag.start(event, clipId);
                        }}
                        onPointerMove={drag?.move}
                        onPointerUp={(event) => {
                          if (drag && drag.finish(event))
                            suppressClick.current = true;
                        }}
                        onPointerCancel={(event) =>
                          drag?.cancel(event.pointerId)
                        }
                        onLostPointerCapture={(event) =>
                          drag?.cancel(event.pointerId)
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Escape' && drag && moving) {
                            event.preventDefault();
                            event.stopPropagation();
                            suppressClick.current = true;
                            drag.cancel();
                          }
                        }}
                        onClick={(event) => {
                          if (suppressClick.current && event.detail !== 0) {
                            event.preventDefault();
                            event.stopPropagation();
                          }
                          suppressClick.current = false;
                        }}
                        data-duration-ms={block.durationMs}
                        title={
                          `${block.text} · ${track.name} · ` +
                          `${formatSceneDurationSeconds(startMs)}–` +
                          `${formatSceneDurationSeconds(endMs)} s` +
                          (track.enabled ? '' : ' · Pista desactivada')
                        }
                        className="aria-invalid:outline-2 aria-invalid:outline-destructive group/subtitle text-left enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-primary absolute inset-y-0 flex min-w-0 select-none items-center gap-1 overflow-hidden rounded-sm bg-indigo-100 px-1 text-[0.625rem] leading-none text-indigo-950 ring-1 ring-inset ring-border dark:bg-indigo-900 dark:text-indigo-100"
                        style={{
                          left: toPixels(startMs),
                          cursor: drag
                            ? moving
                              ? 'grabbing'
                              : 'grab'
                            : undefined,
                          touchAction: drag ? 'none' : undefined,
                          width: toPixels(block.durationMs),
                          opacity:
                            !track.enabled && lane.some((t) => t.enabled)
                              ? 0.5
                              : undefined,
                          paddingInline:
                            toPixels(block.durationMs) < 12 ? 0 : undefined
                        }}
                      >
                        <Captions
                          aria-hidden="true"
                          className="size-3 shrink-0 group-hover/subtitle:hidden group-disabled/subtitle:block"
                        />
                        <Pencil
                          aria-hidden="true"
                          className="hidden size-3 shrink-0 group-hover/subtitle:block group-disabled/subtitle:hidden"
                        />

                        <span className="min-w-0 flex-1 truncate">
                          {block.text}
                        </span>
                      </button>
                    </Popover.Trigger>
                    {trackActions && (
                      <Popover.Portal>
                        <Popover.Content
                          aria-label="Editar subtítulo"
                          side="top"
                          sideOffset={6}
                          collisionPadding={10}
                          className="z-50 w-72 max-w-[calc(100vw-24px)] rounded-lg border bg-card p-3 text-card-foreground shadow-lg"
                        >
                          <form
                            className="space-y-3"
                            onSubmit={(event) => {
                              event.preventDefault();
                              const text = String(
                                new FormData(event.currentTarget).get(
                                  'subtitle'
                                ) ?? ''
                              );
                              const split =
                                (
                                  event.nativeEvent as SubmitEvent
                                ).submitter?.getAttribute('value') === 'split';
                              const message = trackActions.onUpdateTrack(
                                track.id,
                                {
                                  kind: split
                                    ? 'split-before-subtitle'
                                    : 'edit-subtitle',
                                  blockId: block.id,
                                  text
                                }
                              );
                              setError(message);
                              if (message === null) setEditing(null);
                            }}
                          >
                            <label className="block text-sm font-medium">
                              Editar subtítulo
                              <textarea
                                name="subtitle"
                                rows={3}
                                defaultValue={block.text}
                                aria-invalid={!!error}
                                onChange={() => setError(null)}
                                onKeyDown={(event) => {
                                  if (
                                    event.key === 'Enter' &&
                                    !event.nativeEvent.isComposing
                                  ) {
                                    event.preventDefault();
                                    event.currentTarget.form?.requestSubmit();
                                  }
                                }}
                                className="mt-2 block w-full resize-y rounded-md border bg-field-surface p-2 text-sm font-normal"
                              />
                            </label>
                            {error ? (
                              <p
                                role="alert"
                                className="text-xs text-destructive"
                              >
                                {error}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                {block.words.length
                                  ? 'Podés corregir palabras y puntuación sin cambiar la cantidad de palabras.'
                                  : 'La duración del bloque se mantiene.'}
                              </p>
                            )}
                            <div className="flex justify-end gap-2">
                              <Popover.Close asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                >
                                  Cancelar
                                </Button>
                              </Popover.Close>
                              <Button type="submit" size="sm">
                                Aplicar
                              </Button>
                            </div>
                            {track.narrationLink && index > 0 && (
                              <div className="border-t pt-2 space-y-1">
                                <Button
                                  type="submit"
                                  value="split"
                                  variant="outline"
                                  size="sm"
                                  className="w-full text-xs"
                                >
                                  <Scissors />
                                  Dividir antes de este bloque
                                </Button>
                                <p className="text-xs text-muted-foreground">
                                  Aplica el texto y divide la voz con sus
                                  subtítulos sin agregar silencio.
                                </p>
                              </div>
                            )}
                          </form>
                        </Popover.Content>
                      </Popover.Portal>
                    )}
                  </Popover.Root>
                );
              })}
          </EditorTimelineTrackRow>
        );
      })}
    </div>
  );
}
