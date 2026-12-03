import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import {
  selectComposition,
  renderMedia,
} from "@remotion/renderer";

/**
 * Parámetros necesarios para renderizar una composición.
 */
export interface RenderVideoOptions {
  compositionId: string;
  outputPath: string;
}

/**
 * Renderiza una composición de Remotion como un archivo MP4.
 *
 * @param options - Configuración de la composición y ruta de destino.
 * @throws Error si falla la preparación o el renderizado del video.
 */
export async function renderVideo(
  options: RenderVideoOptions,
): Promise<void> {
  const { compositionId, outputPath } = options;

  const entryPoint = fileURLToPath(new URL("./index.ts", import.meta.url));

  const rootDir = fileURLToPath(new URL("../../", import.meta.url));

  await mkdir(dirname(outputPath), {
    recursive: true
  });

  const bundleDir = await mkdtemp(join(tmpdir(), "kinetik-remotion-"));

  try {
    console.log("Bundling Remotion project...");

    const serveUrl = await bundle({
      entryPoint,
      rootDir,
      outDir: bundleDir,
    });

    console.log("Selecting composition...");

    const composition = await selectComposition({
      serveUrl,
      id: compositionId,
    });

    console.log("Rendering video...");

    await renderMedia({
      serveUrl,
      composition,
      codec: "h264",
      outputLocation: outputPath,
      concurrency: 2,
      overwrite: false,
    });
  } finally {
    // Libera los recursos temporales del empaquetado.
    await rm(bundleDir, {
      recursive: true,
      force: true,
    });
  }
}