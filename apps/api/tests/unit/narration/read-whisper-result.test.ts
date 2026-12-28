import { mkdtemp, rm, writeFile, truncate } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { readWhisperResult } from '../../../src/narration/infrastructure/whisper/read-whisper-result.js';

describe('readWhisperResult', () => {
  let directory: string;
  let file: string;

  const dtw = Buffer.from('whisper: dtw = 1');
  const conventional = Buffer.from('whisper: dtw = 0');
  const incompatible = { code: 'RESULT_INCOMPATIBLE' };

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'kinetik-result-'));
    file = join(directory, 'result.json');
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('reads DTW output', async () => {
    await writeFile(file, '{"text":"Hola"}');

    await expect(readWhisperResult(file, dtw, 'DTW')).resolves.toEqual({
      rawOutput: { text: 'Hola' },
      dtwEnabled: true
    });
  });

  it('reads conventional output', async () => {
    await writeFile(file, '{}');

    await expect(
      readWhisperResult(file, conventional, 'CONVENTIONAL')
    ).resolves.toEqual({
      rawOutput: {},
      dtwEnabled: false
    });
  });

  it('accepts UTF-8 BOM', async () => {
    await writeFile(file, '\uFEFF{"valid":true}');

    await expect(readWhisperResult(file, dtw, 'DTW')).resolves.toMatchObject({
      rawOutput: { valid: true }
    });
  });

  it('rejects missing DTW confirmation', async () => {
    await writeFile(file, '{}');

    await expect(
      readWhisperResult(file, Buffer.alloc(0), 'DTW')
    ).rejects.toMatchObject(incompatible);
  });

  it('rejects unexpected DTW activation', async () => {
    await writeFile(file, '{}');

    await expect(
      readWhisperResult(file, dtw, 'CONVENTIONAL')
    ).rejects.toMatchObject(incompatible);
  });

  it('rejects misleading DTW diagnostics', async () => {
    await writeFile(file, '{}');

    await expect(
      readWhisperResult(file, Buffer.from('dtw = 10'), 'DTW')
    ).rejects.toMatchObject(incompatible);
  });

  it('rejects missing files', async () => {
    await expect(readWhisperResult(file, dtw, 'DTW')).rejects.toMatchObject(
      incompatible
    );
  });

  it('rejects directories', async () => {
    await expect(
      readWhisperResult(directory, dtw, 'DTW')
    ).rejects.toMatchObject(incompatible);
  });

  it.each(['', '{', 'invalid'])(
    'rejects invalid content %j',
    async (content) => {
      await writeFile(file, content);

      await expect(readWhisperResult(file, dtw, 'DTW')).rejects.toMatchObject(
        incompatible
      );
    }
  );

  it('rejects oversized files', async () => {
    await writeFile(file, '{}');
    await truncate(file, 32 * 1024 * 1024 + 1);

    await expect(readWhisperResult(file, dtw, 'DTW')).rejects.toMatchObject(
      incompatible
    );
  });

  it('respects cancellation before reading', async () => {
    const controller = new AbortController();
    const reason = new Error('Cancelled');
    controller.abort(reason);

    await expect(
      readWhisperResult(file, dtw, 'DTW', controller.signal)
    ).rejects.toBe(reason);
  });
});
