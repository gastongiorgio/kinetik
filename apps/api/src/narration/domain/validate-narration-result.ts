import { isDeepStrictEqual } from 'node:util';

import {
  narrationResultSchema,
  type NarrationResult
} from '@kinetik/contracts';

import type { Production } from '../../productions/domain/production.js';

import type { MediaAsset } from '../../resources/domain/media-asset.js';

export type NarrationResultIntegrityErrorCode =
  | 'PRODUCTION_MISMATCH'
  | 'RESOURCE_SCOPE_MISMATCH'
  | 'AUDIO_UNAVAILABLE'
  | 'INVALID_AUDIO_RESOURCE'
  | 'AUDIO_IDENTITY_MISMATCH'
  | 'AUDIO_CHECKSUM_MISMATCH'
  | 'AUDIO_METADATA_MISMATCH'
  | 'INVALID_AUDIO_ORIGIN';

export class NarrationResultIntegrityError extends Error {
  constructor(public readonly code: NarrationResultIntegrityErrorCode) {
    super(code);
    this.name = 'NarrationResultIntegrityError';
  }
}

export function requireNarrationAudio(
  production: Production,
  asset: MediaAsset
) {
  const current = production.toSnapshot();
  const resource = asset.toSnapshot();
  const { file, scope } = resource;
  if (
    (scope.type !== 'GLOBAL' &&
      scope.projectId.toLowerCase() !== current.projectId.toLowerCase()) ||
    (scope.type === 'PRODUCTION' &&
      scope.productionId.toLowerCase() !== current.id.toLowerCase())
  ) {
    throw new NarrationResultIntegrityError('RESOURCE_SCOPE_MISMATCH');
  }

  if (file.availability !== 'AVAILABLE') {
    throw new NarrationResultIntegrityError('AUDIO_UNAVAILABLE');
  }

  if (file.metadata.mediaType !== 'AUDIO') {
    throw new NarrationResultIntegrityError('INVALID_AUDIO_RESOURCE');
  }

  return { resource, file, durationMs: file.metadata.durationMs };
}

export function validateNarrationResult(
  result: NarrationResult,
  production: Production,
  asset: MediaAsset
): NarrationResult {
  const validated = narrationResultSchema.parse(result);

  const current = production.toSnapshot();

  if (validated.productionId.toLowerCase() !== current.id.toLowerCase()) {
    throw new NarrationResultIntegrityError('PRODUCTION_MISMATCH');
  }

  const { resource, file, durationMs } = requireNarrationAudio(
    production,
    asset
  );
  const synthesis = validated.kind === 'SPEECH_SYNTHESIS';

  const audioAssetId = synthesis
    ? validated.audioAssetId
    : validated.output.transcription.input.audioAssetId;

  const assetFileId = synthesis
    ? validated.assetFileId
    : validated.output.transcription.source.assetFileId;

  const checksum = synthesis
    ? validated.output.audio.checksum
    : validated.output.transcription.source.checksum;

  if (
    audioAssetId.toLowerCase() !== resource.id.toLowerCase() ||
    assetFileId.toLowerCase() !== file.id.toLowerCase()
  ) {
    throw new NarrationResultIntegrityError('AUDIO_IDENTITY_MISMATCH');
  }

  if (checksum.toLowerCase() !== file.checksum.toLowerCase()) {
    throw new NarrationResultIntegrityError('AUDIO_CHECKSUM_MISMATCH');
  }

  if (synthesis) {
    if (resource.originType !== 'GENERATED') {
      throw new NarrationResultIntegrityError('INVALID_AUDIO_ORIGIN');
    }

    if (
      validated.output.audio.sizeBytes !== file.sizeBytes ||
      !isDeepStrictEqual(validated.output.audio.metadata, file.metadata)
    ) {
      throw new NarrationResultIntegrityError('AUDIO_METADATA_MISMATCH');
    }
  } else if (validated.output.transcription.source.durationMs !== durationMs) {
    throw new NarrationResultIntegrityError('AUDIO_METADATA_MISMATCH');
  }

  return validated;
}
