import { runProcess } from "../process/run-process.js";

export async function probeMedia(
  filePath: string,
): Promise<unknown> {
  const result = await runProcess("ffprobe", [
    "-v",
    "error",
    "-show_format",
    "-show_streams",
    "-of",
    "json",
    filePath,
  ]);

  const metadata: unknown = JSON.parse(result.stdout);

  return metadata;
}