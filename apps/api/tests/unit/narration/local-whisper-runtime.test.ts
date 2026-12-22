import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LocalProcessError,
  runLocalProcess
} from '../../../src/shared/infrastructure/process/run-local-process.js';

import { ProcessTerminationError } from '../../../src/shared/infrastructure/process/process-termination-error.js';

import { TranscriptionError } from '../../../src/narration/application/ports/audio-transcriber.js';

import { LocalWhisperRuntime } from '../../../src/narration/infrastructure/whisper/local-whisper-runtime.js';

import { verifyWhisperEngine } from '../../../src/narration/infrastructure/whisper/verify-whisper-engine.js';

import {
  WHISPER_MODEL_CHECKSUM,
  type WhisperRuntimeRequest
} from '../../../src/narration/infrastructure/whisper/whisper-runtime.js';

vi.mock(
  '../../../src/shared/infrastructure/process/run-local-process.js',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('../../../src/shared/infrastructure/process/run-local-process.js')
    >()),
    runLocalProcess: vi.fn()
  })
);

vi.mock(
  '../../../src/narration/infrastructure/whisper/verify-whisper-engine.js',
  () => ({
    verifyWhisperEngine: vi.fn()
  })
);

const run = vi.mocked(runLocalProcess);
const verify = vi.mocked(verifyWhisperEngine);

let root: string;
let runtime: LocalWhisperRuntime;

const request: WhisperRuntimeRequest = {
  audio: Buffer.from('original audio'),
  language: 'es',
  method: 'DTW'
};

function options() {
  return {
    executable: join(root, 'whisper-cli'),
    ffmpeg: join(root, 'ffmpeg'),
    modelPath: join(root, 'model.bin'),
    temporaryRoot: root
  };
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'kinetik-runtime-'));

  verify.mockReset();
  run.mockReset();

  verify.mockResolvedValue({
    version: '1.9.6',
    modelChecksum: WHISPER_MODEL_CHECKSUM
  });

  run.mockImplementation(async ({ executable, directory, args }) => {
    if (executable === options().ffmpeg) {
      await writeFile(join(directory, 'prepared.wav'), Buffer.alloc(128));

      return {
        stdout: Buffer.alloc(0),
        stderr: Buffer.alloc(0)
      };
    }

    await writeFile(
      join(directory, 'transcription.json'),
      JSON.stringify({ text: 'Hola' })
    );

    return {
      stdout: Buffer.alloc(0),
      stderr: Buffer.from(args.includes('-dtw') ? 'dtw = 1' : 'dtw = 0')
    };
  });

  runtime = new LocalWhisperRuntime(options());
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe('LocalWhisperRuntime configuration', () => {
  it.each([
    { executable: 'relative.exe' },
    { ffmpeg: 'relative.exe' },
    { modelPath: 'model.bin' },
    { temporaryRoot: 'relative' },
    { threads: 0 },
    { threads: 65 },
    { threads: 1.5 },
    { timeoutMs: 0 },
    { timeoutMs: 2147483648 },
    { timeoutMs: 1.5 }
  ])('rejects invalid configuration %j', (invalid) => {
    expect(
      () =>
        new LocalWhisperRuntime({
          ...options(),
          ...invalid
        })
    ).toThrow('INVALID_WHISPER_RUNTIME_CONFIGURATION');
  });
});

describe('LocalWhisperRuntime execution', () => {
  it('returns verified DTW results', async () => {
    await expect(runtime.execute(request)).resolves.toEqual({
      rawOutput: { text: 'Hola' },
      version: '1.9.6',
      modelChecksum: WHISPER_MODEL_CHECKSUM,
      threads: 8,
      dtwEnabled: true
    });

    expect(verify).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('supports conventional transcription', async () => {
    await expect(
      runtime.execute({
        ...request,
        method: 'CONVENTIONAL'
      })
    ).resolves.toMatchObject({ dtwEnabled: false });
  });

  it('uses configured execution limits', async () => {
    const custom = new LocalWhisperRuntime({
      ...options(),
      threads: 4,
      timeoutMs: 30000
    });

    const result = await custom.execute(request);

    expect(result.threads).toBe(4);

    expect(run).toHaveBeenLastCalledWith(
      expect.objectContaining({
        executable: options().executable,
        timeoutMs: 30000,
        maxOutputBytes: 4194304,
        captureStderr: true
      })
    );

    const args = run.mock.calls[1]![0].args;
    expect(args[args.indexOf('-t') + 1]).toBe('4');
  });

  it('removes temporary files after success', async () => {
    await runtime.execute(request);

    expect(await readdir(root)).toEqual([]);
  });

  it('isolates consecutive executions', async () => {
    await runtime.execute(request);
    await runtime.execute(request);

    expect(run.mock.calls[0]![0].directory).not.toBe(
      run.mock.calls[2]![0].directory
    );
  });

  it('preserves the original audio buffer', async () => {
    const original = Buffer.from(request.audio);

    await runtime.execute(request);

    expect(request.audio).toEqual(original);
  });
});

describe('LocalWhisperRuntime failures', () => {
  it.each([
    ['TIMEOUT', 'TIMEOUT'],
    ['ENGINE_FAILED', 'ENGINE_FAILED'],
    ['ENGINE_UNAVAILABLE', 'ENGINE_UNAVAILABLE'],
    ['OUTPUT_LIMIT', 'RESULT_INCOMPATIBLE']
  ] as const)('maps process failure %s', async (input, expected) => {
    run.mockRejectedValueOnce(new LocalProcessError(input));

    await expect(runtime.execute(request)).rejects.toMatchObject({
      code: expected
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('preserves engine verification errors', async () => {
    const error = new TranscriptionError('ENGINE_UNAVAILABLE');

    verify.mockRejectedValueOnce(error);

    await expect(runtime.execute(request)).rejects.toBe(error);

    expect(run).not.toHaveBeenCalled();
    expect(await readdir(root)).toEqual([]);
  });

  it('maps unexpected failures', async () => {
    run.mockRejectedValueOnce(new Error('Unexpected failure'));

    await expect(runtime.execute(request)).rejects.toMatchObject({
      code: 'ENGINE_FAILED'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('reports unavailable temporary storage', async () => {
    const invalid = new LocalWhisperRuntime({
      ...options(),
      temporaryRoot: join(root, 'missing')
    });

    await expect(invalid.execute(request)).rejects.toMatchObject({
      code: 'STORAGE_FAILED'
    });

    expect(verify).not.toHaveBeenCalled();
  });

  it('rejects empty source audio', async () => {
    await expect(
      runtime.execute({
        ...request,
        audio: Buffer.alloc(0)
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(run).not.toHaveBeenCalled();
    expect(await readdir(root)).toEqual([]);
  });

  it('respects cancellation before starting', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(runtime.execute(request, controller.signal)).rejects.toBe(
      controller.signal.reason
    );

    expect(verify).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
    expect(await readdir(root)).toEqual([]);
  });

  it('cleans files after confirmed cancellation', async () => {
    const controller = new AbortController();
    const reason = new Error('Cancelled');

    run.mockImplementationOnce(async () => {
      controller.abort(reason);
      throw reason;
    });

    await expect(runtime.execute(request, controller.signal)).rejects.toBe(
      reason
    );

    expect(await readdir(root)).toEqual([]);
  });

  it('preserves files when termination is unconfirmed', async () => {
    const failure = new ProcessTerminationError(1234);

    run.mockRejectedValueOnce(failure);

    await expect(runtime.execute(request)).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      cause: failure
    });

    const entries = await readdir(root);
    expect(entries).toHaveLength(1);

    const source = join(root, entries[0]!, 'source.audio');
    expect(await readFile(source)).toEqual(request.audio);
  });

  it('prioritizes unconfirmed termination over cancellation', async () => {
    const controller = new AbortController();
    const failure = new ProcessTerminationError(5678);

    run.mockImplementationOnce(async () => {
      controller.abort();
      throw failure;
    });

    await expect(
      runtime.execute(request, controller.signal)
    ).rejects.toMatchObject({
      code: 'ENGINE_FAILED',
      cause: failure
    });

    expect(await readdir(root)).toHaveLength(1);
  });
});
