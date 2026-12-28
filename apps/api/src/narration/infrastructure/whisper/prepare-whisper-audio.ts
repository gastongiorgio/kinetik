import { lstat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { runLocalProcess } from '../../../shared/infrastructure/process/run-local-process.js';

import { TranscriptionError } from '../../application/ports/audio-transcriber.js';

const MAX_INPUT_BYTES = 512 * 1024 * 1024;
const MAX_PREPARED_BYTES = 512 * 1024 * 1024;

export const WHISPER_SAMPLE_RATE = 16000;

export async function prepareWhisperAudio(
  executable: string,
  audio: Buffer,
  directory: string,
  signal?: AbortSignal
): Promise<string> {
  signal?.throwIfAborted();

  if (
    !Buffer.isBuffer(audio) ||
    audio.length === 0 ||
    audio.length > MAX_INPUT_BYTES
  ) {
    throw new TranscriptionError('SOURCE_UNAVAILABLE');
  }

  const source = join(directory, 'source.audio');
  const destination = join(directory, 'prepared.wav');

  try {
    await writeFile(source, audio, {
      flag: 'wx',
      mode: 0o600,
      signal
    });
  } catch (error) {
    signal?.throwIfAborted();

    throw new TranscriptionError('STORAGE_FAILED', {
      cause: error
    });
  }

  await runLocalProcess({
    executable,
    directory,
    timeoutMs: 120000,
    maxOutputBytes: 65536,
    signal,
    args: [
      '-hide_banner',
      '-nostdin',
      '-loglevel',
      'error',
      '-n',
      '-protocol_whitelist',
      'file',
      '-format_whitelist',
      'mov,mp3,wav',
      '-i',
      source,
      '-map',
      '0:a:0',
      '-vn',
      '-sn',
      '-dn',
      '-ar',
      String(WHISPER_SAMPLE_RATE),
      '-ac',
      '1',
      '-c:a',
      'pcm_s16le',
      '-fs',
      String(MAX_PREPARED_BYTES),
      destination
    ]
  });

  signal?.throwIfAborted();

  try {
    const information = await lstat(destination);

    if (
      !information.isFile() ||
      information.size <= 44 ||
      information.size >= MAX_PREPARED_BYTES
    ) {
      throw new Error('INVALID_PREPARED_AUDIO');
    }
  } catch (error) {
    throw new TranscriptionError('RESULT_INCOMPATIBLE', {
      cause: error
    });
  }

  return destination;
}
