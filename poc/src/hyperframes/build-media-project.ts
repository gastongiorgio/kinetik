import { constants } from "node:fs";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { CompositionPreparationResult, PreparedComposition, PreparedScene } from "../composition/prepare-composition.js";
import { titlePreferencesSchema } from "../schemas/media-test.schema.js";
import { buildFadeTransitionPlan, type FadeTransitionPlan } from "./build-fade-transition.js";

export interface MediaProjectResult {
  projectDirectory: string;
  indexPath: string;
}

export interface MediaProjectOptions {
  includeTitles?: boolean;
  includeTransitions?: boolean;
}

/**
 * Protege los textos incorporados al documento HTML.
 */
function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Genera un recurso multimedia temporizado.
 */
function buildMediaClip(scene: PreparedScene): string {
  const assetName = `scene-${String(scene.index + 1).padStart(3, "0")}`;
  const extension = scene.asset.type === "image" ? "png" : "mp4";
  const expectedPath = `assets/${assetName}.${extension}`;

  if (scene.asset.path !== expectedPath) {
    throw new Error(`Invalid prepared asset path in scene "${scene.id}".`);
  }

  const attributes = [
    `id="media-${assetName}"`,
    'class="clip media-clip"',
    `data-start="${scene.startSeconds}"`,
    `data-duration="${scene.durationSeconds}"`,
    'data-track-index="0"',
    `src="${scene.asset.path}"`,
  ].join(" ");

  if (scene.asset.type === "image") {
    return `<img ${attributes} alt="" />`;
  }

  // El recurso ya fue recortado por FFmpeg.
  return [
    `<video ${attributes}`,
    'data-media-start="0"',
    'preload="auto"',
    "muted",
    "playsinline></video>",
  ].join(" ");
}

/**
 * Genera un título asociado a una escena.
 * Los títulos vacíos no generan clips.
 */
function buildTitleClip(scene: PreparedScene): string {
  if (!scene.title.trim()) {
    return "";
  }

  const clipId = `title-scene-${String(scene.index + 1).padStart(3, "0")}`;

  return `
    <div
      id="${clipId}"
      class="clip title-clip"
      data-start="${scene.startSeconds}"
      data-duration="${scene.durationSeconds}"
      data-track-index="1"
    >
      <div class="title-text">${escapeHtml(scene.title)}</div>
    </div>`;
}

/**
 * Valida y traslada las preferencias del título
 * a los atributos de la composición HTML.
 */
function buildTitleAttributes(composition: PreparedComposition): string {
  const preferences = titlePreferencesSchema.parse(composition.titlePreferences);

  const entries = [
    ["position", preferences.position],
    ["size", preferences.size],
    ["alignment", preferences.alignment],
    ["color", preferences.color],
    ["font-family", preferences.fontFamily],
    ["font-weight", preferences.fontWeight],
    ["font-size", preferences.fontSize],
    ["x", preferences.x],
    ["y", preferences.y],
    ["block-width", preferences.blockWidth],
    ["line-height", preferences.lineHeight],
    ["background-color", preferences.backgroundColor],
    ["background-opacity", preferences.backgroundOpacity],
    ["border-radius", preferences.borderRadius],
  ] as const;

  return entries
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `data-title-${name}="${escapeHtml(String(value))}"`)
    .join("\n    ");
}

/**
 * Estilos independientes para la capa de títulos.
 */
function buildTitleStyles(): string {
  return `
    .title-clip {
      position: absolute;
      inset: 0;
      z-index: 1;
      pointer-events: none;
    }

    .title-text {
      background: rgba(0, 0, 0, 0.72);
      border-radius: 12px;
    }
  `;
}

/**
 * Ejecuta el motor de textos reutilizable.
 *
 * Utiliza un contenedor temporal de medición para evitar
 * depender de la visibilidad temporal de los clips.
 */
function buildTitleRuntime(): string {
  return `
  <script src="./assets/text-layout.js"></script>

  <script>
    "use strict";

    (function () {
      const root = document.getElementById("main");
      const layoutEngine = globalThis.KinetikTextLayout;

      if (!root || !layoutEngine) {
        throw new Error("Text layout engine is unavailable.");
      }

      const width = Number(root.dataset.width);
      const height = Number(root.dataset.height);

      // Zona segura provisional basada en el perfil de Canva.
      const left = Math.ceil(width * 80 / 1080);
      const right = Math.floor(width * 860 / 1080);
      const top = Math.ceil(height * 220 / 1920);
      const bottom = Math.floor(height * 1560 / 1920);

      const area = {
        x: left,
        y: top,
        width: right - left,
        height: bottom - top,
      };

      // Distingue valores ausentes de valores iguales a cero.
      function readNumber(name) {
        const value = root.dataset[name];

        if (value === undefined) {
          return undefined;
        }

        const parsed = Number(value);

        if (!Number.isFinite(parsed)) {
          throw new Error("Invalid numeric title preference: " + name);
        }

        return parsed;
      }

      const preferences = {
        position: root.dataset.titlePosition,
        size: root.dataset.titleSize,
        alignment: root.dataset.titleAlignment,
        color: root.dataset.titleColor,

        fontFamily: root.dataset.titleFontFamily,
        fontWeight: readNumber("titleFontWeight"),
        fontSize: readNumber("titleFontSize"),

        x: readNumber("titleX"),
        y: readNumber("titleY"),
        blockWidth: readNumber("titleBlockWidth"),

        lineHeight: readNumber("titleLineHeight"),

        backgroundColor: root.dataset.titleBackgroundColor,
        backgroundOpacity: readNumber("titleBackgroundOpacity"),
        borderRadius: readNumber("titleBorderRadius"),
      };

      const results = [];

      const fixture = document.createElement("div");

      Object.assign(fixture.style, {
        position: "absolute",
        left: "-10000px",
        top: "0",
        width: width + "px",
        height: height + "px",
        visibility: "hidden",
        pointerEvents: "none",
      });

      document.body.appendChild(fixture);

      try {
        const clips = root.querySelectorAll(".title-clip");

        for (const clip of clips) {
          const title = clip.querySelector(".title-text");

          if (!title) {
            continue;
          }

          const measurable = title.cloneNode(true);

          fixture.appendChild(measurable);

          const result = layoutEngine.layoutTextBlock(measurable, preferences, area);

          title.style.cssText = measurable.style.cssText;
          measurable.remove();

          if (!result) {
            continue;
          }

          results.push({
            clipId: clip.id,
            ...result,
          });

          if (!result.fits) {
            console.warn("[Kinetik] Title layout warning:", clip.id, result.warnings);
          }
        }
      } finally {
        fixture.remove();
      }

      globalThis.KinetikTitleLayoutResults = {
        area,
        results,
      };
    })();
  </script>`;
}

/**
 * Obtiene el plan de fundidos cuando las transiciones
 * están habilitadas y existen animaciones pendientes.
 *
 * Los cortes directos no requieren GSAP.
 */
function getActiveFadePlan(
  composition: PreparedComposition,
  options: MediaProjectOptions,
): FadeTransitionPlan | undefined {
  if (!options.includeTransitions) {
    return undefined;
  }

  const plan = buildFadeTransitionPlan(composition);

  return plan.cues.length > 0 ? plan : undefined;
}

/**
 * Estilos de la capa superior de transición.
 *
 * Cubre tanto los recursos multimedia como los títulos.
 */
function buildFadeStyles(backgroundColor: string): string {
  return `
    .transition-overlay {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      z-index: 2;
      opacity: 0;
      background: ${backgroundColor};
      pointer-events: none;
    }
  `;
}

/**
 * Genera una capa temporizada durante toda la producción.
 */
function buildFadeClip(plan: FadeTransitionPlan): string {
  return `
    <div
      id="transition-overlay"
      class="clip transition-overlay"
      data-start="0"
      data-duration="${plan.durationSeconds}"
      data-track-index="2"
      aria-hidden="true"
    ></div>`;
}

/**
 * Traduce el plan de fundidos a una línea temporal GSAP.
 *
 * GSAP se carga previamente dentro de head para evitar
 * la excepción observada durante HyperFrames Check.
 *
 * La animación permanece pausada para permitir que
 * HyperFrames controle el tiempo de forma determinista.
 */
function buildFadeRuntime(plan: FadeTransitionPlan): string {
  return `
  <script>
    "use strict";

    (function () {
      const gsap = globalThis.gsap;
      const overlay = document.getElementById("transition-overlay");

      if (!gsap || !overlay) {
        throw new Error("Fade transition runtime is unavailable.");
      }

      const plan = ${JSON.stringify(plan)};
      const timeline = gsap.timeline({ paused: true });

      // Estado inicial completamente transparente.
      timeline.set(overlay, { opacity: 0 }, 0);

      // Mantiene la duración completa de la composición,
      // incluso después de finalizar el último fundido.
      const clock = { progress: 0 };

      timeline.to(clock, {
        progress: 1,
        duration: plan.durationSeconds,
        ease: "none",
      }, 0);

      for (const cue of plan.cues) {
        timeline.fromTo(
          overlay,
          { opacity: cue.fromOpacity },
          {
            opacity: cue.toOpacity,
            duration: cue.durationSeconds,
            ease: "none",
            immediateRender: false,
          },
          cue.startSeconds,
        );
      }

      // Registra la línea temporal principal de HyperFrames.
      window.__timelines = window.__timelines || {};
      window.__timelines["main"] = timeline;

      timeline.seek(0);
    })();
  </script>`;
}

/**
 * Traduce el manifiesto a una composición HTML.
 *
 * Los títulos y transiciones son opcionales para conservar
 * la compatibilidad con las composiciones anteriores.
 */
export function buildMediaProjectHtml(
  composition: PreparedComposition,
  options: MediaProjectOptions = {},
): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(composition.backgroundColor)) {
    throw new Error("Invalid composition background color.");
  }

  const includeTitles = options.includeTitles ?? false;
  const fadePlan = getActiveFadePlan(composition, options);

  const mediaClips = composition.scenes
    .map((scene) => `    ${buildMediaClip(scene)}`)
    .join("\n");

  const titleClips = includeTitles
    ? composition.scenes.map(buildTitleClip).filter(Boolean).join("\n")
    : "";

  const titleAttributes = includeTitles ? buildTitleAttributes(composition) : "";
  const transitionClip = fadePlan ? buildFadeClip(fadePlan) : "";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  ${fadePlan ? '<script src="./assets/gsap.min.js"></script>' : ""}
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0"
  />
  <title>Kinetik Media Composition</title>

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
    }

    ${includeTitles ? buildTitleStyles() : ""}
    ${fadePlan ? buildFadeStyles(composition.backgroundColor) : ""}
  </style>
</head>

<body>
  <div
    id="main"
    data-composition-id="main"
    ${fadePlan ? "" : "data-no-timeline"}
    data-start="0"
    data-duration="${composition.durationSeconds}"
    data-width="${composition.width}"
    data-height="${composition.height}"
    data-fps="${composition.fps}"
    ${titleAttributes}
  >
${mediaClips}
${titleClips}
${transitionClip}
  </div>
${includeTitles ? buildTitleRuntime() : ""}
${fadePlan ? buildFadeRuntime(fadePlan) : ""}
</body>
</html>
`;
}

/**
 * Escribe el proyecto sin sobrescribir archivos existentes.
 *
 * Incorpora únicamente los scripts locales necesarios
 * para las funcionalidades habilitadas.
 */
export async function writeMediaProject(
  prepared: CompositionPreparationResult,
  options: MediaProjectOptions = {},
): Promise<MediaProjectResult> {
  const indexPath = join(prepared.outputDirectory, "index.html");
  const html = buildMediaProjectHtml(prepared.composition, options);
  const fadePlan = getActiveFadePlan(prepared.composition, options);

  const createdScripts: string[] = [];

  /**
   * Copia un script y registra los archivos creados
   * para poder limpiar la operación si falla.
   */
  async function copyScript(source: URL, name: string): Promise<void> {
    const destination = join(prepared.outputDirectory, "assets", name);

    await copyFile(source, destination, constants.COPYFILE_EXCL);

    createdScripts.push(destination);
  }

  try {
    if (options.includeTitles) {
      const source = new URL("../composition/text-layout.js", import.meta.url);

      await copyScript(source, "text-layout.js");
    }

    if (fadePlan) {
      const source = new URL("../../node_modules/gsap/dist/gsap.min.js", import.meta.url);

      await copyScript(source, "gsap.min.js");
    }

    await writeFile(indexPath, html, {
      encoding: "utf8",
      flag: "wx",
    });

    return {
      projectDirectory: prepared.outputDirectory,
      indexPath,
    };
  } catch (error) {
    const cleanupErrors: unknown[] = [];

    // Elimina únicamente los scripts creados por esta operación.
    for (const path of createdScripts.reverse()) {
      try {
        await rm(path);
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError);
      }
    }

    if (cleanupErrors.length > 0) {
      throw new AggregateError(
        [error, ...cleanupErrors],
        "Media project generation and cleanup failed.",
      );
    }

    throw error;
  }
}