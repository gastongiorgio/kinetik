import { createHash } from 'node:crypto';

import type { SpeechSynthesisInput, VoiceProfile } from '@kinetik/contracts';

import { describe, expect, it, vi } from 'vitest';

import { SpeechSynthesisError } from '../../../src/narration/application/ports/speech-synthesizer.js';
import { VoiceCatalog } from '../../../src/narration/domain/voice-catalog.js';
import type { QwenRuntime } from '../../../src/narration/infrastructure/qwen/qwen-runtime.js';
import { QwenSpeechSynthesizer } from '../../../src/narration/infrastructure/qwen/qwen-speech-synthesizer.js';

const reference = Buffer.from('isolated-reference');
const generated = Buffer.from('simulated-runtime-output');

function checksum(value: Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}

const input: SpeechSynthesisInput = {
  text: 'Hola, esta es una prueba de narracion.',
  voiceProfile: {
    id: 'example',
    version: 1
  },
  purpose: 'PRIVATE_EVALUATION'
};

const profile: VoiceProfile = {
  ...input.voiceProfile,
  name: 'Example',
  gender: 'UNSPECIFIED',
  locale: 'es-419',
  reference: {
    id: '550e8400-e29b-41d4-a716-446655440000',
    checksum: checksum(reference),
    transcript: 'Referencia vocal.'
  },
  provenance: {
    type: 'SYNTHETIC',
    provider: 'Test',
    source: 'Isolated fixture',
    privateEvaluationAllowed: true,
    commercialUseStatus: 'PENDING_VERIFICATION'
  }
};

function response() {
  return {
    ok: true,
    engine: {
      id: 'qwen3-tts',
      version: '0.1.1',
      model: 'Qwen/Qwen3-TTS-12Hz-0.6B-Base',
      modelRevision: '5d83992436eae1d760afd27aff78a71d676296fc',
      parameters: {
        device: 'cpu',
        threads: 8,
        seed: 42
      }
    },
    audio: {
      checksum: checksum(generated),
      sizeBytes: generated.length,
      metadata: {
        mediaType: 'AUDIO',
        format: 'WAV',
        audioCodec: 'pcm_s16le',
        sampleRate: 24000,
        channels: 1,
        durationMs: 1000
      }
    }
  };
}

function setup(voice: VoiceProfile = profile) {
  const catalog = new VoiceCatalog([voice]);

  const resolve = vi.fn(
    async (
      identity: SpeechSynthesisInput['voiceProfile'],
      purpose: SpeechSynthesisInput['purpose']
    ) => ({
      profile: catalog.resolve(identity, purpose),
      audio: reference
    })
  );

  const execute = vi.fn<QwenRuntime['execute']>();

  execute.mockResolvedValue({
    response: response(),
    audio: generated
  });

  const synthesizer = new QwenSpeechSynthesizer({ resolve }, { execute });

  return { synthesizer, resolve, execute };
}

describe('QwenSpeechSynthesizer', () => {
  it('inspects the authorized reference and installed engine without synthesis', async () => {
    const { resolve, execute } = setup();
    const describe = vi
      .fn()
      .mockResolvedValue({ ok: true, engine: response().engine });
    const adapter = new QwenSpeechSynthesizer(
      { resolve },
      { describe, execute }
    );
    const result = await adapter.describe(input);
    expect(result.engine).toEqual(response().engine);
    expect(result.reference).toEqual({
      id: profile.reference.id,
      checksum: profile.reference.checksum
    });
    expect(execute).not.toHaveBeenCalled();
    await expect(
      adapter.describe({ ...input, purpose: 'COMMERCIAL' })
    ).rejects.toThrow('VOICE_NOT_AUTHORIZED');
    expect(describe).toHaveBeenCalledOnce();
  });
  it('refuses an unexpected model revision', async () => {
    const { resolve, execute } = setup();
    const adapter = new QwenSpeechSynthesizer(
      { resolve },
      {
        execute,
        describe: async () => ({
          ok: true,
          engine: { ...response().engine, modelRevision: 'other' }
        })
      }
    );
    await expect(adapter.describe(input)).rejects.toThrow(
      'RESULT_INCOMPATIBLE'
    );
  });
  it('returns validated speech and provenance', async () => {
    const { synthesizer } = setup();

    const result = await synthesizer.synthesize(input);

    expect(result.audio).toEqual(generated);
    expect(result.output.input).toEqual(input);
    expect(result.output.provenance).toEqual(profile.provenance);
    expect(result.output.audio.checksum).toBe(checksum(generated));
    expect(result.output.engine.id).toBe('qwen3-tts');
  });

  it('sends only the required runtime fields', async () => {
    const { synthesizer, execute } = setup();

    await synthesizer.synthesize(input);

    expect(execute).toHaveBeenCalledWith(
      {
        text: input.text,
        transcript: profile.reference.transcript,
        referenceBase64: reference.toString('base64'),
        checksum: profile.reference.checksum
      },
      undefined
    );
  });

  it('keeps reference audio and transcript outside the result contract', async () => {
    const { synthesizer } = setup();

    const { output } = await synthesizer.synthesize(input);

    expect(output.reference).toEqual({
      id: profile.reference.id,
      checksum: profile.reference.checksum
    });
  });

  it('rejects empty narration before resolving a voice', async () => {
    const { synthesizer, resolve, execute } = setup();

    await expect(
      synthesizer.synthesize({ ...input, text: '   ' })
    ).rejects.toThrow();

    expect(resolve).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects unauthorized commercial synthesis before execution', async () => {
    const { synthesizer, execute } = setup();

    await expect(
      synthesizer.synthesize({ ...input, purpose: 'COMMERCIAL' })
    ).rejects.toMatchObject({ code: 'VOICE_NOT_AUTHORIZED' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('allows authorized commercial synthesis', async () => {
    const { synthesizer } = setup({
      ...profile,
      provenance: {
        ...profile.provenance,
        commercialUseStatus: 'AUTHORIZED'
      }
    });

    const result = await synthesizer.synthesize({
      ...input,
      purpose: 'COMMERCIAL'
    });

    expect(result.output.input.purpose).toBe('COMMERCIAL');
  });

  it('rejects unavailable voice versions', async () => {
    const { synthesizer, execute } = setup();

    await expect(
      synthesizer.synthesize({
        ...input,
        voiceProfile: { ...input.voiceProfile, version: 2 }
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects corrupted sources before execution', async () => {
    const { synthesizer, resolve, execute } = setup();

    resolve.mockRejectedValue(new Error('VOICE_REFERENCE_INTEGRITY_FAILED'));

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'SOURCE_UNAVAILABLE'
    });

    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects unexpected runtime responses', async () => {
    const { synthesizer, execute } = setup();

    execute.mockResolvedValue({
      response: { ok: true },
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('rejects unexpected response fields', async () => {
    const { synthesizer, execute } = setup();

    execute.mockResolvedValue({
      response: { ...response(), path: 'private-path' },
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it.each([
    ['id', 'unknown-engine'],
    ['model', 'unknown-model'],
    ['modelRevision', 'unknown-revision']
  ] as const)('rejects unexpected engine %s', async (field, value) => {
    const { synthesizer, execute } = setup();
    const result = response();

    result.engine[field] = value;

    execute.mockResolvedValue({
      response: result,
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it.each([
    { format: 'MP3' },
    { channels: 2 },
    { sampleRate: 44100 },
    { audioCodec: 'pcm_f32le' },
    { durationMs: 0 }
  ])('rejects incompatible audio metadata %o', async (metadata) => {
    const { synthesizer, execute } = setup();
    const result = response();

    Object.assign(result.audio.metadata, metadata);

    execute.mockResolvedValue({
      response: result,
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('rejects mismatched audio checksums', async () => {
    const { synthesizer, execute } = setup();
    const result = response();

    result.audio.checksum = '0'.repeat(64);

    execute.mockResolvedValue({
      response: result,
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('rejects mismatched audio sizes', async () => {
    const { synthesizer, execute } = setup();
    const result = response();

    result.audio.sizeBytes += 1;

    execute.mockResolvedValue({
      response: result,
      audio: generated
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('rejects empty audio', async () => {
    const { synthesizer, execute } = setup();

    execute.mockResolvedValue({
      response: response(),
      audio: Buffer.alloc(0)
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('preserves controlled runtime errors', async () => {
    const { synthesizer, execute } = setup();

    execute.mockRejectedValue(new SpeechSynthesisError('TIMEOUT'));

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'TIMEOUT'
    });
  });

  it('maps unexpected engine failures', async () => {
    const { synthesizer, execute } = setup();

    execute.mockRejectedValue(new Error('Unexpected failure'));

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'ENGINE_FAILED'
    });
  });

  it('does not start cancelled operations', async () => {
    const { synthesizer, resolve, execute } = setup();
    const controller = new AbortController();

    controller.abort();

    await expect(
      synthesizer.synthesize(input, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(resolve).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('forwards the cancellation signal', async () => {
    const { synthesizer, execute } = setup();
    const controller = new AbortController();

    await synthesizer.synthesize(input, controller.signal);

    expect(execute.mock.calls[0][1]).toBe(controller.signal);
  });

  it('discards results received after cancellation', async () => {
    const { synthesizer, execute } = setup();
    const controller = new AbortController();

    execute.mockImplementation(async () => {
      controller.abort();

      return {
        response: response(),
        audio: generated
      };
    });

    await expect(
      synthesizer.synthesize(input, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });
  });
});
