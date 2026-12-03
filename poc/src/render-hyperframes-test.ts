import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { renderHyperframesVideo } from "./hyperframes/render-video.js";
import { probeMedia } from "./media/ffprobe.js";

/**
 * Ejecuta una prueba de renderizado con HyperFrames,
 * mide el tiempo de procesamiento y obtiene los
 * metadatos técnicos del video generado.
 */
async function main(): Promise<void> {
  console.log("Kinetik - HyperFrames Test");

  const outputPath = fileURLToPath(
    new URL(
      `../outputs/hyperframes-motion-test-${randomUUID()}.mp4`,
      import.meta.url,
    ),
  );

  const startTime = performance.now();

  await renderHyperframesVideo(outputPath);

  const elapsedSeconds =
    (performance.now() - startTime) / 1000;

  console.log(`Processing time: ${elapsedSeconds.toFixed(2)} seconds`);

  console.log(`Output: ${outputPath}`);

  const metadata = await probeMedia(outputPath);

  console.log(JSON.stringify(metadata, null, 2));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});