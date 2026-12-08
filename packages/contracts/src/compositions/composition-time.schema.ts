import { z } from 'zod';

export const compositionDurationMsSchema = z.number().int().positive();

export const compositionStartMsSchema = z.number().int().nonnegative();

export function isCompositionTimeRangeSafe(
  startMs: number,
  durationMs: number
): boolean {
  return (
    Number.isSafeInteger(startMs) &&
    Number.isSafeInteger(durationMs) &&
    startMs >= 0 &&
    durationMs > 0 &&
    durationMs <= Number.MAX_SAFE_INTEGER - startMs
  );
}
