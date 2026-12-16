import {
  EditorTimelineTrackRow,
  type TimelineTrackActions
} from './editor-timeline-track-row';

import type { TemporalCompositionDocument } from '@kinetik/contracts';

import { Captions } from 'lucide-react';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

interface EditorTimelineSubtitlesProps {
  trackActions?: TimelineTrackActions | null;
  composition: TemporalCompositionDocument;
  durationMs: number;
  pixelsPerSecond: number;
}

export function EditorTimelineSubtitles({
  trackActions = null,
  composition,
  durationMs,
  pixelsPerSecond
}: EditorTimelineSubtitlesProps) {
  const tracks = composition.tracks.filter(
    (track) => track.type === 'SUBTITLE' && track.items.length > 0
  );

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
      className="space-y-0.5 px-0.5 pb-1"
      style={{
        minWidth: toPixels(durationMs) + 48
      }}
    >
      {tracks.map((track) => {
        if (track.type !== 'SUBTITLE') {
          return null;
        }

        return (
          <EditorTimelineTrackRow
            key={track.id}
            track={track}
            actions={trackActions}
            menuLeft={toPixels(durationMs) + 12}
            data-timeline-subtitle-row=""
            data-timeline-track-id={track.id}
            data-timeline-track-type="SUBTITLE"
            className={`relative h-7 shrink-0 rounded-sm bg-muted/60 ${
              track.enabled ? '' : 'opacity-50'
            }`}
          >
            {track.items.map((block) => {
              const endMs = block.startMs + block.durationMs;

              return (
                <div
                  key={block.id}
                  data-timeline-subtitle-block-id={block.id}
                  data-timeline-track-id={track.id}
                  data-start-ms={block.startMs}
                  data-duration-ms={block.durationMs}
                  title={
                    `${block.text} · ${track.name} · ` +
                    `${formatSceneDurationSeconds(block.startMs)}–` +
                    `${formatSceneDurationSeconds(endMs)} s` +
                    (track.enabled ? '' : ' · Pista desactivada')
                  }
                  className="absolute inset-y-0 flex min-w-0 select-none items-center gap-1 overflow-hidden rounded-sm bg-indigo-100 px-1 text-[0.625rem] leading-none text-indigo-950 ring-1 ring-inset ring-border dark:bg-indigo-900 dark:text-indigo-100"
                  style={{
                    left: toPixels(block.startMs),
                    width: toPixels(block.durationMs),
                    paddingInline:
                      toPixels(block.durationMs) < 12 ? 0 : undefined
                  }}
                >
                  <Captions aria-hidden="true" className="size-3 shrink-0" />

                  <span className="min-w-0 flex-1 truncate">{block.text}</span>
                </div>
              );
            })}
          </EditorTimelineTrackRow>
        );
      })}
    </div>
  );
}
