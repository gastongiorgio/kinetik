import { useRef, useState, type ComponentPropsWithoutRef } from 'react';

import type {
  CompositionAudioPurpose,
  CompositionTrack
} from '@kinetik/contracts';

import { Ellipsis, Eye, EyeOff, Trash2, Volume2, VolumeX } from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import type { TrackManagementChange } from '../editor-track-management';

export interface TimelineTrackActions {
  onUpdateTrack: (
    trackId: string,
    change: TrackManagementChange
  ) => string | null;

  onDeleteTrack: (trackId: string) => string | null;

  onDeleteAudioClip: (trackId: string, clipId: string) => string | null;
}

interface EditorTimelineTrackRowProps extends ComponentPropsWithoutRef<'div'> {
  track: CompositionTrack | undefined;
  actions: TimelineTrackActions | null;
  menuLeft: number;
  selectedClipId?: string | null;
}

type Confirmation = 'track' | 'clip';

export function EditorTimelineTrackRow({
  track,
  actions,
  menuLeft,
  selectedClipId = null,
  children,
  ...rowProps
}: EditorTimelineTrackRowProps) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(track?.name ?? '');
  const [error, setError] = useState<string | null>(null);

  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const [audioClipId, setAudioClipId] = useState<string | null>(null);

  const [contextPoint, setContextPoint] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const contextOpening = useRef(false);

  const available = Boolean(track && actions);

  if (open && !available) {
    setOpen(false);
  }

  function openMenu(
    point: { x: number; y: number } | null,
    clipId: string | null
  ) {
    if (!track || !actions) {
      return;
    }

    contextOpening.current = point !== null;

    setName(track.name);
    setError(null);
    setConfirmation(null);
    setContextPoint(point);

    setAudioClipId(
      track.type === 'AUDIO' && track.items.some((clip) => clip.id === clipId)
        ? clipId
        : null
    );

    setOpen(true);
  }

  function applyChange(change: TrackManagementChange) {
    if (!track || !actions) {
      return;
    }

    const message = actions.onUpdateTrack(track.id, change);

    setError(message);

    if (message === null && change.kind === 'rename') {
      setName(change.name.trim());
    }
  }

  function confirmDeletion() {
    if (!track || !actions || !confirmation) {
      return;
    }

    const message =
      confirmation === 'clip' && audioClipId
        ? actions.onDeleteAudioClip(track.id, audioClipId)
        : actions.onDeleteTrack(track.id);

    setError(message);

    if (message === null) {
      setOpen(false);
      setConfirmation(null);
    }
  }

  const containsLockedElements =
    track?.type === 'OVERLAY' &&
    track.items.some((item) => item.element.locked);

  const canDeleteAudio =
    track?.type === 'AUDIO' &&
    track.items.some((clip) => clip.id === audioClipId);

  const visibilityLabel =
    track?.type === 'AUDIO'
      ? track.enabled
        ? 'Silenciar pista'
        : 'Activar sonido'
      : track?.enabled
        ? 'Desactivar pista'
        : 'Activar pista';

  const VisibilityIcon =
    track?.type === 'AUDIO'
      ? track.enabled
        ? VolumeX
        : Volume2
      : track?.enabled
        ? EyeOff
        : Eye;

  return (
    <div
      {...rowProps}
      onContextMenu={(event) => {
        if (
          !available ||
          event.defaultPrevented ||
          !(event.target instanceof Element) ||
          !event.currentTarget.contains(event.target)
        ) {
          return;
        }

        event.preventDefault();
        event.stopPropagation();

        const rect = event.currentTarget.getBoundingClientRect();

        const clipId =
          event.target
            .closest('[data-timeline-audio-clip-id]')
            ?.getAttribute('data-timeline-audio-clip-id') ?? selectedClipId;

        openMenu(
          {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
          },
          clipId
        );
      }}
    >
      {children}

      {track && actions && (
        <Popover.Root
          open={open}
          onOpenChange={(nextOpen) => {
            if (nextOpen) {
              openMenu(null, selectedClipId);
            } else {
              setOpen(false);
              setConfirmation(null);
              setError(null);
            }
          }}
        >
          <Popover.Anchor asChild>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute"
              style={{
                left: contextPoint?.x ?? menuLeft,
                top: contextPoint?.y ?? 4,
                width: contextPoint ? 1 : 20,
                height: contextPoint ? 1 : 20
              }}
            />
          </Popover.Anchor>

          <Popover.Trigger asChild>
            <button
              type="button"
              aria-label={`Acciones de pista: ${track.name}`}
              title={`Administrar pista: ${track.name}`}
              className="absolute top-1 z-30 flex size-5 items-center justify-center rounded bg-background/90 text-muted-foreground hover:text-foreground focus-visible:ring-1 focus-visible:ring-ring"
              style={{ left: menuLeft }}
            >
              <Ellipsis aria-hidden="true" className="size-3.5" />
            </button>
          </Popover.Trigger>

          <Popover.Portal>
            <Popover.Content
              aria-label="Administrar pista"
              side="top"
              align="start"
              sideOffset={6}
              collisionPadding={8}
              className="z-50 w-60 max-w-[calc(100vw-24px)] space-y-2 rounded-lg border bg-card p-2 text-card-foreground shadow-lg outline-none"
              onCloseAutoFocus={(event) => {
                if (contextOpening.current) {
                  event.preventDefault();
                }
              }}
            >
              {confirmation ? (
                <>
                  <p className="text-xs font-semibold">
                    {confirmation === 'clip'
                      ? '¿Eliminar audio?'
                      : '¿Eliminar pista?'}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {confirmation === 'clip'
                      ? 'Se quitará el audio del contenido.'
                      : `Se quitarán los ${track.items.length} elementos de esta pista.`}
                    {' Los recursos originales se conservarán.'}
                  </p>

                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setConfirmation(null);
                        setError(null);
                      }}
                    >
                      Cancelar
                    </Button>

                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={
                        confirmation === 'track'
                          ? containsLockedElements
                          : !canDeleteAudio
                      }
                      onClick={confirmDeletion}
                    >
                      Confirmar eliminación
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <form
                    className="space-y-1"
                    onSubmit={(event) => {
                      event.preventDefault();

                      applyChange({
                        kind: 'rename',
                        name
                      });
                    }}
                  >
                    <label className="block space-y-1 text-xs">
                      <span>Nombre de la pista</span>

                      <input
                        type="text"
                        value={name}
                        maxLength={120}
                        className="h-7 w-full rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        onChange={(event) => {
                          setName(event.target.value);
                          setError(null);
                        }}
                      />
                    </label>

                    <div className="flex justify-end">
                      <Button type="submit" size="xs" variant="outline">
                        Aplicar nombre
                      </Button>
                    </div>
                  </form>

                  {track.type === 'AUDIO' && (
                    <label className="block space-y-1 text-xs">
                      <span>Tipo de audio</span>

                      <select
                        value={track.purpose}
                        className="h-7 w-full rounded-md border bg-background px-2 text-xs outline-none focus-visible:ring-1 focus-visible:ring-ring"
                        onChange={(event) => {
                          applyChange({
                            kind: 'set-purpose',
                            purpose: event.target
                              .value as CompositionAudioPurpose
                          });
                        }}
                      >
                        <option value="NARRATION">Narración</option>
                        <option value="MUSIC">Música</option>
                        <option value="SOUND_EFFECT">Efectos de sonido</option>
                      </select>
                    </label>
                  )}

                  <div className="border-t" />

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full justify-start gap-2"
                    onClick={() => {
                      applyChange({
                        kind: 'set-enabled',
                        enabled: !track.enabled
                      });
                    }}
                  >
                    <VisibilityIcon aria-hidden="true" className="size-4" />

                    {visibilityLabel}
                  </Button>

                  {canDeleteAudio && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                      onClick={() => {
                        setConfirmation('clip');
                        setError(null);
                      }}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Eliminar audio
                    </Button>
                  )}

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={containsLockedElements}
                    className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                    onClick={() => {
                      setConfirmation('track');
                      setError(null);
                    }}
                  >
                    <Trash2 aria-hidden="true" className="size-4" />
                    Eliminar pista
                  </Button>

                  {containsLockedElements && (
                    <p className="text-xs text-muted-foreground">
                      Desbloqueá los elementos para eliminar la pista.
                    </p>
                  )}
                </>
              )}

              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      )}
    </div>
  );
}
