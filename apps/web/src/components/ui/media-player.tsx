import { useEffect, useRef, useState } from 'react';

import {
  Maximize,
  Minimize,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface MediaPlayerProps {
  kind: 'audio' | 'video';
  src: string;
  name: string;
  durationSeconds: number;
  onError: () => void;
  className?: string;
}

function formatPlaybackTime(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;

  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const remainder = total % 60;

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  }

  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

export function MediaPlayer({
  kind,
  src,
  name,
  durationSeconds,
  onError,
  className
}: MediaPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLMediaElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState<number | null>(null);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const duration = actualDuration ?? durationSeconds;
  const soundDisabled = muted || volume === 0;

  useEffect(() => {
    if (kind !== 'video') {
      return;
    }

    function handleFullscreenChange() {
      setFullscreen(document.fullscreenElement === containerRef.current);
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [kind]);

  function attachMedia(element: HTMLMediaElement | null) {
    mediaRef.current = element;
  }

  function synchronizeDuration(media: HTMLMediaElement) {
    if (Number.isFinite(media.duration) && media.duration > 0) {
      setActualDuration(media.duration);
    }
  }

  function synchronizeTime(media: HTMLMediaElement) {
    if (Number.isFinite(media.currentTime)) {
      setCurrentTime(media.currentTime);
    }
  }

  function synchronizeVolume(media: HTMLMediaElement) {
    setVolume(media.volume);
    setMuted(media.muted);
  }

  async function togglePlayback() {
    const media = mediaRef.current;

    if (!media) {
      return;
    }

    setMessage(null);

    if (playing) {
      media.pause();
      return;
    }

    try {
      await media.play();
    } catch {
      setMessage('No pudimos iniciar la reproducción. Volvé a intentar.');
    }
  }

  function changePosition(value: number) {
    const media = mediaRef.current;

    if (!media || !Number.isFinite(value) || duration <= 0) {
      return;
    }

    const position = Math.max(0, Math.min(value, duration));

    try {
      media.currentTime = position;
      synchronizeTime(media);
    } catch {
      setMessage('No pudimos cambiar la posición de reproducción.');
    }
  }

  function changeVolume(value: number) {
    const media = mediaRef.current;

    if (!media || !Number.isFinite(value)) {
      return;
    }

    media.volume = Math.max(0, Math.min(value / 100, 1));
    media.muted = false;

    synchronizeVolume(media);
  }

  function toggleMute() {
    const media = mediaRef.current;

    if (!media) {
      return;
    }

    if (media.volume === 0) {
      media.volume = 1;
      media.muted = false;
    } else {
      media.muted = !media.muted;
    }

    synchronizeVolume(media);
  }

  async function toggleFullscreen() {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    setMessage(null);

    try {
      if (document.fullscreenElement === container) {
        await document.exitFullscreen();
      } else {
        if (typeof container.requestFullscreen !== 'function') {
          setMessage('La pantalla completa no está disponible.');
          return;
        }

        await container.requestFullscreen();
      }
    } catch {
      setMessage('No pudimos cambiar el modo de pantalla completa.');
    }
  }

  const mediaEvents = {
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
    onEnded: () => setPlaying(false),
    onError,
    onLoadedMetadata: (event: React.SyntheticEvent<HTMLMediaElement>) =>
      synchronizeDuration(event.currentTarget),
    onDurationChange: (event: React.SyntheticEvent<HTMLMediaElement>) =>
      synchronizeDuration(event.currentTarget),
    onTimeUpdate: (event: React.SyntheticEvent<HTMLMediaElement>) =>
      synchronizeTime(event.currentTarget),
    onVolumeChange: (event: React.SyntheticEvent<HTMLMediaElement>) =>
      synchronizeVolume(event.currentTarget)
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex min-h-0 min-w-0 w-full flex-col gap-2 rounded-lg bg-canvas [&:fullscreen]:p-4',
        className
      )}
    >
      <div className="relative flex min-h-24 min-w-0 flex-1 items-center justify-center overflow-hidden rounded-md">
        {kind === 'video' ? (
          <>
            <video
              ref={attachMedia}
              src={src}
              aria-label={`Video de ${name}`}
              playsInline
              preload="metadata"
              className="block max-h-80 w-full object-contain desktop:absolute desktop:inset-0 desktop:size-full desktop:max-h-none"
              {...mediaEvents}
            />

            {!playing && (
              <button
                type="button"
                aria-label="Reproducir video"
                title="Reproducir"
                onClick={() => void togglePlayback()}
                className="absolute top-1/2 left-1/2 z-10 flex size-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-white outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Play
                  aria-hidden="true"
                  className="size-14 fill-current drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)]"
                />
              </button>
            )}
          </>
        ) : (
          <>
            <audio
              ref={attachMedia}
              src={src}
              aria-label={`Audio de ${name}`}
              preload="metadata"
              {...mediaEvents}
            />

            <Music
              aria-hidden="true"
              className="size-14 text-muted-foreground"
            />
          </>
        )}
      </div>

      <div className="shrink-0 space-y-1.5 rounded-md border bg-card p-2">
        <input
          type="range"
          aria-label="Posición de reproducción"
          aria-valuetext={`${formatPlaybackTime(currentTime)} de ${formatPlaybackTime(duration)}`}
          min={0}
          max={duration > 0 ? duration : 1}
          step={0.1}
          value={Math.min(currentTime, duration)}
          disabled={duration <= 0}
          onChange={(event) => {
            changePosition(Number(event.target.value));
          }}
          className="block h-3 w-full cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default"
        />

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={playing ? 'Pausar' : 'Reproducir'}
            title={playing ? 'Pausar' : 'Reproducir'}
            onClick={() => void togglePlayback()}
            className="cursor-pointer"
          >
            {playing ? (
              <Pause aria-hidden="true" className="size-6 fill-current" />
            ) : (
              <Play aria-hidden="true" className="size-6 fill-current" />
            )}
          </Button>

          <span className="text-xs text-muted-foreground tabular-nums">
            {formatPlaybackTime(currentTime)} / {formatPlaybackTime(duration)}
          </span>

          <div className="ml-auto flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={soundDisabled ? 'Activar sonido' : 'Silenciar'}
              title={soundDisabled ? 'Activar sonido' : 'Silenciar'}
              onClick={toggleMute}
              className="cursor-pointer"
            >
              {soundDisabled ? (
                <VolumeX aria-hidden="true" className="size-4" />
              ) : (
                <Volume2 aria-hidden="true" className="size-4" />
              )}
            </Button>

            <input
              type="range"
              aria-label="Volumen"
              min={0}
              max={100}
              step={1}
              value={muted ? 0 : Math.round(volume * 100)}
              onChange={(event) => {
                changeVolume(Number(event.target.value));
              }}
              className="h-3 w-16 cursor-pointer accent-primary focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>

          {kind === 'video' && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={
                fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'
              }
              title={
                fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'
              }
              onClick={() => void toggleFullscreen()}
              className="cursor-pointer"
            >
              {fullscreen ? (
                <Minimize aria-hidden="true" className="size-4" />
              ) : (
                <Maximize aria-hidden="true" className="size-4" />
              )}
            </Button>
          )}
        </div>

        {message && (
          <p role="status" className="text-xs text-warning">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
