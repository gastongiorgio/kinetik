import {
  transcriptionLanguageSchema,
  transcriptionMethodSchema,
  type TranscriptionMethod
} from '@kinetik/contracts';

import { WHISPER_MODEL } from './whisper-runtime.js';

export interface WhisperArguments {
  modelPath: string;
  audioPath: string;
  outputPrefix: string;
  language: string;
  method: TranscriptionMethod;
  threads: number;
}

export function buildWhisperArguments(options: WhisperArguments): string[] {
  const language = transcriptionLanguageSchema.parse(options.language);

  const method = transcriptionMethodSchema.parse(options.method);

  if (
    !Number.isSafeInteger(options.threads) ||
    options.threads < 1 ||
    options.threads > 64
  ) {
    throw new Error('INVALID_WHISPER_THREAD_COUNT');
  }

  const args = [
    '-m',
    options.modelPath,
    '-f',
    options.audioPath,
    '-l',
    language,
    '-t',
    String(options.threads),
    '-ng'
  ];

  if (method === 'DTW') {
    args.push('-nfa', '-dtw', WHISPER_MODEL);
  } else {
    args.push('-ml', '1', '-sow');
  }

  args.push('-ojf', '-of', options.outputPrefix);

  return args;
}
