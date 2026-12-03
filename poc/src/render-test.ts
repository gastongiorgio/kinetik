import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { renderVideo } from "./remotion/render-video.js";
import { probeMedia } from "./media/ffprobe.js";

/**
 * Valida la integración programática de Remotion y FFprobe
 * mediante la generación y el análisis de un video.
 */
async function main(): Promise<void> {
  console.log("Kinetik - Remotion Test");

  const outputPath = fileURLToPath(
    new URL(
      `../outputs/motion-test-${randomUUID()}.mp4`,
      import.meta.url,
    ),
  );

  const startTime = performance.now();

  await renderVideo({
    compositionId: "MotionTest",
    outputPath,
  });

  const elapsedTime = (performance.now() - startTime) / 1000;

  console.log("Video rendered successfully.");
  console.log(`Processing time: ${elapsedTime.toFixed(2)} seconds`);
  console.log(`Output: ${outputPath}`);

  const metadata = await probeMedia(outputPath);

  console.log(JSON.stringify(metadata, null, 2));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});