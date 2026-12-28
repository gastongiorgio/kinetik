import { createHash, randomUUID } from 'node:crypto';
import { buffer } from 'node:stream/consumers';

import { describe, expect, it, vi } from 'vitest';

import type { VoiceProfile } from '@kinetik/contracts';

import {
  StoreNarrationAudioUseCase,
  type StoreNarrationAudioInput
} from '../../../src/narration/application/use-cases/store-narration-audio.use-case.js';

import { VoiceCatalog } from '../../../src/narration/domain/voice-catalog.js';

import { builtinVoiceProfiles } from '../../../src/narration/infrastructure/builtin-voice-profiles.js';

import type { MediaAssetsService } from '../../../src/resources/application/media-assets.service.js';

import { MediaAsset } from '../../../src/resources/domain/media-asset.js';

function setup(authorized = false) {
  const profile: VoiceProfile = structuredClone(
    builtinVoiceProfiles.find((item) => item.id === 'valentina')!
  );

  if (authorized) {
    profile.provenance.commercialUseStatus = 'AUTHORIZED';
  }

  const catalog = new VoiceCatalog([profile]);

  const audio = Buffer.from('simulated narration audio');

  const input: StoreNarrationAudioInput = {
    name: 'Narración de prueba',
    scope: { type: 'GLOBAL' },
    speech: {
      audio,
      output: {
        input: {
          text: 'Prueba de narración.',
          voiceProfile: {
            id: profile.id,
            version: profile.version
          },
          purpose: 'PRIVATE_EVALUATION'
        },
        reference: {
          id: profile.reference.id,
          checksum: profile.reference.checksum
        },
        provenance: structuredClone(profile.provenance),
        engine: {
          id: 'qwen3-tts',
          version: '0.1.1',
          model: 'test-model',
          modelRevision: 'test-revision',
          parameters: {}
        },
        audio: {
          sizeBytes: audio.length,
          checksum: createHash('sha256').update(audio).digest('hex'),
          metadata: {
            mediaType: 'AUDIO',
            format: 'WAV',
            durationMs: 7280,
            sampleRate: 24000,
            channels: 1,
            audioCodec: 'pcm_s16le'
          }
        }
      }
    }
  };

  const store = vi.fn<MediaAssetsService['storeGeneratedAudio']>();

  store.mockImplementation(async (data, name, source, expected) => {
    const received = await buffer(source);

    expect(received).toEqual(audio);

    return MediaAsset.createGenerated(
      data,
      { assetId: randomUUID(), fileId: randomUUID() },
      { ...expected, originalFileName: name },
      new Date('2026-12-22T10:00:00.000Z')
    );
  });

  const useCase = new StoreNarrationAudioUseCase(catalog, {
    storeGeneratedAudio: store
  });

  return { useCase, input, store, profile };
}

describe('StoreNarrationAudioUseCase', () => {
  it('stores synthesized speech as generated audio', async () => {
    const { useCase, input, store } = setup();

    const asset = await useCase.execute(input);
    const snapshot = asset.toSnapshot();

    expect(snapshot.originType).toBe('GENERATED');
    expect(snapshot.name).toBe(input.name);
    expect(snapshot.file.originalFileName).toBe('narration.wav');
    expect(snapshot.file.checksum).toBe(input.speech.output.audio.checksum);
    expect(store).toHaveBeenCalledOnce();
  });

  it('records verified voice provenance', async () => {
    const { useCase, input } = setup();

    const asset = await useCase.execute(input);
    const license = asset.toSnapshot().licenseInfo;

    expect(license).toContain('Valentina v2');
    expect(license).toContain('OpenBMB');
    expect(license).toContain('VoxCPM hosted demo');
    expect(license).toContain('PRIVATE_EVALUATION');
    expect(license).toContain('PENDING_VERIFICATION');
  });

  it('preserves production scope', async () => {
    const { useCase, input } = setup();

    input.scope = {
      type: 'PRODUCTION',
      projectId: randomUUID(),
      productionId: randomUUID()
    };

    const asset = await useCase.execute(input);

    expect(asset.toSnapshot().scope).toEqual(input.scope);
  });

  it('accepts uppercase reference checksums', async () => {
    const { useCase, input } = setup();

    const reference = input.speech.output.reference;
    reference.checksum = reference.checksum.toUpperCase();

    await expect(useCase.execute(input)).resolves.toBeInstanceOf(MediaAsset);
  });

  it('accepts expressly authorized commercial use', async () => {
    const { useCase, input } = setup(true);

    input.speech.output.input.purpose = 'COMMERCIAL';

    const asset = await useCase.execute(input);

    expect(asset.toSnapshot().licenseInfo).toContain('AUTHORIZED');
    expect(asset.toSnapshot().licenseInfo).toContain('COMMERCIAL');
  });
});

describe('Narration storage protection', () => {
  it('rejects forged commercial authorization', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.input.purpose = 'COMMERCIAL';
    input.speech.output.provenance.commercialUseStatus = 'AUTHORIZED';

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'VOICE_NOT_AUTHORIZED'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects altered provenance', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.provenance.source = 'Forged source';

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects altered reference identities', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.reference.id = randomUUID();

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects altered reference checksums', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.reference.checksum = 'ff'.repeat(32);

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects unavailable voice versions', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.input.voiceProfile.version = 99;

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'SOURCE_UNAVAILABLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects unknown voices', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.input.voiceProfile.id = 'unknown';

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'SOURCE_UNAVAILABLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects empty audio', async () => {
    const { useCase, input, store } = setup();

    input.speech.audio = Buffer.alloc(0);

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects inconsistent audio sizes', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.audio.sizeBytes += 1;

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('rejects invalid synthesis descriptors', async () => {
    const { useCase, input, store } = setup();

    input.speech.output.audio.checksum = 'invalid';

    await expect(useCase.execute(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(store).not.toHaveBeenCalled();
  });

  it('respects cancellation before storage', async () => {
    const { useCase, input, store } = setup();

    const controller = new AbortController();
    controller.abort();

    await expect(useCase.execute(input, controller.signal)).rejects.toBe(
      controller.signal.reason
    );

    expect(store).not.toHaveBeenCalled();
  });

  it('propagates storage failures', async () => {
    const { useCase, input, store } = setup();

    const failure = new Error('Storage failed');

    store.mockRejectedValueOnce(failure);

    await expect(useCase.execute(input)).rejects.toBe(failure);

    expect(store).toHaveBeenCalledOnce();
  });

  it('does not expose narration text in license information', async () => {
    const { useCase, input } = setup();

    const asset = await useCase.execute(input);

    expect(asset.toSnapshot().licenseInfo).not.toContain(
      input.speech.output.input.text
    );
  });
});
