import type { CompositionFrame } from '@kinetik/contracts';

export interface VideoPlaybackTarget {
  readonly sourceTimeMs: number;
  readonly isPlaying: boolean;
}

/**
 * Convierte los videos activos del fotograma evaluado en objetivos
 * de reproduccion independientes para cada elemento.
 */
export function createCompositionVideoPlaybackTargets(
  frame: CompositionFrame | null,
  isPlaying: boolean
): ReadonlyMap<string, VideoPlaybackTarget> {
  return new Map(
    frame?.videos.map(
      ({ element, sourceTimeMs }) =>
        [element.id, { sourceTimeMs, isPlaying }] as const
    ) ?? []
  );
}

export interface VideoPlaybackSnapshot {
  readonly currentTime: number;
  readonly duration: number;
  readonly readyState: number;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly ended: boolean;
}

export interface VideoPlaybackUpdate {
  readonly seekToSeconds: number | null;
  readonly action: 'play' | 'pause' | null;
}

const HAVE_METADATA = 1;
const PLAYING_TOLERANCE_MS = 100;
const PAUSED_TOLERANCE_MS = 2;

function pauseVideo(video: VideoPlaybackSnapshot): VideoPlaybackUpdate {
  return {
    seekToSeconds: null,
    action: video.paused ? null : 'pause'
  };
}

/**
 * Decide cómo sincronizar un video nativo con el reloj de composición.
 * El tiempo de origen ya fue calculado por el evaluador compartido.
 */
export function resolveVideoPlaybackUpdate(
  target: VideoPlaybackTarget,
  video: VideoPlaybackSnapshot
): VideoPlaybackUpdate {
  if (!Number.isSafeInteger(target.sourceTimeMs) || target.sourceTimeMs < 0) {
    return pauseVideo(video);
  }

  if (video.readyState < HAVE_METADATA) {
    return target.isPlaying
      ? { seekToSeconds: null, action: null }
      : pauseVideo(video);
  }

  if (
    !Number.isFinite(video.duration) ||
    video.duration <= 0 ||
    !Number.isFinite(video.currentTime) ||
    video.currentTime < 0
  ) {
    return pauseVideo(video);
  }

  const durationMs = video.duration * 1000;
  const sourceExhausted = target.sourceTimeMs >= durationMs;

  const targetTimeMs = Math.min(
    target.sourceTimeMs,
    Math.max(0, durationMs - 1)
  );

  const shouldPlay = target.isPlaying && !sourceExhausted;

  const toleranceMs =
    shouldPlay && !video.paused && !video.ended
      ? PLAYING_TOLERANCE_MS
      : PAUSED_TOLERANCE_MS;

  const driftMs = Math.abs(video.currentTime * 1000 - targetTimeMs);

  const seekToSeconds =
    !video.seeking && driftMs > toleranceMs ? targetTimeMs / 1000 : null;

  const action = shouldPlay
    ? video.paused || video.ended
      ? 'play'
      : null
    : video.paused
      ? null
      : 'pause';

  return { seekToSeconds, action };
}
