import type { CompositionScene } from '@kinetik/contracts';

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

export function getSceneTimeRanges(
  scenes: readonly SceneTiming[]
): SceneTimeRange[] {
  let startMs = 0;

  return scenes.map((scene) => {
    if (
      !Number.isSafeInteger(scene.durationMs) ||
      scene.durationMs <= 0 ||
      scene.durationMs > Number.MAX_SAFE_INTEGER - startMs
    ) {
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

  const range = ranges.find(
    (candidate) => timeMs >= candidate.startMs && timeMs < candidate.endMs
  );

  if (!range) {
    return null;
  }

  return {
    ...range,
    localTimeMs: timeMs - range.startMs
  };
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
