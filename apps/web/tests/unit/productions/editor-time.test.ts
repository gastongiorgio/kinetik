import { describe, expect, it } from 'vitest';

import {
  getGlobalTimeMs,
  getSceneAtTime,
  getSceneTimeRanges,
  getTotalDurationMs
} from '@/features/productions/editor-time';

const firstSceneId = '550e8400-e29b-41d4-a716-446655440001';
const secondSceneId = '550e8400-e29b-41d4-a716-446655440002';
const thirdSceneId = '550e8400-e29b-41d4-a716-446655440003';

const scenes = [
  {
    id: firstSceneId,
    durationMs: 5000
  },
  {
    id: secondSceneId,
    durationMs: 7000
  },
  {
    id: thirdSceneId,
    durationMs: 3000
  }
] as const;

describe('editor temporal utilities', () => {
  describe('getSceneTimeRanges', () => {
    it('calculates consecutive global scene ranges', () => {
      expect(getSceneTimeRanges(scenes)).toEqual([
        {
          sceneId: firstSceneId,
          startMs: 0,
          endMs: 5000,
          durationMs: 5000
        },
        {
          sceneId: secondSceneId,
          startMs: 5000,
          endMs: 12000,
          durationMs: 7000
        },
        {
          sceneId: thirdSceneId,
          startMs: 12000,
          endMs: 15000,
          durationMs: 3000
        }
      ]);
    });

    it('recalculates ranges according to scene order', () => {
      const ranges = getSceneTimeRanges([scenes[2], scenes[0], scenes[1]]);

      expect(ranges.map((range) => range.startMs)).toEqual([0, 3000, 8000]);

      expect(ranges.map((range) => range.sceneId)).toEqual([
        thirdSceneId,
        firstSceneId,
        secondSceneId
      ]);
    });

    it('returns an empty list without scenes', () => {
      expect(getSceneTimeRanges([])).toEqual([]);
    });

    it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects an invalid duration: %s',
      (durationMs) => {
        expect(() =>
          getSceneTimeRanges([{ id: firstSceneId, durationMs }])
        ).toThrow(RangeError);
      }
    );

    it('rejects a total duration outside the safe integer range', () => {
      expect(() =>
        getSceneTimeRanges([
          {
            id: firstSceneId,
            durationMs: Number.MAX_SAFE_INTEGER
          },
          {
            id: secondSceneId,
            durationMs: 1
          }
        ])
      ).toThrow(RangeError);
    });
  });

  describe('getTotalDurationMs', () => {
    it('returns the sum of scene durations', () => {
      expect(getTotalDurationMs(scenes)).toBe(15000);
    });

    it('returns zero for an empty scene list', () => {
      expect(getTotalDurationMs([])).toBe(0);
    });

    it('accepts the maximum safe integer duration', () => {
      expect(
        getTotalDurationMs([
          {
            id: firstSceneId,
            durationMs: Number.MAX_SAFE_INTEGER
          }
        ])
      ).toBe(Number.MAX_SAFE_INTEGER);
    });
  });

  describe('getSceneAtTime', () => {
    const ranges = getSceneTimeRanges(scenes);

    it.each([
      [0, firstSceneId, 0],
      [4999, firstSceneId, 4999],
      [5000, secondSceneId, 0],
      [8000, secondSceneId, 3000],
      [11999, secondSceneId, 6999],
      [12000, thirdSceneId, 0],
      [14999, thirdSceneId, 2999]
    ])(
      'resolves global time %s to its scene and local time',
      (timeMs, sceneId, localTimeMs) => {
        expect(getSceneAtTime(ranges, timeMs)).toMatchObject({
          sceneId,
          localTimeMs
        });
      }
    );

    it.each([-1, 15000, 15001, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects an invalid or unavailable time: %s',
      (timeMs) => {
        expect(getSceneAtTime(ranges, timeMs)).toBeNull();
      }
    );

    it('returns null when no scene is available', () => {
      expect(getSceneAtTime([], 0)).toBeNull();
    });
  });

  describe('getGlobalTimeMs', () => {
    const ranges = getSceneTimeRanges(scenes);

    it('converts local scene time into global time', () => {
      expect(getGlobalTimeMs(ranges, secondSceneId, 3000)).toBe(8000);
    });

    it('accepts case-insensitive scene identifiers', () => {
      expect(getGlobalTimeMs(ranges, secondSceneId.toUpperCase(), 1000)).toBe(
        6000
      );
    });

    it('returns null for an unknown scene', () => {
      expect(getGlobalTimeMs(ranges, 'unknown', 0)).toBeNull();
    });

    it.each([-1, 7000, 7001, 0.5, Number.NaN, Number.POSITIVE_INFINITY])(
      'rejects invalid local time: %s',
      (localTimeMs) => {
        expect(getGlobalTimeMs(ranges, secondSceneId, localTimeMs)).toBeNull();
      }
    );

    it('preserves time when converting between local and global positions', () => {
      const position = getSceneAtTime(ranges, 8500);

      expect(position).not.toBeNull();

      if (!position) {
        throw new Error('Expected scene position.');
      }

      expect(
        getGlobalTimeMs(ranges, position.sceneId, position.localTimeMs)
      ).toBe(8500);
    });
  });
});
