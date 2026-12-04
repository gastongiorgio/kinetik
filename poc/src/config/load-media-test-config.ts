import { readFile, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  mediaTestSchema,
  type MediaTestConfig,
} from "../schemas/media-test.schema.js";

/**
 * Carga y valida la configuración de una composición multimedia.
 *
 * Las rutas de los recursos se resuelven respecto al directorio
 * del archivo JSON, independientemente del directorio de ejecución.
 *
 * Comprueba que todos los recursos existan y sean archivos.
 *
 * @param configPath Ruta del archivo de configuración.
 * @returns Configuración validada con rutas absolutas.
 */
export async function loadMediaTestConfig(configPath: string): Promise<MediaTestConfig> {
  const absoluteConfigPath = resolve(configPath);

  const configDirectory = dirname(
    absoluteConfigPath,
  );

  const content = await readFile(
    absoluteConfigPath,
    "utf8",
  );

  const rawConfig: unknown = JSON.parse(
    content.replace(/^\uFEFF/, ""),
  );

  const config = mediaTestSchema.parse(rawConfig);

  const scenes = await Promise.all(
    config.scenes.map(async (scene) => {
      const resourcePath = resolve(
        configDirectory,
        scene.resource.path,
      );

      try {
        const resourceFile = await stat(resourcePath);

        if (!resourceFile.isFile()) {
          throw new Error("Resource is not a regular file.");
        }
      } catch (error) {
        throw new Error(
          `Invalid resource in scene "${scene.id}": ${resourcePath}`,
          { cause: error },
        );
      }

      return {
        ...scene,
        resource: {
          ...scene.resource,
          path: resourcePath,
        },
      };
    }),
  );

  return {
    ...config,
    scenes,
  };
}
