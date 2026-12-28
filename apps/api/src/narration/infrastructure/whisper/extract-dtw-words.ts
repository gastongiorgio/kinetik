import type { TranscriptionWord } from '@kinetik/contracts';

import type { WhisperSegment } from './whisper-output.schema.js';

interface WordStart {
  text: string;
  startMs: number;
}

export function extractDtwWords(
  segments: readonly WhisperSegment[],
  durationMs: number
): TranscriptionWord[] {
  const words: WordStart[] = [];

  for (const segment of segments) {
    if (!segment.tokens?.length) {
      throw new Error('MISSING_DTW_TOKENS');
    }

    let startsNewWord = true;

    for (const token of segment.tokens) {
      const timestamp = token.t_dtw;

      const controlToken =
        /^\[_[A-Z0-9_]+\]$/.test(token.text) && (timestamp ?? -1) < 0;

      if (controlToken) {
        continue;
      }

      if (!token.text.trim()) {
        startsNewWord = true;
        continue;
      }

      if (timestamp === undefined || timestamp < 0) {
        throw new Error('MISSING_TOKEN_TIMESTAMP');
      }

      const startMs = timestamp * 10;

      if (!Number.isSafeInteger(startMs)) {
        throw new Error('INVALID_TIMESTAMP_VALUE');
      }

      const previous = words.at(-1);

      if (startsNewWord || /^\s/u.test(token.text) || !previous) {
        words.push({
          text: token.text.trim(),
          startMs
        });
      } else {
        previous.text += token.text;
      }

      startsNewWord = /\s$/u.test(token.text);
    }
  }

  return words.map((word, index) => ({
    text: word.text,
    startMs: word.startMs,
    endMs: words[index + 1]?.startMs ?? durationMs
  }));
}
