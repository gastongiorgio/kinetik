import type {
  CompositionAudioConnection,
  CompositionAudioMixer
} from './composition-audio-mixer';

import {
  resolveAudioPlaybackUpdate,
  type AudioPlaybackTarget
} from './composition-audio-playback';

export type AudioPlaybackFailure =
  'resource' | 'media' | 'connection' | 'seek' | 'play';

type SessionFailure = Exclude<AudioPlaybackFailure, 'resource'>;

interface AudioSession {
  update(target: AudioPlaybackTarget): void;
  dispose(): void;
}

interface SessionRecord {
  readonly resourceId: string;
  readonly source: string;
  readonly session: AudioSession | null;
}

interface CompositionAudioControllerOptions {
  createAudio?: () => HTMLAudioElement;
  onFailure?: (clipId: string, failure: AudioPlaybackFailure | null) => void;
}

export interface CompositionAudioController {
  update(
    targets: ReadonlyMap<string, AudioPlaybackTarget>,
    sources: ReadonlyMap<string, string>
  ): void;
  dispose(): void;
}

const STARTUP_TOLERANCE_MS = 100;

function createAudioSession(
  media: HTMLAudioElement,
  source: string,
  mixer: CompositionAudioMixer,
  onFailure: (failure: SessionFailure | null) => void
): AudioSession {
  let target: AudioPlaybackTarget | null = null;
  let connection: CompositionAudioConnection | null = null;
  let failure: SessionFailure | null = null;
  let pendingPlay: symbol | null = null;
  let requestedSeek = false;
  let completedSeek = false;
  let lastPausedSeek: number | null = null;
  let endedAtSourceTime: number | null = null;
  let disposed = false;

  media.preload = 'metadata';
  media.loop = false;
  media.muted = true;
  media.volume = 1;

  function reportFailure(next: SessionFailure | null) {
    if (failure !== next) {
      failure = next;
      onFailure(next);
    }
  }

  function stopPlayback() {
    const wasPending = pendingPlay !== null;
    pendingPlay = null;

    media.muted = true;

    if (wasPending || !media.paused) {
      media.pause();
    }

    if (connection !== null && !connection.setGain(0)) {
      connection.dispose();
      connection = null;
    }
  }

  function fail(next: SessionFailure) {
    stopPlayback();

    if (next === 'connection') {
      connection?.dispose();
      connection = null;
    }

    reportFailure(next);
  }

  function canPlay(): boolean {
    return (
      !disposed &&
      failure === null &&
      target !== null &&
      target.isPlaying &&
      mixer.isRunning() &&
      media.readyState >= 1 &&
      Number.isFinite(media.duration) &&
      media.duration > 0 &&
      Number.isFinite(media.currentTime) &&
      media.currentTime >= 0 &&
      Number.isSafeInteger(target.sourceTimeMs) &&
      target.sourceTimeMs >= 0 &&
      target.sourceTimeMs < media.duration * 1000 &&
      (endedAtSourceTime === null || target.sourceTimeMs < endedAtSourceTime)
    );
  }

  function startPlayback() {
    if (pendingPlay !== null) {
      return;
    }

    const attempt = Symbol();
    pendingPlay = attempt;
    completedSeek = false;

    try {
      void media.play().then(
        () => {
          if (pendingPlay === attempt) {
            pendingPlay = null;
          }

          if (!canPlay() || (media.seeking && pendingPlay === null)) {
            stopPlayback();
          }
        },
        () => {
          if (!disposed && pendingPlay === attempt) {
            fail('play');
          }
        }
      );
    } catch {
      fail('play');
    }
  }

  function synchronize() {
    if (disposed || target === null) {
      return;
    }

    if (
      failure !== null ||
      (endedAtSourceTime !== null &&
        target.sourceTimeMs >= endedAtSourceTime) ||
      (target.isPlaying && !mixer.isRunning())
    ) {
      stopPlayback();
      return;
    }

    const shouldPlay = canPlay();

    let update = resolveAudioPlaybackUpdate(
      { ...target, isPlaying: shouldPlay },
      media
    );

    // El reloj puede avanzar mientras el navegador completa el seek.
    if (
      shouldPlay &&
      completedSeek &&
      media.paused &&
      !media.seeking &&
      update.seekToSeconds !== null &&
      Math.abs(media.currentTime * 1000 - target.sourceTimeMs) <=
        STARTUP_TOLERANCE_MS
    ) {
      update = { seekToSeconds: null, action: 'play' };
    }

    if (!shouldPlay || update.action === 'pause') {
      stopPlayback();
    }

    if (
      update.seekToSeconds !== null &&
      (shouldPlay || lastPausedSeek !== update.seekToSeconds)
    ) {
      if (pendingPlay !== null) {
        stopPlayback();
      }

      completedSeek = false;
      requestedSeek = true;

      if (!shouldPlay) {
        lastPausedSeek = update.seekToSeconds;
      }

      try {
        media.currentTime = update.seekToSeconds;
      } catch {
        requestedSeek = false;
        fail('seek');
        return;
      }

      if (media.paused) {
        return;
      }
    }

    if (!shouldPlay || (media.paused && update.action !== 'play')) {
      return;
    }

    connection ??= mixer.connect(media);

    if (connection === null || !connection.setGain(target.gain)) {
      fail('connection');
      return;
    }

    media.muted = false;

    if (update.action === 'play') {
      startPlayback();
    }
  }

  function handleSeeked() {
    completedSeek = requestedSeek;
    requestedSeek = false;
    synchronize();
  }

  function handleEnded() {
    endedAtSourceTime = target?.sourceTimeMs ?? null;
    stopPlayback();
  }

  function handleError() {
    if (!disposed) {
      fail('media');
    }
  }

  media.addEventListener('loadedmetadata', synchronize);
  media.addEventListener('canplay', synchronize);
  media.addEventListener('seeked', handleSeeked);
  media.addEventListener('ended', handleEnded);
  media.addEventListener('error', handleError);

  function dispose() {
    if (disposed) {
      return;
    }

    disposed = true;

    media.removeEventListener('loadedmetadata', synchronize);
    media.removeEventListener('canplay', synchronize);
    media.removeEventListener('seeked', handleSeeked);
    media.removeEventListener('ended', handleEnded);
    media.removeEventListener('error', handleError);

    stopPlayback();

    connection?.dispose();
    connection = null;

    media.removeAttribute('src');
    media.load();
  }

  try {
    media.src = source;
  } catch (error) {
    dispose();
    throw error;
  }

  return {
    update(next) {
      if (disposed) {
        return;
      }

      const intentChanged =
        target === null ||
        target.isPlaying !== next.isPlaying ||
        (!next.isPlaying && target.sourceTimeMs !== next.sourceTimeMs);

      if (intentChanged) {
        lastPausedSeek = null;
        completedSeek = false;

        if (failure !== 'media') {
          reportFailure(null);
        }
      }

      if (endedAtSourceTime !== null && next.sourceTimeMs < endedAtSourceTime) {
        endedAtSourceTime = null;
      }

      target = next;
      synchronize();
    },
    dispose
  };
}

/**
 * Gestiona una sesion independiente por clip activo.
 * El mezclador pertenece al reproductor y puede compartirse con el video.
 */
export function createCompositionAudioController(
  mixer: CompositionAudioMixer,
  {
    createAudio = () => new Audio(),
    onFailure
  }: CompositionAudioControllerOptions = {}
): CompositionAudioController {
  const sessions = new Map<string, SessionRecord>();
  const failures = new Map<string, AudioPlaybackFailure>();
  let disposed = false;

  function reportFailure(clipId: string, next: AudioPlaybackFailure | null) {
    if ((failures.get(clipId) ?? null) === next) {
      return;
    }

    if (next === null) {
      failures.delete(clipId);
    } else {
      failures.set(clipId, next);
    }

    onFailure?.(clipId, next);
  }

  return {
    update(targets, sources) {
      if (disposed) {
        return;
      }

      for (const [clipId, record] of sessions) {
        const target = targets.get(clipId);

        if (
          target === undefined ||
          target.resourceId !== record.resourceId ||
          sources.get(target.resourceId) !== record.source
        ) {
          record.session?.dispose();
          sessions.delete(clipId);
          reportFailure(clipId, null);
        }
      }

      for (const clipId of failures.keys()) {
        if (!targets.has(clipId)) {
          reportFailure(clipId, null);
        }
      }

      for (const [clipId, target] of targets) {
        const source = sources.get(target.resourceId);

        if (!source) {
          reportFailure(clipId, 'resource');
          continue;
        }

        let record = sessions.get(clipId);

        if (record === undefined) {
          reportFailure(clipId, null);

          let session: AudioSession | null = null;

          try {
            session = createAudioSession(createAudio(), source, mixer, (next) =>
              reportFailure(clipId, next)
            );
          } catch {
            reportFailure(clipId, 'media');
          }

          record = { resourceId: target.resourceId, source, session };
          sessions.set(clipId, record);
        }

        record.session?.update(target);
      }
    },

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      for (const record of sessions.values()) {
        record.session?.dispose();
      }

      sessions.clear();
      failures.clear();
    }
  };
}
