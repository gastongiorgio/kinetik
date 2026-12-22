import { tmpdir } from 'node:os';
import { join, parse, resolve } from 'node:path';

import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { SpeechSynthesisInput } from '@kinetik/contracts';

import { validateEnv } from '../../../src/config/env.schema.js';

import type { SpeechSynthesizer } from '../../../src/narration/application/ports/speech-synthesizer.js';

import { VoiceCatalog } from '../../../src/narration/domain/voice-catalog.js';

import { LocalQwenRuntime } from '../../../src/narration/infrastructure/qwen/local-qwen-runtime.js';
import { QwenSpeechSynthesizer } from '../../../src/narration/infrastructure/qwen/qwen-speech-synthesizer.js';

import {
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

const input: SpeechSynthesisInput = {
  text: 'Prueba de narracion.',
  voiceProfile: {
    id: 'alejandro',
    version: 1
  },
  purpose: 'PRIVATE_EVALUATION'
};

describe('Narration environment configuration', () => {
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

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT'])(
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

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT'])(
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

  it.each(['QWEN_PYTHON_PATH', 'VOICE_REFERENCES_ROOT'])(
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
      synthesizer: module.get<SpeechSynthesizer>(SPEECH_SYNTHESIZER)
    };
  }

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
