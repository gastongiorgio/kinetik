import type { CompositionFrame } from '@kinetik/contracts';

import {
  resolveNativeMediaPlaybackUpdate,
  type MediaPlaybackSnapshot,
  type MediaPlaybackTarget,
  type MediaPlaybackUpdate
} from './composition-media-playback';

export type VideoPlaybackTarget = MediaPlaybackTarget;
export type VideoPlaybackSnapshot = MediaPlaybackSnapshot;
export type VideoPlaybackUpdate = MediaPlaybackUpdate;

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

/**
 * El video conserva el ultimo fotograma cuando se agota su fuente.
 */
export function resolveVideoPlaybackUpdate(
  target: VideoPlaybackTarget,
  video: VideoPlaybackSnapshot
): VideoPlaybackUpdate {
  return resolveNativeMediaPlaybackUpdate(target, video, 'hold-last-frame');
}
