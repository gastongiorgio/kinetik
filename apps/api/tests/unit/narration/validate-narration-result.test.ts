import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import type { MediaAssetScope } from '@kinetik/contracts';

import { Production } from '../../../src/productions/domain/production.js';

import { MediaAsset } from '../../../src/resources/domain/media-asset.js';

import { validateNarrationResult } from '../../../src/narration/domain/validate-narration-result.js';

import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

function setup() {
  const fixture = createNarrationResultsFixture();

  const { projectId, productionId, audioAssetId, assetFileId, speech } =
    fixture;

  const now = new Date('2026-12-22T09:00:00.000Z');

  const production = Production.create(
    {
      projectId,
      name: 'Producción de prueba',
      contentType: 'REEL'
    },
    productionId,
    now
  );

  function createAudio(
    scope: MediaAssetScope = { type: 'GLOBAL' },
    generated = true
  ) {
    const create = generated ? MediaAsset.createGenerated : MediaAsset.create;

    return create(
      { name: 'Narración', scope },
      { assetId: audioAssetId, fileId: assetFileId },
      {
        ...speech.output.audio,
        originalFileName: 'narration.wav'
      },
      now
    );
  }

  return {
    ...fixture,
    production,
    createAudio,
    asset: createAudio()
  };
}

describe('Narration result integrity', () => {
  it('accepts a valid synthesis result', () => {
    const { speech, production, asset } = setup();

    expect(validateNarrationResult(speech, production, asset)).toEqual(speech);
  });

  it('accepts subtitles from generated audio', () => {
    const { subtitles, production, asset } = setup();

    expect(validateNarrationResult(subtitles, production, asset)).toEqual(
      subtitles
    );
  });

  it('accepts subtitles from imported audio', () => {
    const { subtitles, production, createAudio } = setup();

    const imported = createAudio({ type: 'GLOBAL' }, false);

    expect(validateNarrationResult(subtitles, production, imported)).toEqual(
      subtitles
    );
  });

  it('accepts audio belonging to the project', () => {
    const { speech, projectId, production, createAudio } = setup();

    const asset = createAudio({ type: 'PROJECT', projectId });

    expect(validateNarrationResult(speech, production, asset)).toEqual(speech);
  });

  it('accepts audio belonging to the production', () => {
    const { speech, projectId, productionId, production, createAudio } =
      setup();

    const asset = createAudio({
      type: 'PRODUCTION',
      projectId,
      productionId
    });

    expect(validateNarrationResult(speech, production, asset)).toEqual(speech);
  });

  it('rejects results belonging to another production', () => {
    const { speech, production, asset } = setup();

    speech.productionId = randomUUID();

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'PRODUCTION_MISMATCH'
    );
  });

  it('rejects audio belonging to another project', () => {
    const { speech, production, createAudio } = setup();

    const asset = createAudio({
      type: 'PROJECT',
      projectId: randomUUID()
    });

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'RESOURCE_SCOPE_MISMATCH'
    );
  });

  it('rejects audio belonging to another production', () => {
    const { speech, production, projectId, createAudio } = setup();

    const asset = createAudio({
      type: 'PRODUCTION',
      projectId,
      productionId: randomUUID()
    });

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'RESOURCE_SCOPE_MISMATCH'
    );
  });

  it('rejects imported audio as a synthesis result', () => {
    const { speech, production, createAudio } = setup();

    const imported = createAudio({ type: 'GLOBAL' }, false);

    expect(() => validateNarrationResult(speech, production, imported)).toThrow(
      'INVALID_AUDIO_ORIGIN'
    );
  });
});

describe('Narration audio integrity', () => {
  it('rejects pending deletion', () => {
    const { speech, production, asset } = setup();

    const pending = asset.markDeletionPending(
      new Date('2026-12-22T11:00:00.000Z')
    );

    expect(() => validateNarrationResult(speech, production, pending)).toThrow(
      'AUDIO_UNAVAILABLE'
    );
  });

  it('rejects deleted files', () => {
    const { subtitles, production, asset } = setup();

    const deleted = asset
      .markDeletionPending(new Date('2026-12-22T11:00:00.000Z'))
      .markDeleted(new Date('2026-12-22T11:01:00.000Z'));

    expect(() =>
      validateNarrationResult(subtitles, production, deleted)
    ).toThrow('AUDIO_UNAVAILABLE');
  });

  it('rejects incorrect synthesis asset identities', () => {
    const { speech, production, asset } = setup();

    speech.audioAssetId = randomUUID();

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'AUDIO_IDENTITY_MISMATCH'
    );
  });

  it('rejects incorrect synthesis file identities', () => {
    const { speech, production, asset } = setup();

    speech.assetFileId = randomUUID();

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'AUDIO_IDENTITY_MISMATCH'
    );
  });

  it('rejects incorrect transcription asset identities', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.transcription.input.audioAssetId = randomUUID();

    expect(() => validateNarrationResult(subtitles, production, asset)).toThrow(
      'AUDIO_IDENTITY_MISMATCH'
    );
  });

  it('rejects incorrect transcription file identities', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.transcription.source.assetFileId = randomUUID();

    expect(() => validateNarrationResult(subtitles, production, asset)).toThrow(
      'AUDIO_IDENTITY_MISMATCH'
    );
  });

  it('rejects altered synthesis checksums', () => {
    const { speech, production, asset } = setup();

    speech.output.audio.checksum = 'f'.repeat(64);

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'AUDIO_CHECKSUM_MISMATCH'
    );
  });

  it('rejects altered transcription checksums', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.transcription.source.checksum = 'f'.repeat(64);

    expect(() => validateNarrationResult(subtitles, production, asset)).toThrow(
      'AUDIO_CHECKSUM_MISMATCH'
    );
  });

  it('accepts uppercase checksums', () => {
    const { speech, production, asset } = setup();

    speech.output.audio.checksum = speech.output.audio.checksum.toUpperCase();

    expect(validateNarrationResult(speech, production, asset)).toEqual(speech);
  });

  it('rejects altered synthesis size', () => {
    const { speech, production, asset } = setup();

    speech.output.audio.sizeBytes += 1;

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'AUDIO_METADATA_MISMATCH'
    );
  });

  it.each([
    { durationMs: 2000 },
    { sampleRate: 48000 },
    { channels: 2 },
    { audioCodec: 'pcm_s24le' }
  ])('rejects altered synthesis metadata %#', (changes) => {
    const { speech, production, asset } = setup();

    Object.assign(speech.output.audio.metadata, changes);

    expect(() => validateNarrationResult(speech, production, asset)).toThrow(
      'AUDIO_METADATA_MISMATCH'
    );
  });

  it('rejects inconsistent transcription duration', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.transcription.source.durationMs = 2000;

    expect(() => validateNarrationResult(subtitles, production, asset)).toThrow(
      'AUDIO_METADATA_MISMATCH'
    );
  });

  it('rejects invalid compatibility keys', () => {
    const { speech, production, asset } = setup();

    speech.compatibilityKey = 'invalid';

    expect(() => validateNarrationResult(speech, production, asset)).toThrow();
  });

  it('isolates validated results from subsequent mutations', () => {
    const { speech, production, asset } = setup();

    const validated = validateNarrationResult(speech, production, asset);
    const original = structuredClone(speech);

    speech.output.input.text = 'Modificado';

    expect(validated).toEqual(original);
  });
});

describe('Narration result edge cases', () => {
  it('rejects images as transcription sources', () => {
    const { subtitles, production, audioAssetId, assetFileId } = setup();

    const image = MediaAsset.create(
      {
        name: 'Imagen',
        scope: { type: 'GLOBAL' }
      },
      { assetId: audioAssetId, fileId: assetFileId },
      {
        originalFileName: 'image.png',
        checksum: 'b'.repeat(64),
        sizeBytes: 1024,
        metadata: {
          mediaType: 'IMAGE',
          format: 'PNG',
          width: 1080,
          height: 1920,
          hasAlpha: true
        }
      },
      new Date('2026-12-22T09:00:00.000Z')
    );

    expect(() => validateNarrationResult(subtitles, production, image)).toThrow(
      'INVALID_AUDIO_RESOURCE'
    );
  });

  it('rejects videos as synthesis resources', () => {
    const { speech, production, audioAssetId, assetFileId } = setup();

    const video = MediaAsset.create(
      {
        name: 'Video',
        scope: { type: 'GLOBAL' }
      },
      { assetId: audioAssetId, fileId: assetFileId },
      {
        originalFileName: 'video.mp4',
        checksum: 'b'.repeat(64),
        sizeBytes: 4096,
        metadata: {
          mediaType: 'VIDEO',
          format: 'MP4',
          width: 1080,
          height: 1920,
          durationMs: 1000,
          videoCodec: 'h264',
          audioCodec: 'aac'
        }
      },
      new Date('2026-12-22T09:00:00.000Z')
    );

    expect(() => validateNarrationResult(speech, production, video)).toThrow(
      'INVALID_AUDIO_RESOURCE'
    );
  });

  it('rejects production scope with a foreign project', () => {
    const { subtitles, production, productionId, createAudio } = setup();

    const asset = createAudio({
      type: 'PRODUCTION',
      projectId: randomUUID(),
      productionId
    });

    expect(() => validateNarrationResult(subtitles, production, asset)).toThrow(
      'RESOURCE_SCOPE_MISMATCH'
    );
  });

  it('accepts uppercase UUID representations', () => {
    const { speech, production, asset } = setup();

    speech.productionId = speech.productionId.toUpperCase();
    speech.audioAssetId = speech.audioAssetId.toUpperCase();
    speech.assetFileId = speech.assetFileId.toUpperCase();

    expect(validateNarrationResult(speech, production, asset)).toEqual(speech);
  });

  it('rejects altered subtitle group text', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.groups[0]!.text = 'Texto alterado';

    expect(() =>
      validateNarrationResult(subtitles, production, asset)
    ).toThrow();
  });

  it('rejects altered subtitle group boundaries', () => {
    const { subtitles, production, asset } = setup();

    subtitles.output.groups[0]!.startMs += 1;

    expect(() =>
      validateNarrationResult(subtitles, production, asset)
    ).toThrow();
  });
});
