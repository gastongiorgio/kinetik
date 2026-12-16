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
