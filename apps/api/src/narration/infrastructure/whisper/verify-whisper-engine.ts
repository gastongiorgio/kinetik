import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { lstat } from 'node:fs/promises';

import { runLocalProcess } from '../../../shared/infrastructure/process/run-local-process.js';

import { TranscriptionError } from '../../application/ports/audio-transcriber.js';

import { WHISPER_MODEL_CHECKSUM } from './whisper-runtime.js';

export const WHISPER_VERSION = '1.9.6';

export interface VerifiedWhisperEngine {
  version: string;
  modelChecksum: string;
}

export async function verifyWhisperEngine(
  executable: string,
  modelPath: string,
  directory: string,
  signal?: AbortSignal
): Promise<VerifiedWhisperEngine> {
  signal?.throwIfAborted();

  const result = await runLocalProcess({
    executable,
    args: ['--version'],
    directory,
    timeoutMs: 10000,
    maxOutputBytes: 65536,
    captureStderr: true,
    signal
  });

  const output = [
    result.stdout.toString('utf8'),
    result.stderr.toString('utf8')
  ].join('\n');

  const version = output.match(/whisper\.cpp version:\s*(\S+)/)?.[1];

  if (version !== WHISPER_VERSION) {
    throw new TranscriptionError('ENGINE_UNAVAILABLE');
  }

  signal?.throwIfAborted();

  const hash = createHash('sha256');

  try {
    const information = await lstat(modelPath);

    if (!information.isFile() || information.size === 0) {
      throw new Error('INVALID_WHISPER_MODEL_FILE');
    }

    const stream = createReadStream(modelPath, {
      highWaterMark: 1024 * 1024,
      signal
    });

    for await (const chunk of stream) {
      signal?.throwIfAborted();
      hash.update(chunk);
    }
  } catch (error) {
    signal?.throwIfAborted();

    throw new TranscriptionError('ENGINE_UNAVAILABLE', {
      cause: error
    });
  }

  const modelChecksum = hash.digest('hex');

  if (modelChecksum !== WHISPER_MODEL_CHECKSUM) {
    throw new TranscriptionError('ENGINE_UNAVAILABLE');
  }

  return {
    version,
    modelChecksum
  };
}
