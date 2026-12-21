import type { CompositionScene } from './composition-structure.schema.js';

import { isCompositionTimeRangeSafe } from './composition-time.schema.js';

type SceneTiming = Pick<CompositionScene, 'id' | 'durationMs'>;

export interface SceneTimeRange {
  sceneId: string;
  startMs: number;
  endMs: number;
  durationMs: number;
}

export interface SceneTimePosition extends SceneTimeRange {
  localTimeMs: number;
}

export function getTimeRangeOffsetMs(
  startMs: number,
  durationMs: number,
  timeMs: number
): number | null {
  if (
    !isCompositionTimeRangeSafe(startMs, durationMs) ||
    !Number.isSafeInteger(timeMs) ||
    timeMs < startMs
  ) {
    return null;
  }

  const offsetMs = timeMs - startMs;

  return offsetMs < durationMs ? offsetMs : null;
}

export function getSceneTimeRanges(
  scenes: readonly SceneTiming[]
): SceneTimeRange[] {
  let startMs = 0;

  return scenes.map((scene) => {
    if (!isCompositionTimeRangeSafe(startMs, scene.durationMs)) {
      throw new RangeError('Invalid scene duration.');
    }

    const endMs = startMs + scene.durationMs;

    const range: SceneTimeRange = {
      sceneId: scene.id,
      startMs,
      endMs,
      durationMs: scene.durationMs
    };

    startMs = endMs;

    return range;
  });
}

export function getTotalDurationMs(scenes: readonly SceneTiming[]): number {
  const ranges = getSceneTimeRanges(scenes);

  return ranges[ranges.length - 1]?.endMs ?? 0;
}

export function getSceneAtTime(
  ranges: readonly SceneTimeRange[],
  timeMs: number
): SceneTimePosition | null {
  if (!Number.isSafeInteger(timeMs) || timeMs < 0) {
    return null;
  }

  for (const range of ranges) {
    const localTimeMs = getTimeRangeOffsetMs(
      range.startMs,
      range.durationMs,
      timeMs
    );

    if (localTimeMs !== null) {
      return {
        ...range,
        localTimeMs
      };
    }
  }

  return null;
}

export function getGlobalTimeMs(
  ranges: readonly SceneTimeRange[],
  sceneId: string,
  localTimeMs: number
): number | null {
  if (!Number.isSafeInteger(localTimeMs) || localTimeMs < 0) {
    return null;
  }

  const normalizedId = sceneId.toLowerCase();

  const range = ranges.find(
    (candidate) => candidate.sceneId.toLowerCase() === normalizedId
  );

  if (!range || localTimeMs >= range.durationMs) {
    return null;
  }

  return range.startMs + localTimeMs;
}
