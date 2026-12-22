import {
  transcriptionWordSchema,
  type TranscriptionWarning,
  type TranscriptionWord
} from '@kinetik/contracts';

const MINIMUM_DURATION_MS = 34;
const SHORT_DURATION_MS = 100;

export interface NormalizedWordTimings {
  words: TranscriptionWord[];
  warnings: TranscriptionWarning[];
}

export function normalizeWordTimings(
  candidates: readonly TranscriptionWord[],
  durationMs: number
): NormalizedWordTimings {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0) {
    throw new Error('INVALID_AUDIO_DURATION');
  }

  if (candidates.length === 0) {
    throw new Error('NO_SPEECH');
  }

  if (candidates.length * MINIMUM_DURATION_MS > durationMs) {
    throw new Error('INSUFFICIENT_AUDIO_DURATION');
  }

  const warnings: TranscriptionWarning[] = [];
  const words: TranscriptionWord[] = [];

  let previousEnd = 0;

  for (const [index, candidate] of candidates.entries()) {
    const { text, startMs, endMs } = candidate;

    if (!Number.isSafeInteger(startMs) || !Number.isSafeInteger(endMs)) {
      throw new Error('INVALID_TIMESTAMP_VALUE');
    }

    const originalDuration = endMs - startMs;

    if (startMs < 0 || endMs > durationMs || originalDuration <= 0) {
      warnings.push({
        code: 'INVALID_TIMESTAMP',
        message: 'Invalid original word interval.',
        wordIndex: index
      });
    }

    if (originalDuration < SHORT_DURATION_MS) {
      warnings.push({
        code: 'SHORT_DURATION',
        message: `Original duration: ${originalDuration} ms.`,
        wordIndex: index
      });
    }

    if (index > 0 && startMs < previousEnd) {
      warnings.push({
        code: 'OVERLAPPING_TIMESTAMPS',
        message: 'Word overlaps the preceding interval.',
        wordIndex: index
      });
    }

    // Reservar tiempo para todas las palabras restantes.
    const remaining = candidates.length - index - 1;

    const latestEnd = durationMs - remaining * MINIMUM_DURATION_MS;

    const latestStart = latestEnd - MINIMUM_DURATION_MS;

    const adjustedStart = Math.min(
      latestStart,
      Math.max(previousEnd, startMs, 0)
    );

    const adjustedEnd = Math.min(
      latestEnd,
      Math.max(adjustedStart + MINIMUM_DURATION_MS, endMs)
    );

    if (adjustedStart !== startMs || adjustedEnd !== endMs) {
      warnings.push({
        code: 'TIMESTAMP_ADJUSTED',
        message:
          `${startMs}-${endMs} ms adjusted to ` +
          `${adjustedStart}-${adjustedEnd} ms.`,
        wordIndex: index
      });
    }

    const word = transcriptionWordSchema.parse({
      text,
      startMs: adjustedStart,
      endMs: adjustedEnd
    });

    words.push(word);
    previousEnd = word.endMs;
  }

  return { words, warnings };
}
