import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { runProcess } from "../process/run-process.js";

export async function generateTestVideo(
  outputPath: string,
): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true });

  await runProcess("ffmpeg", [
    "-hide_banner",
    "-nostdin",
    "-n",
    "-f", "lavfi",
    "-i", "testsrc2=size=720x1280:rate=30",
    "-f", "lavfi",
    "-i", "sine=frequency=440:sample_rate=48000",
    "-t", "10",
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "23",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "128k",
    "-movflags", "+faststart",
    outputPath,
  ]);
}