import { runProcess } from "../process/run-process.js";

/**
 * Obtiene los metadatos técnicos de un archivo multimedia mediante FFprobe.
 *
 * @param filePath - Ruta del archivo multimedia que se desea analizar.
 * @returns Metadatos del contenedor y sus flujos de audio, video o subtítulos.
 * @throws Error si falla la ejecución de FFprobe o el análisis del JSON.
 */
export async function probeMedia(filePath: string): Promise<unknown> {
  const result = await runProcess("ffprobe", [
    "-v",
    "error",
    "-show_format",
    "-show_streams",
    "-of",
    "json",
    filePath,
  ]);

  // Los datos externos se mantienen como unknown hasta validar su estructura.
  const metadata: unknown = JSON.parse(result.stdout);

  return metadata;
}