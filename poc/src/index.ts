import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";
import { generateTestVideo } from "./media/ffmpeg.js";
import { probeMedia } from "./media/ffprobe.js";

async function main(): Promise<void> {
  console.log("Kinetik v0.1.0");
  console.log("Proof of Concept");
  console.log("------------------------------");

  const outputPath = fileURLToPath(
    new URL(
      `../outputs/test-video-${randomUUID()}.mp4`,
      import.meta.url,
    ),
  );

  console.log("Generating test video...");

  const startTime = performance.now();

  await generateTestVideo(outputPath);

  const elapsedTime = (performance.now() - startTime) / 1000;

  console.log("Video generated successfully.");
  console.log(`Processing time: ${elapsedTime.toFixed(2)} seconds`);
  console.log(`Output: ${outputPath}`);

  console.log("------------------------------");
  console.log("Analyzing generated video...");

  const metadata = await probeMedia(outputPath);

  console.log(JSON.stringify(metadata, null, 2));
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : String(error),
  );

  process.exitCode = 1;
});