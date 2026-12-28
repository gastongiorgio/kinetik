import { lstat, readFile } from 'node:fs/promises';

import type { TranscriptionMethod } from '@kinetik/contracts';

import { TranscriptionError } from '../../application/ports/audio-transcriber.js';

const MAX_JSON_BYTES = 32 * 1024 * 1024;

export interface WhisperExecutionOutput {
  rawOutput: unknown;
  dtwEnabled: boolean;
}

export async function readWhisperResult(
  jsonPath: string,
  stderr: Buffer,
  method: TranscriptionMethod,
  signal?: AbortSignal
): Promise<WhisperExecutionOutput> {
  signal?.throwIfAborted();

  const diagnostics = stderr.toString('utf8');

  const dtwEnabled = /\bdtw\s*=\s*1\b/i.test(diagnostics);

  if (dtwEnabled !== (method === 'DTW')) {
    throw new TranscriptionError('RESULT_INCOMPATIBLE');
  }

  try {
    const information = await lstat(jsonPath);

    if (
      !information.isFile() ||
      information.isSymbolicLink() ||
      information.size === 0 ||
      information.size > MAX_JSON_BYTES
    ) {
      throw new Error('INVALID_WHISPER_OUTPUT_FILE');
    }

    const content = await readFile(jsonPath, { signal });

    if (content.length !== information.size) {
      throw new Error('WHISPER_OUTPUT_CHANGED');
    }

    const rawOutput: unknown = JSON.parse(
      content.toString('utf8').replace(/^\uFEFF/, '')
    );

    signal?.throwIfAborted();

    return {
      rawOutput,
      dtwEnabled
    };
  } catch (error) {
    signal?.throwIfAborted();

    throw new TranscriptionError('RESULT_INCOMPATIBLE', {
      cause: error
    });
  }
}
