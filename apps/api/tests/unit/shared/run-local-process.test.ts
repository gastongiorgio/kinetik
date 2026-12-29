import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  runLocalProcess,
  type LocalProcessOptions
} from '../../../src/shared/infrastructure/process/run-local-process.js';

function execute(script: string, overrides: Partial<LocalProcessOptions> = {}) {
  return runLocalProcess({
    executable: process.execPath,
    args: ['-e', script],
    directory: tmpdir(),
    timeoutMs: 5000,
    maxOutputBytes: 65536,
    ...overrides
  });
}

describe('runLocalProcess', () => {
  it('captures standard output', async () => {
    const result = await execute(`process.stdout.write('success')`);

    expect(result.stdout.toString()).toBe('success');
  });

  it('allows a child-only environment override without changing the parent', async () => {
    const before = process.env.KINETIK_PROCESS_TEST_OVERRIDE;
    const result = await execute(
      "process.stdout.write(process.env.KINETIK_PROCESS_TEST_OVERRIDE ?? '')",
      { env: { KINETIK_PROCESS_TEST_OVERRIDE: 'child' } }
    );
    expect(result.stdout.toString()).toBe('child');
    expect(process.env.KINETIK_PROCESS_TEST_OVERRIDE).toBe(before);
  });
  it('ignores stderr by default', async () => {
    const result = await execute(`process.stderr.write('private diagnostics')`);

    expect(result.stderr.length).toBe(0);
  });

  it('captures stderr when requested', async () => {
    const result = await execute(`process.stderr.write('dtw = 1')`, {
      captureStderr: true
    });

    expect(result.stderr.toString()).toBe('dtw = 1');
  });

  it('keeps stdout and stderr separate', async () => {
    const result = await execute(
      `
      process.stdout.write('output');
      process.stderr.write('diagnostics');
      `,
      { captureStderr: true }
    );

    expect(result.stdout.toString()).toBe('output');
    expect(result.stderr.toString()).toBe('diagnostics');
  });

  it('passes binary input through stdin', async () => {
    const input = Buffer.from([0, 1, 2, 128, 255]);

    const result = await execute(`process.stdin.pipe(process.stdout)`, {
      input
    });

    expect(result.stdout).toEqual(input);
  });

  it('supports execution without input', async () => {
    const result = await execute(`process.stdin.pipe(process.stdout)`);

    expect(result.stdout.length).toBe(0);
  });

  it('rejects failed processes', async () => {
    await expect(execute(`process.exitCode = 1`)).rejects.toMatchObject({
      code: 'ENGINE_FAILED'
    });
  });

  it('reports unavailable executables', async () => {
    await expect(
      execute('', {
        executable: join(tmpdir(), 'kinetik-missing-engine')
      })
    ).rejects.toMatchObject({
      code: 'ENGINE_UNAVAILABLE'
    });
  });

  it('rejects relative executable paths', () => {
    expect(() => execute('', { executable: 'node' })).toThrow(
      'INVALID_LOCAL_PROCESS_CONFIGURATION'
    );
  });

  it('rejects relative working directories', () => {
    expect(() => execute('', { directory: 'relative' })).toThrow(
      'INVALID_LOCAL_PROCESS_CONFIGURATION'
    );
  });

  it.each([0, -1, 1.5, Infinity, NaN])(
    'rejects invalid timeout %s',
    (timeoutMs) => {
      expect(() => execute('', { timeoutMs })).toThrow(
        'INVALID_LOCAL_PROCESS_CONFIGURATION'
      );
    }
  );

  it.each([0, -1, 1.5, Infinity, NaN])(
    'rejects invalid output limit %s',
    (maxOutputBytes) => {
      expect(() => execute('', { maxOutputBytes })).toThrow(
        'INVALID_LOCAL_PROCESS_CONFIGURATION'
      );
    }
  );

  it('enforces the combined output limit', async () => {
    await expect(
      execute(
        `
        process.stdout.write('123456');
        process.stderr.write('abcdef');
        setTimeout(() => {}, 30000);
        `,
        {
          maxOutputBytes: 10,
          captureStderr: true
        }
      )
    ).rejects.toMatchObject({
      code: 'OUTPUT_LIMIT'
    });
  }, 15000);

  it('enforces the stderr limit independently', async () => {
    await expect(
      execute(
        `
        process.stderr.write('x'.repeat(10000));
        setTimeout(() => {}, 30000);
        `,
        {
          maxOutputBytes: 100,
          captureStderr: true
        }
      )
    ).rejects.toMatchObject({
      code: 'OUTPUT_LIMIT'
    });
  }, 15000);

  it('terminates timed-out processes', async () => {
    await expect(
      execute(`setTimeout(() => {}, 30000)`, { timeoutMs: 300 })
    ).rejects.toMatchObject({
      code: 'TIMEOUT'
    });
  }, 15000);

  it('rejects previously cancelled operations', () => {
    const controller = new AbortController();

    controller.abort();

    expect(() => execute('', { signal: controller.signal })).toThrow();
  });

  it('preserves special characters without shell interpretation', async () => {
    const value = '¿Hola? & | $HOME "texto"';

    const result = await execute('', {
      args: ['-e', 'process.stdout.write(process.argv[1])', value]
    });

    expect(result.stdout.toString()).toBe(value);
  });
});
