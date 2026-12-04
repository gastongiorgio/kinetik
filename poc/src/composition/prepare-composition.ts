import {
  mkdir,
  rm,
  writeFile,
} from "node:fs/promises";

import {
  dirname,
  join,
  resolve,
} from "node:path";

import { loadMediaTestConfig } from "../config/load-media-test-config.js";

import {
  prepareImage,
  type PreparedImage,
} from "../media/image.js";

import {
  prepareVideo,
  type PreparedVideo,
} from "../media/video.js";

import type {
  TitlePreferences,
} from "../schemas/media-test.schema.js";

import {
  buildTimeline,
  type CompositionTimeline,
  type PlannedScene,
} from "./build-timeline.js";

/**
 * Recursos preparados para su utilización
 * dentro de una composición visual.
 *
 * Las rutas son relativas al directorio de producción
 * y utilizan separadores compatibles con el navegador.
 */
export type PreparedAsset =
  | ({
    type: "image";
    path: string;
  } & Omit<PreparedImage, "path">)
  | ({
    type: "video";
    path: string;
  } & Omit<PreparedVideo, "path">);

/**
 * Escena planificada con su recurso multimedia
 * preparado para el motor visual.
 */
export interface PreparedScene
  extends Omit<PlannedScene, "resource"> {
  asset: PreparedAsset;
}

/**
 * Manifiesto de composición independiente
 * del motor de renderizado.
 */
export interface PreparedComposition
  extends Omit<CompositionTimeline, "scenes"> {
  schemaVersion: 1;
  backgroundColor: string;
  titlePreferences: TitlePreferences;
  scenes: PreparedScene[];
}

export interface CompositionPreparationResult {
  outputDirectory: string;
  manifestPath: string;
  composition: PreparedComposition;
}

/**
 * Prepara todos los recursos multimedia de una producción.
 *
 * Responsabilidades:
 *
 * - Cargar y validar la configuración.
 * - Calcular la línea temporal.
 * - Preparar imágenes y videos automáticamente.
 * - Generar un manifiesto de composición.
 * - Proteger los recursos originales.
 * - Evitar sobrescrituras de producciones existentes.
 *
 * El procesamiento es secuencial para limitar
 * el consumo simultáneo de CPU y memoria.
 *
 * Si ocurre un error, se elimina únicamente
 * el directorio creado por esta ejecución.
 *
 * @param configPath Ruta de la configuración JSON.
 * @param outputDirectory Directorio de destino nuevo.
 * @returns Composición preparada y ruta de su manifiesto.
 */
export async function prepareComposition(
  configPath: string,
  outputDirectory: string,
): Promise<CompositionPreparationResult> {
  const config = await loadMediaTestConfig(configPath);

  const timeline = buildTimeline(config);

  const absoluteOutputDirectory = resolve(outputDirectory);

  const assetsDirectory = join(absoluteOutputDirectory, "assets");

  const manifestPath = join(absoluteOutputDirectory, "composition.json");

  // Crea el directorio padre si todavía no existe.
  await mkdir(dirname(absoluteOutputDirectory), {
    recursive: true,
  });

  // La creación exclusiva evita reutilizar o modificar
  // una producción preparada anteriormente.
  await mkdir(absoluteOutputDirectory);

  try {
    await mkdir(assetsDirectory);

    const preparedScenes: PreparedScene[] = [];

    for (const scene of timeline.scenes) {
      const {
        resource,
        ...scenePlan
      } = scene;

      const assetName = `scene-${String(scene.index + 1).padStart(3, "0")}`;

      let asset: PreparedAsset;

      try {
        if (resource.type === "image") {
          const fileName = `${assetName}.png`;

          const prepared = await prepareImage(
            resource.path,
            join(assetsDirectory, fileName),
            {
              width: timeline.width,
              height: timeline.height,
              fit: scene.fit,
            },
          );

          asset = {
            ...prepared,
            type: "image",
            path: `assets/${fileName}`,
          };
        } else {
          const fileName = `${assetName}.mp4`;

          const prepared = await prepareVideo(
            resource.path,
            join(assetsDirectory, fileName),
            {
              width: timeline.width,
              height: timeline.height,
              fps: timeline.fps,
              fit: scene.fit,
              startSeconds: resource.startSeconds,
              durationSeconds: scene.durationSeconds,
              backgroundColor: config.preferences.backgroundColor,
            },
          );

          asset = {
            ...prepared,
            type: "video",
            path: `assets/${fileName}`,
          };
        }
      } catch (error) {
        throw new Error(
          `Failed to prepare resource in scene "${scene.id}".`,
          { cause: error },
        );
      }

      preparedScenes.push({
        ...scenePlan,
        asset,
      });
    }

    const composition: PreparedComposition = {
      ...timeline,
      schemaVersion: 1,
      backgroundColor: config.preferences.backgroundColor,
      titlePreferences: config.preferences.title,
      scenes: preparedScenes,
    };

    // El manifiesto solo se escribe después de preparar
    // correctamente todos los recursos multimedia.
    await writeFile(
      manifestPath,
      JSON.stringify(composition, null, 2) + "\n",
      {
        encoding: "utf8",
        flag: "wx",
      },
    );

    return {
      outputDirectory: absoluteOutputDirectory,
      manifestPath,
      composition,
    };
  } catch (error) {
    try {
      await rm(absoluteOutputDirectory, {
        recursive: true,
        force: true,
        maxRetries: 5,
        retryDelay: 100,
      });
    } catch (cleanupError) {
      throw new AggregateError(
        [error, cleanupError],
        "Composition preparation and cleanup failed.",
      );
    }

    throw error;
  }
}
