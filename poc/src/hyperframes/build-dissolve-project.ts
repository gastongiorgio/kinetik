import type { PreparedComposition, PreparedScene } from "../composition/prepare-composition.js";
import { buildOverlapTimeline, type OverlapTimeline, type OverlappingScene } from "./build-overlap-timeline.js";

export interface DissolveProject {
  html: string;
  timeline: OverlapTimeline;
}

/**
 * Genera un recurso multimedia con su nueva
 * posición dentro de la línea temporal superpuesta.
 *
 * Cada recurso utiliza una pista independiente.
 */
function buildMediaClip(
  scene: PreparedScene,
  timing: OverlappingScene,
): string {
  const assetName = `scene-${String(timing.index + 1).padStart(3, "0")}`;
  const extension = scene.asset.type === "image" ? "png" : "mp4";
  const expectedPath = `assets/${assetName}.${extension}`;

  if (scene.asset.path !== expectedPath) {
    throw new Error(`Invalid prepared asset path in scene "${scene.id}".`);
  }

  const opacity = timing.index === 0 ? 1 : 0;
  const zIndex = timing.index + 1;

  const attributes = [
    `id="media-${assetName}"`,
    'class="clip media-clip"',
    `data-start="${timing.startSeconds}"`,
    `data-duration="${timing.durationSeconds}"`,
    `data-track-index="${timing.index}"`,
    `style="z-index: ${zIndex}; opacity: ${opacity};"`,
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
 * Genera la animación de fundido cruzado.
 *
 * La escena saliente permanece opaca mientras
 * aumenta la opacidad de la escena entrante.
 */
function buildDissolveRuntime(timeline: OverlapTimeline): string {
  return `
  <script>
    "use strict";

    (function () {
      const gsap = globalThis.gsap;

      if (!gsap) {
        throw new Error("GSAP is unavailable.");
      }

      const plan = ${JSON.stringify(timeline)};
      const timeline = gsap.timeline({ paused: true });

      const clock = { progress: 0 };

      // Conserva la duración completa de la producción.
      timeline.to(clock, {
        progress: 1,
        duration: plan.durationSeconds,
        ease: "none",
      }, 0);

      function getMediaClip(index) {
        const name = "scene-" + String(index + 1).padStart(3, "0");
        const element = document.getElementById("media-" + name);

        if (!element) {
          throw new Error("Missing media clip: " + name);
        }

        return element;
      }

      // Establece un estado inicial reproducible.
      for (const scene of plan.scenes) {
        timeline.set(
          getMediaClip(scene.index),
          { opacity: scene.index === 0 ? 1 : 0 },
          0,
        );
      }

      // Anima únicamente la escena entrante.
      for (const overlap of plan.overlaps) {
        const incoming = getMediaClip(overlap.incomingSceneIndex);

        timeline.fromTo(
          incoming,
          { opacity: 0 },
          {
            opacity: 1,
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

      // Facilita la inspección del experimento.
      globalThis.KinetikOverlapTimeline = plan;
    })();
  </script>`;
}

/**
 * Construye una composición experimental con fundidos
 * cruzados utilizando recursos previamente preparados.
 *
 * No modifica el manifiesto original.
 * No incorpora títulos ni audio en esta primera prueba.
 */
export function buildDissolveProject(
  composition: PreparedComposition,
  overlapFrames: number,
): DissolveProject {
  if (!/^#[0-9a-fA-F]{6}$/.test(composition.backgroundColor)) {
    throw new Error("Invalid composition background color.");
  }

  const timeline = buildOverlapTimeline(composition, overlapFrames);

  if (timeline.overlaps.length === 0) {
    throw new Error("Dissolve requires overlapping scenes.");
  }

  const mediaClips = timeline.scenes.map((timing) => {
    const scene = composition.scenes[timing.index];

    if (!scene || scene.id !== timing.id || scene.index !== timing.index) {
      throw new Error("Invalid scene ordering.");
    }

    return `    ${buildMediaClip(scene, timing)}`;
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

  <title>Kinetik - Experimental Dissolve</title>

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
${buildDissolveRuntime(timeline)}
</body>
</html>
`;

  return {
    html,
    timeline,
  };
}