import {
  mediaAssetSchema,
  temporalCompositionDocumentSchema,
  type CompositionAudioClip,
  type CompositionAudioPurpose,
  type CompositionAudioResource,
  type CompositionDocument,
  type MediaAsset,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { canAccessMediaAsset } from './create-media-insertion';
import { getTotalDurationMs } from './editor-time';
import type { LayerTimingBounds } from './editor-layer-timing';

export type AudioTrackUpdateResult =
  | {
      ok: true;
      composition: TemporalCompositionDocument;
    }
  | {
      ok: false;
      message: string;
    };

export interface AudioInsertionInput {
  asset: MediaAsset;
  projectId: string;
  productionId: string;
  trackId: string;
  clipId: string;
  resourceId: string;
  purpose: CompositionAudioPurpose;
  startMs: number;
}

const audioTrackNames: Record<CompositionAudioPurpose, string> = {
  NARRATION: 'Narración',
  MUSIC: 'Música',
  SOUND_EFFECT: 'Efectos de sonido'
};

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

export function canInsertAudioAsset(
  asset: MediaAsset,
  mode: CompositionDocument['mode'],
  projectId: string,
  productionId: string
): boolean {
  const metadata = asset.file.metadata;

  return (
    mode === 'TEMPORAL' &&
    metadata.mediaType === 'AUDIO' &&
    typeof metadata.durationMs === 'number' &&
    Number.isSafeInteger(metadata.durationMs) &&
    metadata.durationMs > 0 &&
    canAccessMediaAsset(asset, projectId, productionId)
  );
}

export function insertAudioClip(
  composition: CompositionDocument,
  input: AudioInsertionInput
): AudioTrackUpdateResult {
  if (composition.mode !== 'TEMPORAL') {
    return {
      ok: false,
      message: 'Este contenido no admite pistas de audio.'
    };
  }

  const parsedAsset = mediaAssetSchema.safeParse(input.asset);

  if (
    !parsedAsset.success ||
    !canInsertAudioAsset(
      parsedAsset.data,
      composition.mode,
      input.projectId,
      input.productionId
    )
  ) {
    return {
      ok: false,
      message: 'El recurso de audio no está disponible.'
    };
  }

  const asset = parsedAsset.data;
  const metadata = asset.file.metadata;

  if (metadata.mediaType !== 'AUDIO' || metadata.durationMs === null) {
    return {
      ok: false,
      message: 'No se conoce la duración del audio.'
    };
  }

  const totalDurationMs = getTotalDurationMs(composition.scenes);

  const { startMs } = input;

  if (
    !Number.isSafeInteger(startMs) ||
    startMs < 0 ||
    startMs >= totalDurationMs
  ) {
    return {
      ok: false,
      message: 'El inicio del audio debe estar dentro del contenido.'
    };
  }

  const durationMs = Math.min(metadata.durationMs, totalDurationMs - startMs);

  const existingResource = composition.resources.find(
    (resource): resource is CompositionAudioResource =>
      resource.mediaType === 'AUDIO' &&
      resource.assetFileId !== null &&
      sameId(resource.assetFileId, asset.file.id) &&
      resource.checksum.toLowerCase() === asset.file.checksum.toLowerCase() &&
      resource.durationMs === metadata.durationMs
  );

  const resource: CompositionAudioResource = existingResource ?? {
    id: input.resourceId,
    assetFileId: asset.file.id,
    name: asset.name,
    checksum: asset.file.checksum,
    mediaType: 'AUDIO',
    durationMs: metadata.durationMs
  };

  const clip: CompositionAudioClip = {
    id: input.clipId,
    resourceId: resource.id,
    startMs,
    durationMs,
    sourceStartMs: 0,
    gain: 1
  };

  const endMs = startMs + durationMs;

  const target = composition.tracks.find(
    (track) =>
      track.type === 'AUDIO' &&
      track.enabled &&
      track.purpose === input.purpose &&
      track.items.every(
        (item) =>
          item.startMs >= endMs || item.startMs + item.durationMs <= startMs
      )
  );

  const tracks = target
    ? composition.tracks.map((track) =>
        track.type === 'AUDIO' && sameId(track.id, target.id)
          ? {
              ...track,
              items: [...track.items, clip].sort(
                (first, second) => first.startMs - second.startMs
              )
            }
          : track
      )
    : [
        ...composition.tracks,
        {
          id: input.trackId,
          name: audioTrackNames[input.purpose],
          enabled: true,
          type: 'AUDIO' as const,
          purpose: input.purpose,
          items: [clip]
        }
      ];

  const result = temporalCompositionDocumentSchema.safeParse({
    ...composition,
    resources: existingResource
      ? composition.resources
      : [...composition.resources, resource],
    tracks
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El audio no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export function removeAudioClip(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
): AudioTrackUpdateResult {
  if (composition.mode !== 'TEMPORAL') {
    return {
      ok: false,
      message: 'Este contenido no admite pistas de audio.'
    };
  }

  const track = composition.tracks.find((candidate) =>
    sameId(candidate.id, trackId)
  );

  if (
    !track ||
    track.type !== 'AUDIO' ||
    !track.items.some((clip) => sameId(clip.id, clipId))
  ) {
    return {
      ok: false,
      message: 'El elemento de audio no existe.'
    };
  }

  const remainingItems = track.items.filter((clip) => !sameId(clip.id, clipId));

  const tracks =
    remainingItems.length === 0
      ? composition.tracks.filter((candidate) => !sameId(candidate.id, trackId))
      : composition.tracks.map((candidate) =>
          sameId(candidate.id, trackId)
            ? {
                ...track,
                items: remainingItems
              }
            : candidate
        );

  const result = temporalCompositionDocumentSchema.safeParse({
    ...composition,
    tracks
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'No se pudo eliminar el elemento de audio.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export type AudioClipDestination =
  | {
      kind: 'existing';
      trackId: string;
    }
  | {
      kind: 'new';
      trackId: string;
      referenceTrackId: string;
      placement: 'above' | 'below';
    };

function getAudioMoveContext(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
) {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  const track = composition.tracks.find((candidate) =>
    sameId(candidate.id, trackId)
  );

  if (!track || track.type !== 'AUDIO' || !track.enabled) {
    return null;
  }

  const clip = track.items.find((candidate) => sameId(candidate.id, clipId));

  if (!clip) {
    return null;
  }

  return {
    composition,
    track,
    clip,
    totalDurationMs: getTotalDurationMs(composition.scenes)
  };
}

export function getAudioClipMoveBounds(
  composition: CompositionDocument,
  trackId: string,
  clipId: string
): LayerTimingBounds | null {
  const context = getAudioMoveContext(composition, trackId, clipId);

  if (!context) {
    return null;
  }

  const { track, clip, totalDurationMs } = context;

  const endMs = clip.startMs + clip.durationMs;

  let minMs = 0;

  let maxMs = totalDurationMs - clip.durationMs;

  for (const item of track.items) {
    if (sameId(item.id, clip.id)) {
      continue;
    }

    const itemEndMs = item.startMs + item.durationMs;

    if (itemEndMs <= clip.startMs) {
      minMs = Math.max(minMs, itemEndMs);
    } else if (item.startMs >= endMs) {
      maxMs = Math.min(maxMs, item.startMs - clip.durationMs);
    } else {
      return null;
    }
  }

  if (minMs > maxMs) {
    return null;
  }

  return {
    minMs,
    maxMs,
    currentMs: clip.startMs
  };
}

export function relocateAudioClip(
  composition: CompositionDocument,
  sourceTrackId: string,
  clipId: string,
  destination: AudioClipDestination,
  startMs: number
): AudioTrackUpdateResult {
  const context = getAudioMoveContext(composition, sourceTrackId, clipId);

  if (!context) {
    return {
      ok: false,
      message: 'El audio no admite desplazamientos.'
    };
  }

  const { track, clip, totalDurationMs } = context;

  if (
    !Number.isSafeInteger(startMs) ||
    startMs < 0 ||
    startMs > totalDurationMs - clip.durationMs
  ) {
    return {
      ok: false,
      message: 'La posición debe permanecer dentro del contenido.'
    };
  }

  const sameTrack =
    destination.kind === 'existing' && sameId(destination.trackId, track.id);

  const currentTracks = context.composition.tracks;

  if (sameTrack) {
    const bounds = getAudioClipMoveBounds(composition, sourceTrackId, clipId);

    if (!bounds || startMs < bounds.minMs || startMs > bounds.maxMs) {
      return {
        ok: false,
        message: 'La posición supera el espacio disponible de la pista.'
      };
    }

    if (startMs === clip.startMs) {
      return {
        ok: true,
        composition: context.composition
      };
    }
  }

  const nextClip: CompositionAudioClip = {
    ...clip,
    startMs
  };

  const endMs = startMs + clip.durationMs;

  if (destination.kind === 'existing' && !sameTrack) {
    const target = currentTracks.find((candidate) =>
      sameId(candidate.id, destination.trackId)
    );

    if (
      !target ||
      target.type !== 'AUDIO' ||
      !target.enabled ||
      target.purpose !== track.purpose
    ) {
      return {
        ok: false,
        message: 'La pista de destino no es compatible.'
      };
    }

    const overlaps = target.items.some(
      (item) => item.startMs < endMs && item.startMs + item.durationMs > startMs
    );

    if (overlaps) {
      return {
        ok: false,
        message: 'El intervalo está ocupado por otro audio.'
      };
    }
  }

  const tracks = currentTracks.map((candidate) => {
    if (candidate.type !== 'AUDIO') {
      return candidate;
    }

    const isSource = sameId(candidate.id, track.id);

    const isTarget =
      destination.kind === 'existing' &&
      sameId(candidate.id, destination.trackId);

    if (!isSource && !isTarget) {
      return candidate;
    }

    let items = candidate.items;

    if (isSource) {
      items = items.filter((item) => !sameId(item.id, clipId));
    }

    if (isTarget) {
      items = [...items, nextClip].sort(
        (first, second) => first.startMs - second.startMs
      );
    }

    return {
      ...candidate,
      items
    };
  });

  if (destination.kind === 'new') {
    if (
      currentTracks.some((candidate) =>
        sameId(candidate.id, destination.trackId)
      )
    ) {
      return {
        ok: false,
        message: 'La nueva pista ya existe.'
      };
    }

    const referenceIndex = tracks.findIndex(
      (candidate) =>
        candidate.type === 'AUDIO' &&
        sameId(candidate.id, destination.referenceTrackId)
    );

    if (referenceIndex === -1) {
      return {
        ok: false,
        message: 'La pista de referencia no existe.'
      };
    }

    const insertionIndex =
      destination.placement === 'above' ? referenceIndex : referenceIndex + 1;

    tracks.splice(insertionIndex, 0, {
      id: destination.trackId,
      type: 'AUDIO',
      purpose: track.purpose,
      enabled: true,
      name: audioTrackNames[track.purpose],
      items: [nextClip]
    });
  }

  const result = temporalCompositionDocumentSchema.safeParse({
    ...context.composition,
    tracks: tracks.filter(
      (candidate) =>
        candidate.type !== 'AUDIO' ||
        !sameId(candidate.id, track.id) ||
        candidate.items.length > 0
    )
  });

  if (!result.success) {
    return {
      ok: false,
      message: 'El traslado no es compatible con la composición.'
    };
  }

  return {
    ok: true,
    composition: result.data
  };
}

export function moveAudioClip(
  composition: CompositionDocument,
  trackId: string,
  clipId: string,
  startMs: number
): AudioTrackUpdateResult {
  return relocateAudioClip(
    composition,
    trackId,
    clipId,
    {
      kind: 'existing',
      trackId
    },
    startMs
  );
}
