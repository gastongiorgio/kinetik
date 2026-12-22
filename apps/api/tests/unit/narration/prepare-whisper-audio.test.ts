import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { runLocalProcess } from '../../../src/shared/infrastructure/process/run-local-process.js';
import { prepareWhisperAudio } from '../../../src/narration/infrastructure/whisper/prepare-whisper-audio.js';

vi.mock(
  '../../../src/shared/infrastructure/process/run-local-process.js',
  () => ({
    runLocalProcess: vi.fn()
  })
);

describe('prepareWhisperAudio', () => {
  let directory: string;
  let destination: string;
  let source: string;

  const executable = process.execPath;
  const audio = Buffer.from('original audio');
  const run = vi.mocked(runLocalProcess);

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'kinetik-audio-'));
    destination = join(directory, 'prepared.wav');
    source = join(directory, 'source.audio');

    run.mockReset();

    run.mockImplementation(async () => {
      await writeFile(destination, Buffer.alloc(128));
      return { stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    });
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('returns the prepared audio path', async () => {
    await expect(
      prepareWhisperAudio(executable, audio, directory)
    ).resolves.toBe(destination);
  });

  it('preserves the original audio bytes', async () => {
    await prepareWhisperAudio(executable, audio, directory);

    expect(await readFile(source)).toEqual(audio);
  });

  it('requests mono PCM16 audio at 16 kHz', async () => {
    await prepareWhisperAudio(executable, audio, directory);

    const args = run.mock.calls[0]![0].args;

    expect(args[args.indexOf('-ar') + 1]).toBe('16000');
    expect(args[args.indexOf('-ac') + 1]).toBe('1');
    expect(args[args.indexOf('-c:a') + 1]).toBe('pcm_s16le');
  });

  it('restricts protocols and input formats', async () => {
    await prepareWhisperAudio(executable, audio, directory);

    const args = run.mock.calls[0]![0].args;

    expect(args[args.indexOf('-protocol_whitelist') + 1]).toBe('file');
    expect(args[args.indexOf('-format_whitelist') + 1]).toBe('mov,mp3,wav');
    expect(args).toContain('-nostdin');
    expect(args).toContain('-n');
  });

  it('limits execution and output size', async () => {
    await prepareWhisperAudio(executable, audio, directory);

    const options = run.mock.calls[0]![0];

    expect(options.timeoutMs).toBe(120000);
    expect(options.maxOutputBytes).toBe(65536);
    expect(options.args[options.args.indexOf('-fs') + 1]).toBe('536870912');
  });

  it('rejects empty audio before execution', async () => {
    await expect(
      prepareWhisperAudio(executable, Buffer.alloc(0), directory)
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });

    expect(run).not.toHaveBeenCalled();
  });

  it('prevents overwriting existing source files', async () => {
    await writeFile(source, 'existing');

    await expect(
      prepareWhisperAudio(executable, audio, directory)
    ).rejects.toMatchObject({ code: 'STORAGE_FAILED' });

    expect(await readFile(source, 'utf8')).toBe('existing');
    expect(run).not.toHaveBeenCalled();
  });

  it('rejects missing output', async () => {
    run.mockResolvedValueOnce({
      stdout: Buffer.alloc(0),
      stderr: Buffer.alloc(0)
    });

    await expect(
      prepareWhisperAudio(executable, audio, directory)
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });
  });

  it.each([0, 44])('rejects incomplete output of %i bytes', async (size) => {
    run.mockImplementationOnce(async () => {
      await writeFile(destination, Buffer.alloc(size));
      return { stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    });

    await expect(
      prepareWhisperAudio(executable, audio, directory)
    ).rejects.toMatchObject({ code: 'RESULT_INCOMPATIBLE' });
  });

  it('propagates process failures', async () => {
    const failure = new Error('Conversion failed');
    run.mockRejectedValueOnce(failure);

    await expect(
      prepareWhisperAudio(executable, audio, directory)
    ).rejects.toBe(failure);
  });

  it('respects cancellation before execution', async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      prepareWhisperAudio(executable, audio, directory, controller.signal)
    ).rejects.toBe(controller.signal.reason);

    expect(run).not.toHaveBeenCalled();
  });
});
