import {
  mediaTestSchema,
  type MediaTestConfig,
  type MediaResource,
  type MediaScene,
  type VisualStyle,
} from "../schemas/media-test.schema.js";

export interface PlannedScene {
  id: string;
  index: number;
  title: string;
  resource: MediaResource;
  fit: NonNullable<MediaScene["fit"]>;

  startFrame: number;
  endFrame: number;
  durationFrames: number;

  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;

  fadeInFrames: number;
  fadeOutFrames: number;

  fadeInSeconds: number;
  fadeOutSeconds: number;
}

export interface CompositionTimeline {
  visualStyle: VisualStyle;
  width: number;
  height: number;
  fps: number;
  totalFrames: number;
  durationSeconds: number;
  scenes: PlannedScene[];
}

/**
 * Construye una línea temporal determinista a partir
 * de la configuración multimedia.
 *
 * Los límites temporales se calculan en fotogramas enteros.
 *
 * El fotograma inicial es inclusivo y el final exclusivo.
 * Las escenas son consecutivas y no se superponen.
 *
 * Las transiciones de fundido ocurren dentro de la
 * duración asignada a cada escena.
 *
 * No realiza operaciones de entrada/salida ni depende
 * de un motor de renderizado específico.
 */
export function buildTimeline(input: MediaTestConfig): CompositionTimeline {
  const config = mediaTestSchema.parse(input);

  const {
    width,
    height,
    fps,
  } = config.canvas;

  const transition = config.preferences.transition;

  const fadeFrames =
    transition.type === "fade"
      ? transition.durationFrames
      : 0;

  let cursor = 0;

  const scenes: PlannedScene[] = config.scenes.map(
    (scene, index) => {
      const startFrame = cursor;

      const endFrame =
        startFrame + scene.durationFrames;

      const fadeInFrames =
        index > 0 ? fadeFrames : 0;

      const fadeOutFrames =
        index < config.scenes.length - 1
          ? fadeFrames
          : 0;

      cursor = endFrame;

      return {
        id: scene.id,
        index,
        title: scene.title,
        resource: scene.resource,

        fit: scene.fit ?? config.preferences.fit,

        startFrame,
        endFrame,
        durationFrames: scene.durationFrames,

        startSeconds: startFrame / fps,
        endSeconds: endFrame / fps,
        durationSeconds: scene.durationFrames / fps,

        fadeInFrames,
        fadeOutFrames,

        fadeInSeconds: fadeInFrames / fps,
        fadeOutSeconds: fadeOutFrames / fps,
      };
    },
  );

  return {
    visualStyle: config.visualStyle,
    width,
    height,
    fps,
    totalFrames: cursor,
    durationSeconds: cursor / fps,
    scenes,
  };
}
