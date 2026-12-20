import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type {
  CompositionDocument,
  CompositionFrame,
  MediaAsset
} from '@kinetik/contracts';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

import {
  createCompositionAudioController,
  type CompositionAudioController
} from './composition-audio-controller';
import {
  createCompositionAudioMixer,
  type CompositionAudioMixer
} from './composition-audio-mixer';
import {
  createCompositionAudioPlaybackTargets,
  type AudioPlaybackTarget
} from './composition-audio-playback';

import type { CompositionVideoAudioAccess } from './composition-video-audio';

const AUDIO_ACTIVATION_ERROR = 'No se pudo activar la reproducción de audio.';

interface AudioRuntime {
  mixer: CompositionAudioMixer;
  controller: CompositionAudioController;
  requested: boolean;
}

function resolveSources(
  composition: CompositionDocument,
  assets: readonly MediaAsset[],
  targets: ReadonlyMap<string, AudioPlaybackTarget>
): ReadonlyMap<string, string> {
  const sources = new Map<string, string>();

  for (const { resourceId } of targets.values()) {
    if (sources.has(resourceId)) {
      continue;
    }

    const resource = composition.resources.find(
      (candidate) =>
        candidate.id.toLowerCase() === resourceId.toLowerCase() &&
        candidate.mediaType === 'AUDIO'
    );

    if (!resource?.assetFileId) {
      continue;
    }

    const fileId = resource.assetFileId.toLowerCase();
    const asset = assets.find(
      (candidate) =>
        candidate.file.id.toLowerCase() === fileId &&
        candidate.file.checksum.toLowerCase() ===
          resource.checksum.toLowerCase() &&
        candidate.file.metadata.mediaType === 'AUDIO' &&
        candidate.file.availability === 'AVAILABLE'
    );

    if (asset) {
      sources.set(resourceId, getMediaAssetContentUrl(asset.id));
    }
  }

  return sources;
}

interface CompositionAudioPlaybackOptions {
  productionId: string;
  composition: CompositionDocument;
  assets: readonly MediaAsset[];
  frame: CompositionFrame | null;
  isPlaying: boolean;
}

/**
 * Mantiene las sesiones fuera de las superficies visuales del editor.
 * El contexto de audio se activa desde la interacción de reproducción.
 */
export function useCompositionAudioPlayback({
  productionId,
  composition,
  assets,
  frame,
  isPlaying
}: CompositionAudioPlaybackOptions) {
  const runtimeRef = useRef<AudioRuntime | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasAudio =
    composition.mode === 'TEMPORAL' &&
    (composition.tracks.some(
      (track) =>
        track.type === 'AUDIO' && track.enabled && track.items.length > 0
    ) ||
      composition.resources.some((resource) => {
        if (resource.mediaType !== 'VIDEO' || !resource.assetFileId) {
          return false;
        }

        const asset = assets.find(
          (candidate) =>
            candidate.file.id.toLowerCase() ===
              resource.assetFileId?.toLowerCase() &&
            candidate.file.checksum.toLowerCase() ===
              resource.checksum.toLowerCase()
        );

        // Si todavía no llegó el recurso, reservar la activación del contexto.
        return (
          !asset ||
          (asset.file.metadata.mediaType === 'VIDEO' &&
            asset.file.metadata.audioCodec !== null)
        );
      }));

  useEffect(() => {
    const mixer = createCompositionAudioMixer();
    const controller = createCompositionAudioController(mixer, {
      onFailure: (_clipId, failure) => {
        if (failure !== null) {
          setError('No se pudo reproducir uno de los recursos de audio.');
        }
      }
    });
    const runtime = { mixer, controller, requested: false };

    runtimeRef.current = runtime;

    return () => {
      runtimeRef.current = null;
      controller.dispose();
      void mixer.dispose();
    };
  }, [productionId]);

  useEffect(() => {
    const runtime = runtimeRef.current;

    if (!runtime?.requested) {
      return;
    }

    const targets = createCompositionAudioPlaybackTargets(frame, isPlaying);

    runtime.controller.update(
      targets,
      resolveSources(composition, assets, targets)
    );
  }, [productionId, composition, assets, frame, isPlaying]);

  const activate = useCallback(() => {
    const runtime = runtimeRef.current;

    if (!runtime || !hasAudio) {
      return;
    }

    runtime.requested = true;

    // No diferir la activación a un efecto: conserva el gesto del usuario.
    void runtime.mixer.resume().then((running) => {
      if (runtimeRef.current !== runtime) {
        return;
      }

      if (!running) {
        setError(AUDIO_ACTIVATION_ERROR);
      } else {
        setError((current) =>
          current === AUDIO_ACTIVATION_ERROR ? null : current
        );
      }
    });
  }, [hasAudio]);

  const videoAudio = useMemo<CompositionVideoAudioAccess>(
    () => ({
      getMixer: () => runtimeRef.current?.mixer ?? null,
      onFailure: () =>
        setError('No se pudo reproducir el audio original de un video.')
    }),
    []
  );

  return { activate, videoAudio, error, dismissError: () => setError(null) };
}
