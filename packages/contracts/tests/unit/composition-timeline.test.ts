import { describe, expect, it } from 'vitest';

import { getTimeRangeOffsetMs } from '../../src/index.js';

describe('getTimeRangeOffsetMs', () => {
  it.each([
    [2000, 0],
    [2500, 500],
    [3000, 1000],
    [3999, 1999]
  ])('returns the offset for active time %s', (timeMs, expected) => {
    expect(getTimeRangeOffsetMs(2000, 2000, timeMs)).toBe(expected);
  });

  it.each([-1, 0, 1999, 4000, 4001])(
    'returns null outside the active interval: %s',
    (timeMs) => {
      expect(getTimeRangeOffsetMs(2000, 2000, timeMs)).toBeNull();
    }
  );

  it.each([
    0.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1
  ])('rejects an invalid evaluation time: %s', (timeMs) => {
    expect(getTimeRangeOffsetMs(0, 1000, timeMs)).toBeNull();
  });

  it.each([
    [-1, 1000],
    [0.5, 1000],
    [Number.NaN, 1000],
    [Number.POSITIVE_INFINITY, 1000],
    [0, 0],
    [0, -1],
    [0, 1.5],
    [0, Number.NaN],
    [0, Number.POSITIVE_INFINITY],
    [Number.MAX_SAFE_INTEGER, 1]
  ])(
    'rejects an invalid range with start %s and duration %s',
    (startMs, durationMs) => {
      expect(getTimeRangeOffsetMs(startMs, durationMs, 0)).toBeNull();
    }
  );

  it('supports intervals starting at zero', () => {
    expect(getTimeRangeOffsetMs(0, 1000, 0)).toBe(0);
    expect(getTimeRangeOffsetMs(0, 1000, 999)).toBe(999);
    expect(getTimeRangeOffsetMs(0, 1000, 1000)).toBeNull();
  });

  it('supports a one-millisecond interval', () => {
    expect(getTimeRangeOffsetMs(500, 1, 499)).toBeNull();
    expect(getTimeRangeOffsetMs(500, 1, 500)).toBe(0);
    expect(getTimeRangeOffsetMs(500, 1, 501)).toBeNull();
  });

  it('supports ranges ending at the maximum safe integer', () => {
    const startMs = Number.MAX_SAFE_INTEGER - 4;

    expect(getTimeRangeOffsetMs(startMs, 4, startMs)).toBe(0);

    expect(getTimeRangeOffsetMs(startMs, 4, Number.MAX_SAFE_INTEGER - 1)).toBe(
      3
    );

    expect(
      getTimeRangeOffsetMs(startMs, 4, Number.MAX_SAFE_INTEGER)
    ).toBeNull();
  });
});
