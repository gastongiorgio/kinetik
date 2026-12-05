import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import {
  subtitlesSchema,
  type Subtitles
} from "../schemas/subtitles.schema.js";

import { segmentSubtitles } from "./segment-subtitles.js";

export interface SubtitleExportPaths {
  json: string;
  srt: string;
  txt: string;
}

/**
 * Convierte milisegundos al formato temporal SRT.
 *
 * Formato: HH:MM:SS,mmm
 */
export function formatSrtTimestamp(milliseconds: number): string {
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    throw new Error("Invalid SRT timestamp.");
  }

  const hours = Math.floor(milliseconds / 3600000);
  const minutes = Math.floor((milliseconds % 3600000) / 60000);
  const seconds = Math.floor((milliseconds % 60000) / 1000);
  const remainder = milliseconds % 1000;

  return (
    `${String(hours).padStart(2, "0")}:` +
    `${String(minutes).padStart(2, "0")}:` +
    `${String(seconds).padStart(2, "0")},` +
    String(remainder).padStart(3, "0")
  );
}

/**
 * Genera un documento SRT mediante agrupación semántica.
 *
 * Conserva las palabras y los intervalos temporales
 * originales de cada bloque.
 */
export function buildSrt(subtitles: Subtitles): string {
  const data = subtitlesSchema.parse(subtitles);
  const groups = segmentSubtitles(data.words);

  const blocks = groups.map((group, index) => {
    const start = formatSrtTimestamp(group.startMs);
    const end = formatSrtTimestamp(group.endMs);

    return [
      String(index + 1),
      `${start} --> ${end}`,
      group.text
    ].join("\n");
  });

  return blocks.join("\n\n") + "\n";
}

/**
 * Exporta los subtítulos normalizados en JSON, SRT y TXT.
 *
 * JSON conserva los tiempos individuales por palabra.
 * SRT utiliza bloques semánticos de longitud variable.
 * TXT conserva la transcripción completa.
 *
 * No permite sobrescribir archivos existentes.
 */
export async function exportSubtitles(subtitles: Subtitles, outputDirectory: string): Promise<SubtitleExportPaths> {
  const data = subtitlesSchema.parse(subtitles);

  const paths: SubtitleExportPaths = {
    json: join(outputDirectory, "subtitles.json"),
    srt: join(outputDirectory, "subtitles.srt"),
    txt: join(outputDirectory, "subtitles.txt")
  };

  const json = JSON.stringify(data, null, 2) + "\n";
  const srt = buildSrt(data);
  const txt = data.text + "\n";

  await mkdir(outputDirectory, { recursive: true });

  await writeFile(paths.json, json, {
    encoding: "utf8",
    flag: "wx"
  });

  await writeFile(paths.srt, srt, {
    encoding: "utf8",
    flag: "wx"
  });

  await writeFile(paths.txt, txt, {
    encoding: "utf8",
    flag: "wx"
  });

  return paths;
}