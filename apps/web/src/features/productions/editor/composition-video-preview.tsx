import { useContext, useEffect, useRef, useState } from 'react';

import {
  resolveVideoPlaybackUpdate,
  type VideoPlaybackTarget
} from './composition-video-playback';

import {
  CompositionVideoAudioContext,
  createCompositionVideoAudioSession,
  type CompositionVideoAudioAccess
} from './composition-video-audio';

type VideoPlaybackFailure = 'seek' | 'play' | null;

function createVideoSession(
  video: HTMLVideoElement,
  onFailure: (failure: VideoPlaybackFailure) => void,
  audioAccess: CompositionVideoAudioAccess | null
) {
  const audio = createCompositionVideoAudioSession(video, audioAccess);
  let target: VideoPlaybackTarget | null = null;
  let audioGain = 0;
  let pendingPlay: symbol | null = null;
  let lastHeldSeek: number | null = null;
  let failure: VideoPlaybackFailure = null;
  let disposed = false;

  function reportFailure(next: VideoPlaybackFailure) {
    if (failure !== next) {
      failure = next;
      onFailure(next);
    }
  }

  function synchronizeAudio() {
    const audible =
      !disposed &&
      target !== null &&
      target.isPlaying &&
      failure === null &&
      pendingPlay === null &&
      !video.paused &&
      !video.seeking &&
      !video.ended &&
      video.readyState >= 1 &&
      Number.isFinite(video.duration) &&
      target.sourceTimeMs < video.duration * 1000;

    audio.update(audible ? audioGain : 0);
  }

  function stopPlayback() {
    audio.update(0);
    const wasPending = pendingPlay !== null;
    pendingPlay = null;

    if (wasPending || !video.paused) {
      video.pause();
    }
  }

  function fail(next: Exclude<VideoPlaybackFailure, null>) {
    stopPlayback();
    reportFailure(next);
  }

  function synchronize() {
    if (disposed || target === null) {
      return;
    }

    const update = resolveVideoPlaybackUpdate(target, video);

    const holdingFrame =
      !target.isPlaying ||
      (Number.isFinite(video.duration) &&
        target.sourceTimeMs >= video.duration * 1000);

    if (holdingFrame || update.action === 'pause') {
      stopPlayback();
    } else {
      lastHeldSeek = null;
    }

    if (failure !== null) {
      return;
    }

    if (
      update.seekToSeconds !== null &&
      (!holdingFrame || lastHeldSeek !== update.seekToSeconds)
    ) {
      audio.update(0);

      try {
        video.currentTime = update.seekToSeconds;

        if (holdingFrame) {
          lastHeldSeek = update.seekToSeconds;
        }
      } catch {
        fail('seek');
        return;
      }
    }

    if (update.action !== 'play' || pendingPlay !== null) {
      synchronizeAudio();
      return;
    }

    const attempt = Symbol();
    pendingPlay = attempt;

    try {
      void video.play().then(
        () => {
          if (disposed) {
            // Una sesión posterior puede haber reutilizado el mismo elemento.
            if (!video.hasAttribute('src') && !video.paused) {
              video.pause();
            }
            return;
          }

          if (pendingPlay === attempt) {
            pendingPlay = null;
            synchronizeAudio();
          } else if (!target?.isPlaying) {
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

  const events = ['loadedmetadata', 'canplay', 'seeked'] as const;

  for (const event of events) {
    video.addEventListener(event, synchronize);
  }

  const audioEvents = ['playing', 'pause', 'seeking', 'ended'] as const;

  for (const event of audioEvents) {
    video.addEventListener(event, synchronizeAudio);
  }

  return {
    update(next: VideoPlaybackTarget, gain: number) {
      if (disposed) {
        return;
      }

      const intentChanged =
        target === null ||
        target.isPlaying !== next.isPlaying ||
        (!next.isPlaying && target.sourceTimeMs !== next.sourceTimeMs);

      target = next;
      audioGain = gain;

      if (intentChanged) {
        lastHeldSeek = null;
        reportFailure(null);
      }

      synchronize();
    },

    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;

      for (const event of events) {
        video.removeEventListener(event, synchronize);
      }

      for (const event of audioEvents) {
        video.removeEventListener(event, synchronizeAudio);
      }

      stopPlayback();
      audio.dispose();

      // Cancelar la carga y liberar la fuente multimedia retirada.
      video.removeAttribute('src');
      video.load();
    }
  };
}

interface CompositionVideoPreviewProps {
  source: string;
  objectFit: 'contain' | 'cover' | 'fill';
  target: VideoPlaybackTarget;
  audioGain?: number;
  onError: () => void;
}

function NativeVideoSession({
  source,
  objectFit,
  target: { sourceTimeMs, isPlaying },
  audioGain = 0,
  onError
}: CompositionVideoPreviewProps) {
  const audioAccess = useContext(CompositionVideoAudioContext);
  const videoRef = useRef<HTMLVideoElement>(null);
  const sessionRef = useRef<ReturnType<typeof createVideoSession> | null>(null);
  const [failure, setFailure] = useState<VideoPlaybackFailure>(null);

  useEffect(() => {
    const video = videoRef.current;

    if (!video) {
      return;
    }

    const session = createVideoSession(video, setFailure, audioAccess);
    sessionRef.current = session;
    video.src = source;

    return () => {
      sessionRef.current = null;
      session.dispose();
    };
  }, [audioAccess, source]);

  useEffect(() => {
    sessionRef.current?.update({ sourceTimeMs, isPlaying }, audioGain);
  }, [audioAccess, source, sourceTimeMs, isPlaying, audioGain]);

  return (
    <div className="relative size-full overflow-hidden">
      <video
        ref={videoRef}
        muted
        playsInline
        preload="metadata"
        aria-hidden="true"
        className="pointer-events-none size-full"
        style={{ objectFit }}
        onError={() => {
          const session = sessionRef.current;
          if (!session) {
            return;
          }

          sessionRef.current = null;
          session.dispose();
          onError();
        }}
      />

      {failure !== null && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-neutral-900/70 p-1 text-center text-[2cqw] text-white"
        >
          {failure === 'play'
            ? 'No se pudo reproducir el video'
            : 'No se pudo posicionar el video'}
        </div>
      )}
    </div>
  );
}

/**
 * Mantiene el mismo elemento multimedia durante las actualizaciones del reloj.
 * Solo reinicia la sesión cuando cambia el recurso de origen.
 */
export function CompositionVideoPreview(props: CompositionVideoPreviewProps) {
  return <NativeVideoSession key={props.source} {...props} />;
}
