import { createContext } from 'react';

import { resolveAudioPlaybackGain } from './composition-audio-playback';
import type {
  CompositionAudioConnection,
  CompositionAudioMixer
} from './composition-audio-mixer';

export interface CompositionVideoAudioAccess {
  getMixer: () => CompositionAudioMixer | null;
  onFailure: () => void;
}

export const CompositionVideoAudioContext =
  createContext<CompositionVideoAudioAccess | null>(null);

/**
 * Conecta el elemento de video existente al mezclador compartido.
 * Conserva el silencio si no existe una conexión válida.
 */
export function createCompositionVideoAudioSession(
  video: HTMLVideoElement,
  access: CompositionVideoAudioAccess | null
) {
  let connection: CompositionAudioConnection | null = null;
  let failed = false;
  let disposed = false;

  function silence() {
    video.muted = true;

    if (connection && !connection.setGain(0)) {
      connection.dispose();
      connection = null;
    }
  }

  return {
    update(gain: number) {
      if (disposed) {
        return;
      }

      const desiredGain = resolveAudioPlaybackGain(gain);

      if (access === null || desiredGain === 0) {
        silence();
        failed = false;
        return;
      }

      const mixer = access.getMixer();

      if (!mixer?.isRunning()) {
        silence();
        return;
      }

      if (failed) {
        return;
      }

      connection ??= mixer.connect(video);

      if (!connection || !connection.setGain(desiredGain)) {
        silence();
        connection?.dispose();
        connection = null;
        failed = true;
        access.onFailure();
        return;
      }

      video.muted = false;
    },
    dispose() {
      if (disposed) {
        return;
      }

      disposed = true;
      silence();
      connection?.dispose();
      connection = null;
    }
  };
}
