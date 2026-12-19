import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';

import { Button } from '@/components/ui/button';

export interface EditorPlaybackControlsProps {
  className?: string;
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  disabled?: boolean;
  onTogglePlayback: () => void;
  onSeek: (positionMs: number) => void;
}

function formatPlaybackTime(timeMs: number): string {
  const tenths = Math.floor(Math.max(0, timeMs) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor(tenths / 10) % 60;
  const fraction = tenths % 10;

  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${fraction}`;
}

export function EditorPlaybackControls({
  className = '',
  positionMs,
  durationMs,
  isPlaying,
  disabled = false,
  onTogglePlayback,
  onSeek
}: EditorPlaybackControlsProps) {
  const unavailable = disabled || durationMs <= 0;

  const displayedPositionMs = Math.min(positionMs, durationMs);

  const playbackLabel = isPlaying ? 'Pausar' : 'Reproducir';

  return (
    <div
      role="group"
      aria-label="Controles de reproducción"
      className={`grid min-w-0 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 ${className}`}
    >
      <div className="justify-self-end whitespace-nowrap text-xs font-medium tabular-nums text-foreground">
        <span className="sr-only">Tiempo actual: </span>

        <span data-testid="playback-position">
          {formatPlaybackTime(displayedPositionMs)}
        </span>
      </div>

      <div className="inline-flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Ir al inicio"
          title="Ir al inicio"
          className="size-7 text-muted-foreground hover:text-foreground"
          disabled={unavailable || displayedPositionMs === 0}
          onClick={() => onSeek(0)}
        >
          <SkipBack aria-hidden="true" className="size-4" />
        </Button>

        <Button
          type="button"
          size="icon-sm"
          aria-label={playbackLabel}
          title={playbackLabel}
          className="size-8 rounded-full"
          disabled={unavailable}
          onClick={onTogglePlayback}
        >
          {isPlaying ? (
            <Pause aria-hidden="true" className="size-4 fill-current" />
          ) : (
            <Play aria-hidden="true" className="ml-0.5 size-4 fill-current" />
          )}
        </Button>

        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Ir al final"
          title="Ir al final"
          className="size-7 text-muted-foreground hover:text-foreground"
          disabled={unavailable || displayedPositionMs >= durationMs}
          onClick={() => onSeek(durationMs)}
        >
          <SkipForward aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <div className="justify-self-start whitespace-nowrap text-xs tabular-nums text-muted-foreground">
        <span className="sr-only">Duración total: </span>

        <span data-testid="playback-duration">
          {formatPlaybackTime(durationMs)}
        </span>
      </div>
    </div>
  );
}
