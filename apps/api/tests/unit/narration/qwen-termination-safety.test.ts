import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalQwenRuntime } from '../../../src/narration/infrastructure/qwen/local-qwen-runtime.js';
import { QwenSpeechSynthesizer } from '../../../src/narration/infrastructure/qwen/qwen-speech-synthesizer.js';
import { builtinVoiceProfiles } from '../../../src/narration/infrastructure/builtin-voice-profiles.js';
import { ProcessTerminationError } from '../../../src/shared/infrastructure/process/process-termination-error.js';
import { runLocalProcess } from '../../../src/shared/infrastructure/process/run-local-process.js';

vi.mock(
  '../../../src/shared/infrastructure/process/run-local-process.js',
  async (importOriginal) => {
    const original =
      await importOriginal<
        typeof import('../../../src/shared/infrastructure/process/run-local-process.js')
      >();

    return {
      ...original,
      runLocalProcess: vi.fn()
    };
  }
);

const request = {
  text: 'Texto de prueba',
  transcript: 'Referencia de prueba',
  checksum: 'a'.repeat(64),
  referenceBase64: Buffer.from('reference').toString('base64')
};

describe('Qwen termination safety', () => {
  let root: string;
  let runtime: LocalQwenRuntime;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'kinetik-termination-test-'));

    runtime = new LocalQwenRuntime({
      executable: process.execPath,
      args: [],
      temporaryRoot: root
    });
  });

  afterEach(async () => {
    vi.mocked(runLocalProcess).mockReset();

    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 3
    });
  });

  it('preserves files when tree termination is unconfirmed', async () => {
    vi.mocked(runLocalProcess).mockImplementation(async ({ directory }) => {
      await writeFile(join(directory, 'partial.wav'), 'unfinished-audio');

      throw new ProcessTerminationError(123);
    });

    await expect(runtime.execute(request)).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      cause: {
        name: 'ProcessTerminationError',
        pid: 123
      }
    });

    const directories = await readdir(root);

    expect(directories).toHaveLength(1);

    const content = await readFile(
      join(root, directories[0], 'partial.wav'),
      'utf8'
    );

    expect(content).toBe('unfinished-audio');
  });

  it('preserves the underlying operating system error', async () => {
    const cause = new Error('Operating system failure');

    const failure = new ProcessTerminationError(456, {
      cause
    });

    vi.mocked(runLocalProcess).mockRejectedValue(failure);

    await expect(runtime.execute(request)).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      cause: {
        pid: 456,
        cause
      }
    });
  });

  it('cleans temporary files after a normal execution failure', async () => {
    vi.mocked(runLocalProcess).mockRejectedValue(
      new Error('Normal execution failure')
    );

    await expect(runtime.execute(request)).rejects.toThrow(
      'Normal execution failure'
    );

    expect(await readdir(root)).toEqual([]);
  });

  it('does not hide unconfirmed termination behind cancellation', async () => {
    const controller = new AbortController();

    vi.mocked(runLocalProcess).mockImplementation(async () => {
      controller.abort();

      throw new ProcessTerminationError(789);
    });

    const profile = structuredClone(builtinVoiceProfiles[0]);

    const synthesizer = new QwenSpeechSynthesizer(
      {
        resolve: async () => ({
          profile,
          audio: Buffer.from('reference')
        })
      },
      runtime
    );

    await expect(
      synthesizer.synthesize(
        {
          text: 'Prueba',
          voiceProfile: {
            id: profile.id,
            version: profile.version
          },
          purpose: 'PRIVATE_EVALUATION'
        },
        controller.signal
      )
    ).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      cause: {
        name: 'ProcessTerminationError',
        pid: 789
      }
    });

    expect(await readdir(root)).toHaveLength(1);
  });
});
