import {
  compositionAudioGainSchema,
  type CompositionFrame
} from '@kinetik/contracts';

import {
  resolveNativeMediaPlaybackUpdate,
  type MediaPlaybackSnapshot,
  type MediaPlaybackTarget,
  type MediaPlaybackUpdate
} from './composition-media-playback';

export interface AudioPlaybackTarget extends MediaPlaybackTarget {
  readonly resourceId: string;
  readonly gain: number;
}

export type AudioPlaybackSnapshot = MediaPlaybackSnapshot;
export type AudioPlaybackUpdate = MediaPlaybackUpdate;

/**
 * Conserva la ganancia del contrato, incluso cuando supera la unidad.
 * Los valores invalidos producen silencio.
 */
export function resolveAudioPlaybackGain(gain: number): number {
  const result = compositionAudioGainSchema.safeParse(gain);
  return result.success ? result.data : 0;
}

/**
 * Cada clip activo tiene su propia sesion, incluso si comparte recurso.
 * Los intervalos y recortes ya fueron resueltos por el evaluador.
 */
export function createCompositionAudioPlaybackTargets(
  frame: CompositionFrame | null,
  isPlaying: boolean
): ReadonlyMap<string, AudioPlaybackTarget> {
  return new Map(
    frame?.audioClips.map(
      ({ clip, sourceTimeMs }) =>
        [
          clip.id,
          {
            resourceId: clip.resourceId,
            sourceTimeMs,
            gain: resolveAudioPlaybackGain(clip.gain),
            isPlaying
          }
        ] as const
    ) ?? []
  );
}

/**
 * El audio se detiene al agotar la fuente o perder su objetivo activo.
 * Si necesita posicionarse antes de comenzar, espera el fin del seek.
 */
export function resolveAudioPlaybackUpdate(
  target: AudioPlaybackTarget | null,
  audio: AudioPlaybackSnapshot
): AudioPlaybackUpdate {
  const update = resolveNativeMediaPlaybackUpdate(target, audio, 'stop');

  if (
    update.action === 'play' &&
    (audio.seeking || update.seekToSeconds !== null)
  ) {
    return { ...update, action: null };
  }

  return update;
}
