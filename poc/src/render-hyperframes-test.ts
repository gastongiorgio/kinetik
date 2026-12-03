import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadMotionTestConfig } from "./config/load-motion-test-config.js";
import { renderHyperframesVideo } from "./hyperframes/render-video.js";
import { probeMedia } from "./media/ffprobe.js";

/**
 * Ejecuta una prueba de renderizado parametrizado mediante HyperFrames.
 *
 * Carga y valida una configuración JSON, genera el video
 * y obtiene sus metadatos multimedia.
 *
 * Si no se proporciona una configuración, utiliza la predeterminada.
 */
async function main(): Promise<void> {
  console.log("Kinetik - HyperFrames Test");

  const configArgument = process.argv[2];

  const configPath = configArgument
    ? resolve(configArgument)
    : fileURLToPath(
        new URL(
          "../configs/motion-test-default.json",
          import.meta.url,
        ),
      );

  console.log(`Configuration: ${configPath}`);

  const config = await loadMotionTestConfig(configPath);

  console.log("Configuration validated successfully.");
  console.log(JSON.stringify(config, null, 2));

  const outputPath = fileURLToPath(
    new URL(
      `../outputs/hyperframes-motion-test-${randomUUID()}.mp4`,
      import.meta.url,
    ),
  );

  const startTime = performance.now();

  await renderHyperframesVideo(outputPath, config);

  const elapsedSeconds =
    (performance.now() - startTime) / 1000;

  console.log(
    `Processing time: ${elapsedSeconds.toFixed(2)} seconds`,
  );

  console.log(`Output: ${outputPath}`);

  const metadata = await probeMedia(outputPath);

  console.log(JSON.stringify(metadata, null, 2));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});