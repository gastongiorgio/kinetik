import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { randomUUID } from "node:crypto";
import { generateTestVideo } from "./media/ffmpeg.js";
import { probeMedia } from "./media/ffprobe.js";

/**
 * Punto de entrada de la prueba de concepto multimedia de Kinetik.
 *
 * Coordina la generación de un video de prueba, registra el tiempo
 * de procesamiento y obtiene los metadatos del archivo generado.
 *
 * @throws Error si falla la generación o el análisis del video.
 */
async function main(): Promise<void> {
  console.log("Kinetik v0.1.0");
  console.log("Proof of Concept");
  console.log("------------------------------");

  // Construye una ruta independiente del directorio de ejecución
  // y utiliza un UUID para evitar sobrescribir archivos anteriores.
  const outputPath = fileURLToPath(
    new URL(
      `../outputs/test-video-${randomUUID()}.mp4`,
      import.meta.url,
    ),
  );

  console.log("Generating test video...");

  // Genera el video y mide el tiempo de procesamiento en segundos.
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

// Captura errores no gestionados durante la ejecución de la PoC.
main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));

  process.exitCode = 1;
});