import { tmpdir } from 'node:os';
import { join, parse, resolve } from 'node:path';

import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SpeechSynthesisInput } from '@kinetik/contracts';

import { validateEnv } from '../../../src/config/env.schema.js';

import type { SpeechSynthesizer } from '../../../src/narration/application/ports/speech-synthesizer.js';

import type { AudioTranscriber } from '../../../src/narration/application/ports/audio-transcriber.js';

import { LocalWhisperRuntime } from '../../../src/narration/infrastructure/whisper/local-whisper-runtime.js';
import { WhisperAudioTranscriber } from '../../../src/narration/infrastructure/whisper/whisper-audio-transcriber.js';

import { VoiceCatalog } from '../../../src/narration/domain/voice-catalog.js';

import { LocalQwenRuntime } from '../../../src/narration/infrastructure/qwen/local-qwen-runtime.js';
import { QwenSpeechSynthesizer } from '../../../src/narration/infrastructure/qwen/qwen-speech-synthesizer.js';

import {
  AUDIO_TRANSCRIBER,
  NarrationModule,
  SPEECH_SYNTHESIZER
} from '../../../src/narration/narration.module.js';

const baseConfig = {
  NODE_ENV: 'development',
  DB_NAME: 'kinetik',
  DB_USER: 'kinetik_app',
  DB_PASSWORD: 'test-password'
};

const python = join(tmpdir(), 'kinetik-example', 'python.exe');

const references = join(tmpdir(), 'kinetik-example', 'voice-references');

const whisperConfig = {
  WHISPER_CLI_PATH: join(tmpdir(), 'kinetik-example', 'whisper-cli.exe'),
  WHISPER_MODEL_PATH: join(tmpdir(), 'kinetik-example', 'ggml-small.bin'),
  FFMPEG_PATH: join(tmpdir(), 'kinetik-example', 'ffmpeg.exe')
};

const whisperKeys = Object.keys(whisperConfig);

const input: SpeechSynthesisInput = {
  text: 'Prueba de narracion.',
  voiceProfile: {
    id: 'alejandro',
    version: 1
  },
  purpose: 'PRIVATE_EVALUATION'
};

describe('Narration environment configuration', () => {
  it('allows missing Whisper configuration', () => {
    const config = validateEnv(baseConfig);

    expect(config.WHISPER_CLI_PATH).toBeUndefined();
    expect(config.WHISPER_MODEL_PATH).toBeUndefined();
    expect(config.FFMPEG_PATH).toBeUndefined();
  });

  it('accepts absolute Whisper configuration paths', () => {
    const config = validateEnv({
      ...baseConfig,
      ...whisperConfig
    });

    expect(config).toMatchObject(whisperConfig);
  });

  it.each(whisperKeys)('rejects null bytes in %s', (key) => {
    expect(() =>
      validateEnv({
        ...baseConfig,
        [key]: join(tmpdir(), 'invalid\0path')
      })
    ).toThrow(key);
  });
  it('allows the API to start without narration configuration', () => {
    const config = validateEnv(baseConfig);

    expect(config.QWEN_PYTHON_PATH).toBeUndefined();
    expect(config.VOICE_REFERENCES_ROOT).toBeUndefined();
  });

  it('accepts absolute runtime paths', () => {
    const config = validateEnv({
      ...baseConfig,
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    expect(config.QWEN_PYTHON_PATH).toBe(python);
    expect(config.VOICE_REFERENCES_ROOT).toBe(references);
  });

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT', ...whisperKeys])(
    'rejects relative paths for %s',
    (key) => {
      expect(() =>
        validateEnv({
          ...baseConfig,
          [key]: 'relative/path'
        })
      ).toThrow(key);
    }
  );

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT', ...whisperKeys])(
    'rejects empty paths for %s',
    (key) => {
      expect(() =>
        validateEnv({
          ...baseConfig,
          [key]: '   '
        })
      ).toThrow(key);
    }
  );

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT', ...whisperKeys])(
    'rejects filesystem roots for %s',
    (key) => {
      expect(() =>
        validateEnv({
          ...baseConfig,
          [key]: parse(resolve(tmpdir())).root
        })
      ).toThrow(key);
    }
  );
});

describe('NarrationModule', () => {
  let module: TestingModule | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    await module?.close();
    module = undefined;
  });

  async function createModule(environment: Record<string, string> = {}) {
    module = await Test.createTestingModule({
      imports: [NarrationModule]
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: (key: string) => environment[key]
      })
      .compile();

    return {
      catalog: module.get(VoiceCatalog),
      transcriber: module.get<AudioTranscriber>(AUDIO_TRANSCRIBER),
      synthesizer: module.get<SpeechSynthesizer>(SPEECH_SYNTHESIZER)
    };
  }

  const transcriptionInput = {
    audioAssetId: '550e8400-e29b-41d4-a716-446655440000'
  };

  const transcriptionAudio = {
    audioAssetId: transcriptionInput.audioAssetId,
    audio: Buffer.from('test audio'),
    source: {
      assetFileId: '550e8400-e29b-41d4-a716-446655440001',
      checksum: 'a'.repeat(64),
      durationMs: 1000
    }
  };

  it('registers the Whisper adapter when configured', async () => {
    const { transcriber } = await createModule(whisperConfig);

    expect(transcriber).toBeInstanceOf(WhisperAudioTranscriber);
  });

  it('reports unavailable transcription without configuration', async () => {
    const { transcriber } = await createModule();

    await expect(
      transcriber.transcribe(transcriptionInput, transcriptionAudio)
    ).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it.each(whisperKeys)(
    'disables transcription when %s is missing',
    async (key) => {
      const environment: Record<string, string> = {
        ...whisperConfig
      };

      delete environment[key];

      const { transcriber } = await createModule(environment);

      await expect(
        transcriber.transcribe(transcriptionInput, transcriptionAudio)
      ).rejects.toMatchObject({
        code: 'ENGINE_UNAVAILABLE'
      });
    }
  );

  it('does not execute Whisper during initialization', async () => {
    const execute = vi.spyOn(LocalWhisperRuntime.prototype, 'execute');

    await createModule(whisperConfig);

    expect(execute).not.toHaveBeenCalled();
  });

  it('supports Whisper independently of Qwen', async () => {
    const { transcriber, synthesizer } = await createModule(whisperConfig);

    expect(transcriber).toBeInstanceOf(WhisperAudioTranscriber);

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it('supports Qwen independently of Whisper', async () => {
    const { transcriber, synthesizer } = await createModule({
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    expect(synthesizer).toBeInstanceOf(QwenSpeechSynthesizer);

    await expect(
      transcriber.transcribe(transcriptionInput, transcriptionAudio)
    ).rejects.toMatchObject({ code: 'ENGINE_UNAVAILABLE' });
  });

  it('registers both engines simultaneously', async () => {
    const { transcriber, synthesizer } = await createModule({
      ...whisperConfig,
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    expect(transcriber).toBeInstanceOf(WhisperAudioTranscriber);
    expect(synthesizer).toBeInstanceOf(QwenSpeechSynthesizer);
  });

  it('preserves cancellation when Whisper is unavailable', async () => {
    const { transcriber } = await createModule();

    const controller = new AbortController();
    controller.abort();

    await expect(
      transcriber.transcribe(
        transcriptionInput,
        transcriptionAudio,
        controller.signal
      )
    ).rejects.toBe(controller.signal.reason);
  });

  it('registers the built-in catalog', async () => {
    const { catalog } = await createModule();

    expect(catalog).toBeInstanceOf(VoiceCatalog);
    expect(catalog.list('PRIVATE_EVALUATION')).toHaveLength(2);
    expect(catalog.list('COMMERCIAL')).toEqual([]);
  });

  it('reports an unavailable engine without configuration', async () => {
    const { synthesizer } = await createModule();

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it('handles a missing references directory configuration', async () => {
    const { synthesizer } = await createModule({
      QWEN_PYTHON_PATH: python
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it('handles a missing Python configuration', async () => {
    const { synthesizer } = await createModule({
      VOICE_REFERENCES_ROOT: references
    });

    await expect(synthesizer.synthesize(input)).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it('registers the Qwen adapter when configured', async () => {
    const { synthesizer } = await createModule({
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    expect(synthesizer).toBeInstanceOf(QwenSpeechSynthesizer);
  });

  it('does not start the runtime during module initialization', async () => {
    const execute = vi.spyOn(LocalQwenRuntime.prototype, 'execute');

    await createModule({
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    expect(execute).not.toHaveBeenCalled();
  });

  it('enforces commercial restrictions before executing Python', async () => {
    const execute = vi.spyOn(LocalQwenRuntime.prototype, 'execute');

    const { synthesizer } = await createModule({
      QWEN_PYTHON_PATH: python,
      VOICE_REFERENCES_ROOT: references
    });

    await expect(
      synthesizer.synthesize({
        ...input,
        purpose: 'COMMERCIAL'
      })
    ).rejects.toMatchObject({
      code: 'VOICE_NOT_AUTHORIZED'
    });

    expect(execute).not.toHaveBeenCalled();
  });

  it('preserves cancellation when the engine is unavailable', async () => {
    const { synthesizer } = await createModule();

    const controller = new AbortController();
    controller.abort();

    await expect(
      synthesizer.synthesize(input, controller.signal)
    ).rejects.toMatchObject({
      name: 'AbortError'
    });
  });
});
