import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runLocalProcess } from '../../../src/shared/infrastructure/process/run-local-process.js';
import {
  verifyWhisperEngine,
  WHISPER_VERSION
} from '../../../src/narration/infrastructure/whisper/verify-whisper-engine.js';

vi.mock(
  '../../../src/shared/infrastructure/process/run-local-process.js',
  () => ({
    runLocalProcess: vi.fn()
  })
);

vi.mock(
  '../../../src/narration/infrastructure/whisper/whisper-runtime.js',
  async () => {
    const { createHash } = await import('node:crypto');

    return {
      WHISPER_MODEL_CHECKSUM: createHash('sha256')
        .update('test-model')
        .digest('hex')
    };
  }
);

describe('verifyWhisperEngine', () => {
  let directory: string;
  let model: string;

  const executable = process.execPath;
  const run = vi.mocked(runLocalProcess);
  const unavailable = { code: 'ENGINE_UNAVAILABLE' };
  const version = `whisper.cpp version: ${WHISPER_VERSION}`;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'kinetik-engine-'));
    model = join(directory, 'model.bin');

    await writeFile(model, 'test-model');

    run.mockReset();
    run.mockResolvedValue({
      stdout: Buffer.from(version),
      stderr: Buffer.alloc(0)
    });
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('accepts the expected engine and model', async () => {
    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).resolves.toEqual({
      version: WHISPER_VERSION,
      modelChecksum: createHash('sha256').update('test-model').digest('hex')
    });
  });

  it('accepts version information from stderr', async () => {
    run.mockResolvedValueOnce({
      stdout: Buffer.alloc(0),
      stderr: Buffer.from(version)
    });

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).resolves.toMatchObject({ version: WHISPER_VERSION });
  });

  it('uses bounded version verification', async () => {
    await verifyWhisperEngine(executable, model, directory);

    expect(run).toHaveBeenCalledWith(
      expect.objectContaining({
        executable,
        directory,
        args: ['--version'],
        timeoutMs: 10000,
        maxOutputBytes: 65536,
        captureStderr: true
      })
    );
  });

  it.each([
    '',
    'unknown engine',
    'whisper.cpp version: 0.0.1',
    'whisper.cpp version: 99.0.0'
  ])('rejects incompatible version output %j', async (output) => {
    run.mockResolvedValueOnce({
      stdout: Buffer.from(output),
      stderr: Buffer.alloc(0)
    });

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).rejects.toMatchObject(unavailable);
  });

  it('rejects altered models', async () => {
    await writeFile(model, 'altered-model');

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).rejects.toMatchObject(unavailable);
  });

  it('rejects empty models', async () => {
    await writeFile(model, '');

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).rejects.toMatchObject(unavailable);
  });

  it('rejects missing models', async () => {
    await rm(model);

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).rejects.toMatchObject(unavailable);
  });

  it('rejects directories as models', async () => {
    await expect(
      verifyWhisperEngine(executable, directory, directory)
    ).rejects.toMatchObject(unavailable);
  });

  it('propagates engine execution failures', async () => {
    const failure = new Error('Engine failed');
    run.mockRejectedValueOnce(failure);

    await expect(
      verifyWhisperEngine(executable, model, directory)
    ).rejects.toBe(failure);
  });

  it('respects cancellation before execution', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      verifyWhisperEngine(executable, model, directory, controller.signal)
    ).rejects.toBe(controller.signal.reason);

    expect(run).not.toHaveBeenCalled();
  });
});
