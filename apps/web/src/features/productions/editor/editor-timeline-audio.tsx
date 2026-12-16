import type {
  CompositionAudioPurpose,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { AudioLines, Mic, Music } from 'lucide-react';

import { formatSceneDurationSeconds } from '../editor-scene-duration';

interface EditorTimelineAudioProps {
  composition: TemporalCompositionDocument;
  durationMs: number;
  pixelsPerSecond: number;
}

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
  composition,
  durationMs,
  pixelsPerSecond
}: EditorTimelineAudioProps) {
  const tracks = composition.tracks.filter(
    (track) => track.type === 'AUDIO' && track.items.length > 0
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
          <div
            key={track.id}
            data-timeline-audio-row=""
            data-timeline-track-id={track.id}
            data-timeline-track-type="AUDIO"
            data-timeline-audio-purpose={track.purpose}
            className={`relative h-7 shrink-0 rounded-sm bg-muted/60 ${
              track.enabled ? '' : 'opacity-50'
            }`}
          >
            {track.items.map((clip) => {
              const resource = composition.resources.find(
                (candidate) =>
                  candidate.id.toLowerCase() === clip.resourceId.toLowerCase()
              );

              const name = resource?.name ?? 'Audio';

              const endMs = clip.startMs + clip.durationMs;

              return (
                <div
                  key={clip.id}
                  data-timeline-audio-clip-id={clip.id}
                  data-timeline-track-id={track.id}
                  data-start-ms={clip.startMs}
                  data-duration-ms={clip.durationMs}
                  title={
                    `${name} · ${track.name} · ` +
                    `${formatSceneDurationSeconds(clip.startMs)}–` +
                    `${formatSceneDurationSeconds(endMs)} s` +
                    (track.enabled ? '' : ' · Pista desactivada')
                  }
                  className={`absolute inset-y-0 flex min-w-0 select-none items-center gap-1 overflow-hidden rounded-sm px-1 text-[0.625rem] leading-none ring-1 ring-inset ring-border ${
                    audioColors[track.purpose]
                  }`}
                  style={{
                    left: toPixels(clip.startMs),
                    width: toPixels(clip.durationMs)
                  }}
                >
                  <Icon aria-hidden="true" className="size-3 shrink-0" />

                  <span className="min-w-0 flex-1 truncate">{name}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
