import { writeFile } from "node:fs/promises";
import { join } from "node:path";

import type {
    CompositionPreparationResult,
    PreparedComposition,
    PreparedScene,
} from "../composition/prepare-composition.js";

export interface MediaProjectResult {
    projectDirectory: string;
    indexPath: string;
}

/**
 * Genera el HTML de un recurso multimedia
 * utilizando los tiempos del manifiesto.
 */
function buildMediaClip(scene: PreparedScene): string {
    const assetName = `scene-${String(scene.index + 1).padStart(3, "0")}`;

    const extension =
        scene.asset.type === "image"
            ? "png"
            : "mp4";

    const expectedPath =
        `assets/${assetName}.${extension}`;

    // Solo admite rutas generadas por nuestro
    // orquestador de recursos multimedia.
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
    // La reproducción comienza desde el segundo cero.
    return [
        `<video ${attributes}`,
        'data-media-start="0"',
        'preload="auto"',
        "muted",
        "playsinline></video>",
    ].join(" ");
}

/**
 * Traduce un manifiesto preparado a una composición
 * HTML compatible con HyperFrames.
 *
 * No realiza procesamiento multimedia ni renderizado.
 * Tampoco depende de una cantidad fija de escenas.
 */
export function buildMediaProjectHtml(composition: PreparedComposition): string {
    if (!/^#[0-9a-fA-F]{6}$/.test(composition.backgroundColor)) {
        throw new Error("Invalid composition background color.");
    }

    const mediaClips = composition.scenes
        .map((scene) => `    ${buildMediaClip(scene)}`)
        .join("\n");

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
  >
${mediaClips}
  </div>
</body>
</html>
`;
}

/**
 * Escribe el proyecto visual dentro del directorio
 * exclusivo de la producción preparada.
 *
 * Conserva el manifiesto y los recursos existentes.
 * No sobrescribe un proyecto generado anteriormente.
 */
export async function writeMediaProject(prepared: CompositionPreparationResult): Promise<MediaProjectResult> {
    const indexPath = join(prepared.outputDirectory, "index.html");

    const html = buildMediaProjectHtml(prepared.composition);

    await writeFile(indexPath, html, {
        encoding: "utf8",
        flag: "wx",
    });

    return {
        projectDirectory: prepared.outputDirectory,
        indexPath,
    };
}