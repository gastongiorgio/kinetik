import {
  transcriptionMethodSchema,
  type TranscriptionMethod,
  type TranscriptionWarning,
  type TranscriptionWord
} from '@kinetik/contracts';

import { normalizeWordTimings } from '../../domain/normalize-word-timings.js';
import { extractDtwWords } from './extract-dtw-words.js';
import { whisperOutputSchema } from './whisper-output.schema.js';

export interface ParsedWhisperOutput {
  text: string;
  words: TranscriptionWord[];
  warnings: TranscriptionWarning[];
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/gu, ' ');
}

export function parseWhisperOutput(
  raw: unknown,
  method: TranscriptionMethod,
  durationMs: number
): ParsedWhisperOutput {
  const validatedMethod = transcriptionMethodSchema.parse(method);
  const output = whisperOutputSchema.parse(raw);

  const warnings: TranscriptionWarning[] = [];

  const segments = output.transcription.filter((segment) => {
    if (segment.text.trim()) {
      return true;
    }

    warnings.push({
      code: 'EMPTY_SEGMENT',
      message: 'An empty transcription segment was ignored.'
    });

    return false;
  });

  if (segments.length === 0) {
    throw new Error('NO_SPEECH');
  }

  const originalText = normalizeText(
    segments.map((segment) => segment.text).join(' ')
  );

  const candidates =
    validatedMethod === 'DTW'
      ? extractDtwWords(segments, durationMs)
      : segments.map((segment) => ({
          text: normalizeText(segment.text),
          startMs: segment.offsets.from,
          endMs: segment.offsets.to
        }));

  const reconstructedText = candidates.map((word) => word.text).join(' ');

  if (originalText !== reconstructedText) {
    throw new Error('TRANSCRIPTION_TEXT_MISMATCH');
  }

  const normalized = normalizeWordTimings(candidates, durationMs);

  return {
    text: reconstructedText,
    words: normalized.words,
    warnings: [...warnings, ...normalized.warnings]
  };
}
