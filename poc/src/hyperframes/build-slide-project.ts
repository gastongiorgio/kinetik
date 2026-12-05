import type { PreparedComposition, PreparedScene } from "../composition/prepare-composition.js";
import { buildOverlapTimeline, type OverlapTimeline, type OverlappingScene } from "./build-overlap-timeline.js";

export type SlideDirection = "left" | "right" | "up" | "down";

interface SlideOffset {
  x: number;
  y: number;
}

export interface SlideProject {
  html: string;
  timeline: OverlapTimeline;
  direction: SlideDirection;
}

/**
 * Calcula el desplazamiento final de la escena saliente.
 * La escena entrante comienza en la posición opuesta.
 */
function getSlideOffset(
  direction: SlideDirection,
  width: number,
  height: number,
): SlideOffset {
  switch (direction) {
    case "left":
      return { x: -width, y: 0 };

    case "right":
      return { x: width, y: 0 };

    case "up":
      return { x: 0, y: -height };

    case "down":
      return { x: 0, y: height };

    default:
      throw new Error("Invalid slide direction.");
  }
}

/**
 * Genera un clip multimedia con su posición inicial.
 */
function buildMediaClip(
  scene: PreparedScene,
  timing: OverlappingScene,
  offset: SlideOffset,
): string {
  const assetName = `scene-${String(timing.index + 1).padStart(3, "0")}`;
  const extension = scene.asset.type === "image" ? "png" : "mp4";
  const expectedPath = `assets/${assetName}.${extension}`;

  if (scene.asset.path !== expectedPath) {
    throw new Error(`Invalid prepared asset path in scene "${scene.id}".`);
  }

  const x = timing.index === 0 ? 0 : -offset.x;
  const y = timing.index === 0 ? 0 : -offset.y;

  const attributes = [
    `id="media-${assetName}"`,
    'class="clip media-clip"',
    `data-start="${timing.startSeconds}"`,
    `data-duration="${timing.durationSeconds}"`,
    `data-track-index="${timing.index}"`,
    `style="z-index: ${timing.index + 1}; transform: translate(${x}px, ${y}px);"`,
    `src="${scene.asset.path}"`,
  ].join(" ");

  if (scene.asset.type === "image") {
    return `<img ${attributes} alt="" />`;
  }

  return [
    `<video ${attributes}`,
    'data-media-start="0"',
    'preload="auto"',
    "muted",
    "playsinline></video>",
  ].join(" ");
}

/**
 * Construye las animaciones de desplazamiento.
 */
function buildSlideRuntime(
  timeline: OverlapTimeline,
  offset: SlideOffset,
): string {
  const plan = {
    durationSeconds: timeline.durationSeconds,
    sceneIndices: timeline.scenes.map(scene => scene.index),
    overlaps: timeline.overlaps,
    offset,
  };

  return `
  <script>
    "use strict";

    (function () {
      const gsap = globalThis.gsap;

      if (!gsap) {
        throw new Error("GSAP is unavailable.");
      }

      const plan = ${JSON.stringify(plan)};
      const timeline = gsap.timeline({ paused: true });

      const clock = { progress: 0 };

      // Conserva la duración completa del plan experimental.
      timeline.to(clock, {
        progress: 1,
        duration: plan.durationSeconds,
        ease: "none",
      }, 0);

      const outgoingEnd = {
        x: plan.offset.x,
        y: plan.offset.y,
      };

      const incomingStart = {
        x: -plan.offset.x,
        y: -plan.offset.y,
      };

      function getMediaClip(index) {
        const name = "scene-" + String(index + 1).padStart(3, "0");
        const element = document.getElementById("media-" + name);

        if (!element) {
          throw new Error("Missing media clip: " + name);
        }

        return element;
      }

      // Inicializa las posiciones de todas las escenas.
      for (const index of plan.sceneIndices) {
        timeline.set(
          getMediaClip(index),
          index === 0 ? { x: 0, y: 0 } : incomingStart,
          0,
        );
      }

      for (const overlap of plan.overlaps) {
        const outgoing = getMediaClip(overlap.outgoingSceneIndex);
        const incoming = getMediaClip(overlap.incomingSceneIndex);

        // Desplaza la escena saliente fuera del lienzo.
        timeline.fromTo(
          outgoing,
          { x: 0, y: 0 },
          {
            x: outgoingEnd.x,
            y: outgoingEnd.y,
            duration: overlap.durationSeconds,
            ease: "none",
            immediateRender: false,
          },
          overlap.startSeconds,
        );

        // Introduce la nueva escena simultáneamente.
        timeline.fromTo(
          incoming,
          incomingStart,
          {
            x: 0,
            y: 0,
            duration: overlap.durationSeconds,
            ease: "none",
            immediateRender: false,
          },
          overlap.startSeconds,
        );
      }

      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = timeline;

      timeline.seek(0);

      globalThis.KinetikSlidePlan = plan;
    })();
  </script>`;
}

/**
 * Genera una composición experimental con transiciones Slide.
 * No modifica el manifiesto ni incorpora títulos o audio.
 */
export function buildSlideProject(
  composition: PreparedComposition,
  overlapFrames: number,
  direction: SlideDirection = "left",
): SlideProject {
  if (!/^#[0-9a-fA-F]{6}$/.test(composition.backgroundColor)) {
    throw new Error("Invalid composition background color.");
  }

  const timeline = buildOverlapTimeline(composition, overlapFrames);

  if (timeline.overlaps.length === 0) {
    throw new Error("Slide requires overlapping scenes.");
  }

  const offset = getSlideOffset(direction, composition.width, composition.height);

  const mediaClips = timeline.scenes.map(timing => {
    const scene = composition.scenes[timing.index];

    if (!scene || scene.id !== timing.id || scene.index !== timing.index) {
      throw new Error("Invalid scene ordering.");
    }

    return `    ${buildMediaClip(scene, timing, offset)}`;
  }).join("\n");

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <script src="./assets/gsap.min.js"></script>

  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />

  <title>Kinetik - Experimental Slide</title>

  <style>
    * {
      box-sizing: border-box;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      width: ${composition.width}px;
      height: ${composition.height}px;
      overflow: hidden;
      background: ${composition.backgroundColor};
    }

    #main {
      position: relative;
      width: ${composition.width}px;
      height: ${composition.height}px;
      overflow: hidden;
      background: ${composition.backgroundColor};
    }

    .media-clip {
      position: absolute;
      display: block;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      margin: 0;
      padding: 0;
      border: 0;
      background: ${composition.backgroundColor};
    }
  </style>
</head>

<body>
  <div
    id="main"
    data-composition-id="main"
    data-start="0"
    data-duration="${timeline.durationSeconds}"
    data-width="${composition.width}"
    data-height="${composition.height}"
    data-fps="${timeline.fps}"
  >
${mediaClips}
  </div>
${buildSlideRuntime(timeline, offset)}
</body>
</html>
`;

  return {
    html,
    timeline,
    direction,
  };
}