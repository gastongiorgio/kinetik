import type { CompositionTimeline, PlannedScene } from "../composition/build-timeline.js";

type FadeScene = Pick<
  PlannedScene,
  "startFrame" | "endFrame" | "fadeInFrames" | "fadeOutFrames"
>;

type FadeTimeline = Pick<CompositionTimeline, "fps" | "totalFrames"> & {
  scenes: readonly FadeScene[];
};

export interface FadeCue {
  startFrame: number;
  durationFrames: number;
  startSeconds: number;
  durationSeconds: number;
  fromOpacity: 0 | 1;
  toOpacity: 0 | 1;
}

export interface FadeTransitionPlan {
  totalFrames: number;
  durationSeconds: number;
  cues: FadeCue[];
}

/**
 * Convierte los fundidos planificados por escena
 * en instrucciones de opacidad para una capa superior.
 *
 * No modifica la duración ni la posición de las escenas.
 * No crea animaciones para los cortes directos.
 */
export function buildFadeTransitionPlan(timeline: FadeTimeline): FadeTransitionPlan {
  const cues: FadeCue[] = [];

  function addCue(
    startFrame: number,
    durationFrames: number,
    fromOpacity: 0 | 1,
    toOpacity: 0 | 1,
  ): void {
    cues.push({
      startFrame,
      durationFrames,
      startSeconds: startFrame / timeline.fps,
      durationSeconds: durationFrames / timeline.fps,
      fromOpacity,
      toOpacity,
    });
  }

  for (const scene of timeline.scenes) {
    // Al comenzar una escena, la capa desaparece gradualmente.
    if (scene.fadeInFrames > 0) {
      addCue(
        scene.startFrame,
        scene.fadeInFrames,
        1,
        0,
      );
    }

    // Al finalizar una escena, la capa aparece gradualmente.
    if (scene.fadeOutFrames > 0) {
      addCue(
        scene.endFrame - scene.fadeOutFrames,
        scene.fadeOutFrames,
        0,
        1,
      );
    }
  }

  return {
    totalFrames: timeline.totalFrames,
    durationSeconds: timeline.totalFrames / timeline.fps,
    cues,
  };
}