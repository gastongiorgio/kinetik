import { createHash } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import { TranscriptionError } from '../../../src/narration/application/ports/audio-transcriber.js';

import { WhisperAudioTranscriber } from '../../../src/narration/infrastructure/whisper/whisper-audio-transcriber.js';

import {
  WHISPER_MODEL_CHECKSUM,
  type WhisperRuntime
} from '../../../src/narration/infrastructure/whisper/whisper-runtime.js';

const audio = Buffer.from('isolated-audio');

const input = {
  audioAssetId: '550e8400-e29b-41d4-a716-446655440000'
};

const source = {
  audioAssetId: input.audioAssetId,
  audio,
  source: {
    assetFileId: '550e8400-e29b-41d4-a716-446655440001',
    checksum: createHash('sha256').update(audio).digest('hex'),
    durationMs: 1000
  }
};

function response() {
  return {
    version: '1.9.6',
    modelChecksum: WHISPER_MODEL_CHECKSUM,
    threads: 8,
    dtwEnabled: true,
    rawOutput: {
      model: {
        type: 'small',
        multilingual: true
      },
      params: {
        language: 'es',
        translate: false
      },
      result: {
        language: 'es'
      },
      transcription: [
        {
          text: 'Hola',
          offsets: { from: 0, to: 1000 },
          tokens: [{ id: 1, text: 'Hola', t_dtw: 10 }]
        }
      ]
    }
  };
}

function setup() {
  const execute = vi.fn<WhisperRuntime['execute']>();

  execute.mockResolvedValue(response());

  const transcriber = new WhisperAudioTranscriber({ execute });

  return { transcriber, execute };
}

describe('WhisperAudioTranscriber input', () => {
  it('uses the same configuration before and after transcription', async () => {
    const { execute } = setup();
    const adapter = new WhisperAudioTranscriber({
      execute,
      describe: async () => response()
    });
    const engine = await adapter.describe(input);
    expect(execute).not.toHaveBeenCalled();
    expect((await adapter.transcribe(input, source)).engine).toEqual(engine);
    expect(
      (await adapter.describe({ ...input, method: 'CONVENTIONAL' })).parameters
        .dtw
    ).toBe(false);
  });
  it('defaults to Spanish and DTW', async () => {
    const { transcriber, execute } = setup();

    const result = await transcriber.transcribe(input, source);

    expect(execute).toHaveBeenCalledWith(
      {
        audio,
        language: 'es',
        method: 'DTW'
      },
      undefined
    );

    expect(result.text).toBe('Hola');
    expect(result.input.method).toBe('DTW');
    expect(result.engine.id).toBe('whisper.cpp');
    expect(result.source).toEqual(source.source);
    expect(result.words[0].startMs).toBe(100);
  });

  it('supports conventional transcription', async () => {
    const { transcriber, execute } = setup();

    execute.mockResolvedValue({
      ...response(),
      dtwEnabled: false
    });

    const result = await transcriber.transcribe(
      {
        ...input,
        method: 'CONVENTIONAL'
      },
      source
    );

    expect(result.input.method).toBe('CONVENTIONAL');
    expect(result.words[0].startMs).toBe(0);
  });

  it('rejects mismatched audio identities', async () => {
    const { transcriber, execute } = setup();

    await expect(
      transcriber.transcribe(input, {
        ...source,
        audioAssetId: '550e8400-e29b-41d4-a716-446655440002'
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects empty audio', async () => {
    const { transcriber, execute } = setup();

    await expect(
      transcriber.transcribe(input, {
        ...source,
        audio: Buffer.alloc(0)
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects altered audio', async () => {
    const { transcriber, execute } = setup();

    await expect(
      transcriber.transcribe(input, {
        ...source,
        audio: Buffer.from('altered')
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('rejects invalid audio identifiers', async () => {
    const { transcriber, execute } = setup();

    await expect(
      transcriber.transcribe(
        {
          audioAssetId: 'invalid'
        },
        source
      )
    ).rejects.toThrow();

    expect(execute).not.toHaveBeenCalled();
  });

  it('accepts uppercase source checksums', async () => {
    const { transcriber } = setup();

    const result = await transcriber.transcribe(input, {
      ...source,
      source: {
        ...source.source,
        checksum: source.source.checksum.toUpperCase()
      }
    });

    expect(result.text).toBe('Hola');
  });
});

describe('WhisperAudioTranscriber results', () => {
  it.each([
    { version: '' },
    { modelChecksum: '0'.repeat(64) },
    { threads: 0 },
    { threads: 1.5 },
    { dtwEnabled: false }
  ])('rejects incompatible runtime configuration %o', async (change) => {
    const { transcriber, execute } = setup();

    execute.mockResolvedValue({
      ...response(),
      ...change
    });

    await expect(transcriber.transcribe(input, source)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it.each([
    { model: { type: 'large', multilingual: true } },
    { model: { type: 'small', multilingual: false } },
    { params: { language: 'en', translate: false } },
    { params: { language: 'es', translate: true } },
    { result: { language: 'en' } },
    { transcription: 'invalid' }
  ])('rejects incompatible Whisper metadata %o', async (change) => {
    const { transcriber, execute } = setup();

    const original = response();

    execute.mockResolvedValue({
      ...original,
      rawOutput: {
        ...original.rawOutput,
        ...change
      }
    });

    await expect(transcriber.transcribe(input, source)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });
  });

  it('reports audio without recognized speech', async () => {
    const { transcriber, execute } = setup();

    const original = response();
    original.rawOutput.transcription = [];

    execute.mockResolvedValue(original);

    await expect(transcriber.transcribe(input, source)).rejects.toMatchObject({
      code: 'NO_SPEECH'
    });
  });

  it('preserves controlled errors', async () => {
    const { transcriber, execute } = setup();

    execute.mockRejectedValue(new TranscriptionError('TIMEOUT'));

    await expect(transcriber.transcribe(input, source)).rejects.toMatchObject({
      code: 'TIMEOUT'
    });
  });

  it('maps unexpected runtime failures', async () => {
    const { transcriber, execute } = setup();

    execute.mockRejectedValue(new Error('Unexpected failure'));

    await expect(transcriber.transcribe(input, source)).rejects.toMatchObject({
      code: 'ENGINE_FAILED'
    });
  });

  it('rejects previously cancelled operations', async () => {
    const { transcriber, execute } = setup();
    const controller = new AbortController();

    controller.abort();

    await expect(
      transcriber.transcribe(input, source, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(execute).not.toHaveBeenCalled();
  });

  it('forwards cancellation signals', async () => {
    const { transcriber, execute } = setup();
    const controller = new AbortController();

    await transcriber.transcribe(input, source, controller.signal);

    expect(execute.mock.calls[0][1]).toBe(controller.signal);
  });

  it('discards results received after cancellation', async () => {
    const { transcriber, execute } = setup();
    const controller = new AbortController();

    execute.mockImplementation(async () => {
      controller.abort();
      return response();
    });

    await expect(
      transcriber.transcribe(input, source, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('preserves controlled failures during cancellation', async () => {
    const { transcriber, execute } = setup();
    const controller = new AbortController();

    execute.mockImplementation(async () => {
      controller.abort();
      throw new TranscriptionError('ENGINE_FAILED');
    });

    await expect(
      transcriber.transcribe(input, source, controller.signal)
    ).rejects.toMatchObject({ code: 'ENGINE_FAILED' });
  });
});
