import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runProcess } from "../process/run-process.js";

/**
 * Renderiza la composición Motion Test mediante HyperFrames.
 *
 * Prepara los recursos locales y ejecuta la CLI utilizando
 * captura por software y dos trabajadores en paralelo.
 *
 * @param outputPath Ruta de destino del video MP4.
 * @throws Error si falla la preparación o el renderizado.
 */
export async function renderHyperframesVideo(
  outputPath: string,
): Promise<void> {
  const projectDir = fileURLToPath(new URL("./compositions/motion-test/", import.meta.url));

  const cliPath = fileURLToPath(
    new URL(
      "../../node_modules/hyperframes/bin/hyperframes.mjs",
      import.meta.url,
    ),
  );

  const gsapSource = fileURLToPath(
    new URL(
      "../../node_modules/gsap/dist/gsap.min.js",
      import.meta.url,
    ),
  );

  const assetsDir = join(projectDir, "assets");
  const absoluteOutputPath = resolve(outputPath);

  await mkdir(assetsDir, { recursive: true });

  await copyFile(
    gsapSource,
    join(assetsDir, "gsap.min.js"),
  );

  await mkdir(dirname(absoluteOutputPath), {
    recursive: true,
  });

  console.log("Rendering HyperFrames composition...");

  const result = await runProcess(process.execPath, [
    cliPath,
    "render",
    projectDir,
    "--output",
    absoluteOutputPath,
    "--fps",
    "30",
    "--workers",
    "2",
    "--format",
    "mp4",
    "--strict",
    "--no-best-effort",
    "--no-browser-gpu",
  ]);

  if (result.stdout) {
    console.log(result.stdout);
  }

  if (result.stderr) {
    console.error(result.stderr);
  }

  console.log("Video rendered successfully.");
}