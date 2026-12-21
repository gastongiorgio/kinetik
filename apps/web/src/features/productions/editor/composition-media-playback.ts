export interface MediaPlaybackTarget {
  readonly sourceTimeMs: number;
  readonly isPlaying: boolean;
}

export interface MediaPlaybackSnapshot {
  readonly currentTime: number;
  readonly duration: number;
  readonly readyState: number;
  readonly paused: boolean;
  readonly seeking: boolean;
  readonly ended: boolean;
}

export interface MediaPlaybackUpdate {
  readonly seekToSeconds: number | null;
  readonly action: 'play' | 'pause' | null;
}

type MediaEndBehavior = 'hold-last-frame' | 'stop';

const HAVE_METADATA = 1;
const PLAYING_TOLERANCE_MS = 100;
const PAUSED_TOLERANCE_MS = 2;

function pauseMedia(media: MediaPlaybackSnapshot): MediaPlaybackUpdate {
  return {
    seekToSeconds: null,
    action: media.paused ? null : 'pause'
  };
}

/**
 * Calcula la sincronizacion de una fuente multimedia nativa.
 * El evaluador de composicion proporciona el tiempo de origen.
 */
export function resolveNativeMediaPlaybackUpdate(
  target: MediaPlaybackTarget | null,
  media: MediaPlaybackSnapshot,
  endBehavior: MediaEndBehavior
): MediaPlaybackUpdate {
  if (
    target === null ||
    !Number.isSafeInteger(target.sourceTimeMs) ||
    target.sourceTimeMs < 0
  ) {
    return pauseMedia(media);
  }

  if (media.readyState < HAVE_METADATA) {
    return target.isPlaying
      ? { seekToSeconds: null, action: null }
      : pauseMedia(media);
  }

  if (
    !Number.isFinite(media.duration) ||
    media.duration <= 0 ||
    !Number.isFinite(media.currentTime) ||
    media.currentTime < 0
  ) {
    return pauseMedia(media);
  }

  const durationMs = media.duration * 1000;
  const sourceExhausted = target.sourceTimeMs >= durationMs;

  if (sourceExhausted && endBehavior === 'stop') {
    return pauseMedia(media);
  }

  const targetTimeMs =
    endBehavior === 'hold-last-frame'
      ? Math.min(target.sourceTimeMs, Math.max(0, durationMs - 1))
      : target.sourceTimeMs;

  const shouldPlay = target.isPlaying && !sourceExhausted;
  const toleranceMs =
    shouldPlay && !media.paused && !media.ended
      ? PLAYING_TOLERANCE_MS
      : PAUSED_TOLERANCE_MS;

  const driftMs = Math.abs(media.currentTime * 1000 - targetTimeMs);
  const seekToSeconds =
    !media.seeking && driftMs > toleranceMs ? targetTimeMs / 1000 : null;

  const action = shouldPlay
    ? media.paused || media.ended
      ? 'play'
      : null
    : media.paused
      ? null
      : 'pause';

  return { seekToSeconds, action };
}
