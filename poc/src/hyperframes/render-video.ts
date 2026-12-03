import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runProcess } from "../process/run-process.js";
import {
  motionTestSchema,
  type MotionTestConfig,
} from "../schemas/motion-test.schema.js";

/**
 * Renderiza la plantilla Motion Test mediante HyperFrames.
 *
 * Prepara los recursos locales y adapta la configuración
 * de Kinetik a las variables admitidas por el motor.
 *
 * @param outputPath Ruta de destino del video MP4.
 * @param config Configuración personalizada opcional.
 * @throws Error si falla la validación, preparación o renderizado.
 */
export async function renderHyperframesVideo(
  outputPath: string,
  config?: MotionTestConfig,
): Promise<void> {
  const projectDir = fileURLToPath(
    new URL("./compositions/motion-test/", import.meta.url),
  );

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

  const args: string[] = [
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
  ];

  if (config !== undefined) {
    const validatedConfig = motionTestSchema.parse(config);

    const variables = {
      title: validatedConfig.title,
      subtitle: validatedConfig.subtitle,
      backgroundColor: validatedConfig.backgroundColor,
      accentColor: validatedConfig.accentColor,
      bar1Height: validatedConfig.barHeights[0],
      bar2Height: validatedConfig.barHeights[1],
      bar3Height: validatedConfig.barHeights[2],
      bar4Height: validatedConfig.barHeights[3],
    };

    args.push(
      "--variables",
      JSON.stringify(variables),
      "--strict-variables",
    );
  }

  await mkdir(assetsDir, { recursive: true });

  await copyFile(
    gsapSource,
    join(assetsDir, "gsap.min.js"),
  );

  await mkdir(dirname(absoluteOutputPath), {
    recursive: true,
  });

  console.log("Rendering HyperFrames composition...");

  const result = await runProcess(process.execPath, args);

  if (result.stdout) {
    console.log(result.stdout);
  }

  if (result.stderr) {
    console.error(result.stderr);
  }

  console.log("Video rendered successfully.");
}