import type { CompositionTimeline, PlannedScene } from "../composition/build-timeline.js";

type SourceScene = Pick<PlannedScene, "id" | "durationFrames">;

type SourceTimeline = Pick<CompositionTimeline, "fps"> & {
  scenes: readonly SourceScene[];
};

export interface OverlappingScene {
  id: string;
  index: number;

  startFrame: number;
  endFrame: number;
  durationFrames: number;

  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
}

export interface OverlapCue {
  outgoingSceneIndex: number;
  incomingSceneIndex: number;

  startFrame: number;
  endFrame: number;
  durationFrames: number;

  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
}

export interface OverlapTimeline {
  fps: number;

  originalTotalFrames: number;
  totalFrames: number;
  durationSeconds: number;

  scenes: OverlappingScene[];
  overlaps: OverlapCue[];
}

/**
 * Planificador experimental de escenas superpuestas.
 *
 * Conserva la duración individual de cada recurso,
 * pero reduce la duración total de la composición.
 *
 * Permite comprobar transiciones que requieren dos
 * escenas visibles simultáneamente, como Dissolve y Slide.
 *
 * No modifica la planificación original.
 */
export function buildOverlapTimeline(
  timeline: SourceTimeline,
  overlapFrames: number,
): OverlapTimeline {
  const { fps, scenes: sourceScenes } = timeline;

  if (!Number.isSafeInteger(fps) || fps <= 0) {
    throw new Error("Invalid timeline frame rate.");
  }

  if (!Number.isSafeInteger(overlapFrames) || overlapFrames < 0) {
    throw new Error("Invalid overlap duration.");
  }

  if (sourceScenes.length === 0) {
    throw new Error("Timeline requires at least one scene.");
  }

  const scenes: OverlappingScene[] = [];
  const overlaps: OverlapCue[] = [];

  let originalTotalFrames = 0;
  let cursor = 0;

  for (const [index, source] of sourceScenes.entries()) {
    if (!Number.isSafeInteger(source.durationFrames) || source.durationFrames <= 0) {
      throw new Error(`Invalid duration in scene "${source.id}".`);
    }

    const incomingFrames = index > 0 ? overlapFrames : 0;

    const outgoingFrames = index < sourceScenes.length - 1
      ? overlapFrames
      : 0;

    // Evita que coincidan tres escenas simultáneamente.
    // Cada escena conserva al menos un fotograma propio.
    if (source.durationFrames <= incomingFrames + outgoingFrames) {
      throw new Error(`Scene "${source.id}" is too short for overlapping transitions.`);
    }

    const startFrame = cursor - incomingFrames;
    const endFrame = startFrame + source.durationFrames;

    const scene: OverlappingScene = {
      id: source.id,
      index,

      startFrame,
      endFrame,
      durationFrames: source.durationFrames,

      startSeconds: startFrame / fps,
      endSeconds: endFrame / fps,
      durationSeconds: source.durationFrames / fps,
    };

    scenes.push(scene);

    if (incomingFrames > 0) {
      overlaps.push({
        outgoingSceneIndex: index - 1,
        incomingSceneIndex: index,

        startFrame,
        endFrame: startFrame + incomingFrames,
        durationFrames: incomingFrames,

        startSeconds: startFrame / fps,
        endSeconds: (startFrame + incomingFrames) / fps,
        durationSeconds: incomingFrames / fps,
      });
    }

    originalTotalFrames += source.durationFrames;
    cursor = endFrame;
  }

  return {
    fps,
    originalTotalFrames,
    totalFrames: cursor,
    durationSeconds: cursor / fps,
    scenes,
    overlaps,
  };
}