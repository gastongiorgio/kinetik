import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { LocalQwenRuntime } from '../../../src/narration/infrastructure/qwen/local-qwen-runtime.js';

vi.mock('node:fs/promises', async (importOriginal) => {
  const original = await importOriginal<typeof import('node:fs/promises')>();

  return {
    ...original,
    rm: vi.fn(original.rm)
  };
});

const request = {
  text: 'Prueba de runtime',
  transcript: 'Referencia',
  checksum: 'a'.repeat(64),
  referenceBase64: Buffer.from('reference').toString('base64')
};

const successfulProcess = `
const fs = require('node:fs');

let input = '';

process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => input += chunk);

process.stdin.on('end', () => {
  const request = JSON.parse(input);

  fs.writeFileSync('narration.wav', Buffer.from('test-audio'));

  process.stdout.write(JSON.stringify({
    ok: true,
    text: request.text
  }));
});
`;

describe('LocalQwenRuntime', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'kinetik-runtime-test-'));
  });

  afterEach(async () => {
    vi.mocked(rm).mockReset();
    await rm(root, {
      recursive: true,
      force: true,
      maxRetries: 3
    });
  });

  function runtime(script: string, timeoutMs = 5000) {
    return new LocalQwenRuntime({
      executable: process.execPath,
      args: ['-e', script],
      temporaryRoot: root,
      timeoutMs
    });
  }

  it('reports storage failure when successful execution cannot be cleaned', async () => {
    const cleanupError = new Error('Simulated cleanup failure');

    vi.mocked(rm).mockRejectedValueOnce(cleanupError);

    await expect(
      runtime(successfulProcess).execute(request)
    ).rejects.toMatchObject({
      code: 'STORAGE_FAILED',
      cause: cleanupError
    });
  });

  it('preserves execution and cleanup failures together', async () => {
    const cleanupError = new Error('Simulated cleanup failure');

    vi.mocked(rm).mockRejectedValueOnce(cleanupError);

    const script = `
      require('node:fs').writeFileSync('partial.wav', 'partial');
      process.exitCode = 1;
    `;

    const failure: unknown = await runtime(script)
      .execute(request)
      .catch((error: unknown) => error);

    expect(failure).toMatchObject({
      code: 'ENGINE_FAILED'
    });

    if (
      !(failure instanceof Error) ||
      !(failure.cause instanceof AggregateError)
    ) {
      throw new Error('Expected an AggregateError');
    }

    const combined = failure.cause;

    expect(combined.errors).toHaveLength(2);

    expect(combined.errors[0]).toMatchObject({
      code: 'ENGINE_FAILED'
    });

    expect(combined.errors[1]).toMatchObject({
      code: 'STORAGE_FAILED',
      cause: cleanupError
    });

    expect(combined.cause).toBe(combined.errors[0]);
  });

  it('executes a process and returns its audio', async () => {
    const result = await runtime(successfulProcess).execute(request);

    expect(result.response).toEqual({
      ok: true,
      text: request.text
    });

    expect(result.audio).toEqual(Buffer.from('test-audio'));
    expect(await readdir(root)).toEqual([]);
  });

  it('preserves Unicode and special characters through stdin', async () => {
    const text = '¿Cómo estás? "Texto" & $HOME | prueba';

    const result = await runtime(successfulProcess).execute({
      ...request,
      text
    });

    expect(result.response).toEqual({ ok: true, text });
  });

  it('isolates simultaneous executions', async () => {
    const engine = runtime(successfulProcess);

    const [first, second] = await Promise.all([
      engine.execute({ ...request, text: 'Primera' }),
      engine.execute({ ...request, text: 'Segunda' })
    ]);

    expect(first.response).toEqual({
      ok: true,
      text: 'Primera'
    });

    expect(second.response).toEqual({
      ok: true,
      text: 'Segunda'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects relative executables', () => {
    expect(
      () =>
        new LocalQwenRuntime({
          executable: 'python',
          args: []
        })
    ).toThrow('INVALID_QWEN_RUNTIME_CONFIGURATION');
  });

  it('rejects invalid timeouts', () => {
    expect(() => runtime(successfulProcess, 0)).toThrow(
      'INVALID_QWEN_RUNTIME_CONFIGURATION'
    );
  });

  it('reports unavailable executables', async () => {
    const engine = new LocalQwenRuntime({
      executable: join(root, 'missing-executable'),
      args: [],
      temporaryRoot: root
    });

    await expect(engine.execute(request)).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects invalid JSON', async () => {
    await expect(
      runtime(`process.stdout.write('invalid');`).execute(request)
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects unsuccessful responses', async () => {
    await expect(
      runtime(`console.log(JSON.stringify({ok:false}));`).execute(request)
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });
  });

  it('rejects missing audio', async () => {
    await expect(
      runtime(`console.log(JSON.stringify({ok:true}));`).execute(request)
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects empty audio', async () => {
    const script = `
      require('node:fs').writeFileSync('narration.wav', '');
      console.log(JSON.stringify({ok:true}));
    `;

    await expect(runtime(script).execute(request)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects directories presented as audio', async () => {
    const script = `
      require('node:fs').mkdirSync('narration.wav');
      console.log(JSON.stringify({ok:true}));
    `;

    await expect(runtime(script).execute(request)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects excessive output', async () => {
    const script = `
      process.stdout.write('x'.repeat(100000));
      setTimeout(() => {}, 30000);
    `;

    await expect(runtime(script).execute(request)).rejects.toMatchObject({
      code: 'RESULT_INCOMPATIBLE'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('rejects excessive input before starting a process', async () => {
    await expect(
      runtime(successfulProcess).execute({
        ...request,
        text: 'a'.repeat(16 * 1024 * 1024)
      })
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });

    expect(await readdir(root)).toEqual([]);
  });

  it('cleans partial files after engine failure', async () => {
    const script = `
      require('node:fs').writeFileSync('partial.wav', 'partial');
      process.exitCode = 1;
    `;

    await expect(runtime(script).execute(request)).rejects.toMatchObject({
      code: 'ENGINE_FAILED'
    });

    expect(await readdir(root)).toEqual([]);
  });

  it('terminates timed-out processes', async () => {
    const script = `setTimeout(() => {}, 30000);`;

    await expect(runtime(script, 300).execute(request)).rejects.toMatchObject({
      code: 'TIMEOUT'
    });

    expect(await readdir(root)).toEqual([]);
  }, 15000);

  it('rejects operations cancelled before execution', async () => {
    const controller = new AbortController();

    controller.abort();

    await expect(
      runtime(successfulProcess).execute(request, controller.signal)
    ).rejects.toMatchObject({ name: 'AbortError' });

    expect(await readdir(root)).toEqual([]);
  });

  it('terminates an active process and its child before cleanup', async () => {
    const marker = join(root, 'child.pid');

    const script = `
      const { spawn } = require('node:child_process');
      const fs = require('node:fs');

      const child = spawn(
        process.execPath,
        ['-e', 'setTimeout(() => {}, 20000)'],
        { stdio: 'ignore', windowsHide: true }
      );

      child.once('spawn', () => {
        fs.writeFileSync(${JSON.stringify(marker)}, String(child.pid));
      });

      setTimeout(() => {}, 20000);
    `;

    const controller = new AbortController();

    const execution = runtime(script, 10000).execute(
      request,
      controller.signal
    );

    const rejected = expect(execution).rejects.toMatchObject({
      name: 'AbortError'
    });

    let pid = 0;

    try {
      for (let attempt = 0; attempt < 100; attempt++) {
        try {
          pid = Number(await readFile(marker, 'utf8'));

          if (Number.isSafeInteger(pid) && pid > 0) {
            break;
          }
        } catch {
          // Esperar a que el proceso hijo registre su identidad.
        }

        await delay(30);
      }

      expect(pid).toBeGreaterThan(0);

      controller.abort();

      await rejected;

      let running = true;

      for (let attempt = 0; attempt < 50; attempt++) {
        try {
          process.kill(pid, 0);
          await delay(40);
        } catch (error) {
          if (
            error instanceof Error &&
            'code' in error &&
            error.code === 'ESRCH'
          ) {
            running = false;
            break;
          }

          throw error;
        }
      }

      expect(running).toBe(false);
      expect(await readdir(root)).toEqual(['child.pid']);
    } finally {
      controller.abort();
      await execution.catch(() => undefined);
    }
  }, 20000);
});
