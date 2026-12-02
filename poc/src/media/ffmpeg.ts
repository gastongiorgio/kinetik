import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import { runProcess } from "../process/run-process.js";

/**
 * Genera un video de prueba vertical de 10 segundos con audio
 * sintético mediante FFmpeg.
 *
 * @param outputPath - Ruta de destino del archivo MP4.
 * @throws Error si falla la creación del directorio o la ejecución
 * de FFmpeg, incluido el intento de sobrescribir un archivo existente.
 */
export async function generateTestVideo(outputPath: string): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true });

  await runProcess("ffmpeg", [
    // Configuración de ejecución y protección contra sobrescritura.
    "-hide_banner",
    "-nostdin",
    "-n",

    // Fuentes sintéticas de video y audio.
    "-f", "lavfi",
    "-i", "testsrc2=size=720x1280:rate=30",
    "-f", "lavfi",
    "-i", "sine=frequency=440:sample_rate=48000",

    // Duración del contenido.
    "-t", "10",

    // Configuración de codificación de video.
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "23",
    "-pix_fmt", "yuv420p",

    // Configuración de codificación de audio.
    "-c:a", "aac",
    "-b:a", "128k",

    // Optimización del MP4 para reproducción progresiva.
    "-movflags", "+faststart",

    outputPath,
  ]);
}