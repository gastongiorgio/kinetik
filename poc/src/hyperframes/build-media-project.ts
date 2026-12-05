import { constants } from "node:fs";
import { copyFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { CompositionPreparationResult, PreparedComposition, PreparedScene } from "../composition/prepare-composition.js";
import { titlePreferencesSchema } from "../schemas/media-test.schema.js";

export interface MediaProjectResult {
  projectDirectory: string;
  indexPath: string;
}

export interface MediaProjectOptions {
  includeTitles?: boolean;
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
 *
 * Los valores opcionales ausentes no se incluyen.
 * Los valores numéricos iguales a cero se conservan.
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

      // Los clips pueden estar ocultos por el motor visual.
      // El contenedor temporal permite medirlos igualmente.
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

          const result = layoutEngine.layoutTextBlock(
            measurable,
            preferences,
            area,
          );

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
            console.warn(
              "[Kinetik] Title layout warning:",
              clip.id,
              result.warnings,
            );
          }
        }
      } finally {
        fixture.remove();
      }

      // Resultados disponibles para inspección y pruebas.
      globalThis.KinetikTitleLayoutResults = {
        area,
        results,
      };
    })();
  </script>`;
}

/**
 * Traduce el manifiesto a una composición HTML.
 *
 * Los títulos son opcionales para conservar la
 * compatibilidad con las composiciones anteriores.
 */
export function buildMediaProjectHtml(
  composition: PreparedComposition,
  options: MediaProjectOptions = {},
): string {
  if (!/^#[0-9a-fA-F]{6}$/.test(composition.backgroundColor)) {
    throw new Error("Invalid composition background color.");
  }

  const includeTitles = options.includeTitles ?? false;

  const mediaClips = composition.scenes
    .map((scene) => `    ${buildMediaClip(scene)}`)
    .join("\n");

  const titleClips = includeTitles
    ? composition.scenes.map(buildTitleClip).filter(Boolean).join("\n")
    : "";

  const titleAttributes = includeTitles
    ? buildTitleAttributes(composition)
    : "";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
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
  </style>
</head>

<body>
  <div
    id="main"
    data-composition-id="main"
    data-no-timeline
    data-start="0"
    data-duration="${composition.durationSeconds}"
    data-width="${composition.width}"
    data-height="${composition.height}"
    data-fps="${composition.fps}"
    ${titleAttributes}
  >
${mediaClips}
${titleClips}
  </div>
${includeTitles ? buildTitleRuntime() : ""}
</body>
</html>
`;
}

/**
 * Escribe el proyecto sin sobrescribir archivos existentes.
 *
 * Si los títulos están habilitados, incorpora una copia
 * local del motor de textos al directorio del proyecto.
 */
export async function writeMediaProject(
  prepared: CompositionPreparationResult,
  options: MediaProjectOptions = {},
): Promise<MediaProjectResult> {
  const indexPath = join(prepared.outputDirectory, "index.html");
  const html = buildMediaProjectHtml(prepared.composition, options);

  const textLayoutPath = join(prepared.outputDirectory, "assets", "text-layout.js");

  let textLayoutCreated = false;

  try {
    if (options.includeTitles) {
      const source = new URL("../composition/text-layout.js", import.meta.url);

      await copyFile(
        source,
        textLayoutPath,
        constants.COPYFILE_EXCL,
      );

      textLayoutCreated = true;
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
    if (textLayoutCreated) {
      try {
        await rm(textLayoutPath);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          "Media project generation and cleanup failed.",
        );
      }
    }

    throw error;
  }
}