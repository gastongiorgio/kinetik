import { constants } from "node:fs";
import {
  copyFile,
  mkdir,
  mkdtemp,
  rm,
  stat,
} from "node:fs/promises";
import { dirname, extname, join, resolve } from "node:path";
import { z } from "zod";
import { runProcess } from "../process/run-process.js";
import { probeMedia } from "./ffprobe.js";
import type { ImageFit } from "./image.js";

export interface VideoMetadata {
  streamIndex: number;
  width: number;
  height: number;
  aspectRatio: number;
  durationSeconds: number;
  fps: number;
  codec: string;
  pixelFormat: string | null;
  frameCount: number | null;
  hasAudio: boolean;
  sizeBytes: number;
}

export interface VideoPreparationOptions {
  width: number;
  height: number;
  durationSeconds: number;
  startSeconds?: number;
  fps?: number;
  fit?: ImageFit;
  backgroundColor?: string;
}

export interface PreparedVideo extends VideoMetadata {
  path: string;
  fit: ImageFit;
  startSeconds: number;
}

/**
 * Límites preventivos de procesamiento para la PoC.
 */
const MAX_OUTPUT_DIMENSION = 4096;
const MAX_FPS = 60;

/**
 * Valida los campos de FFprobe utilizados por Kinetik.
 *
 * Los demás campos pueden variar según el contenedor
 * y la versión de FFprobe.
 */
const probeSchema = z.object({
  streams: z.array(
    z.object({
      index: z.number().int().nonnegative(),
      codec_type: z.string(),
      codec_name: z.string().optional(),
      width: z.number().int().positive().optional(),
      height: z.number().int().positive().optional(),
      duration: z.string().optional(),
      avg_frame_rate: z.string().optional(),
      r_frame_rate: z.string().optional(),
      sample_aspect_ratio: z.string().optional(),
      pix_fmt: z.string().optional(),
      nb_frames: z.string().optional(),
      disposition: z.object({
        attached_pic: z.number().optional(),
      }).optional(),
      tags: z.object({
        rotate: z.string().optional(),
      }).optional(),
      side_data_list: z.array(
        z.object({
          rotation: z.number().optional(),
        }),
      ).optional(),
    }),
  ),
  format: z.object({
    format_name: z.string(),
    duration: z.string().optional(),
  }),
});

/**
 * Convierte valores numéricos externos en números positivos.
 */
function parsePositiveNumber(
  value: string | undefined,
): number | null {
  if (value === undefined) {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) && number > 0
    ? number
    : null;
}

/**
 * Convierte una frecuencia racional de FFprobe en FPS.
 *
 * Ejemplos: 30/1, 25/1, 30000/1001.
 */
function parseFrameRate(
  value: string | undefined,
): number | null {
  if (!value) {
    return null;
  }

  const parts = value.split("/");

  if (parts.length !== 2) {
    return null;
  }

  const numerator = parsePositiveNumber(parts[0]);
  const denominator = parsePositiveNumber(parts[1]);

  if (numerator === null || denominator === null) {
    return null;
  }

  const fps = numerator / denominator;

  return Number.isFinite(fps) && fps > 0
    ? fps
    : null;
}

/**
 * Inspecciona un archivo MP4 local y normaliza sus metadatos.
 *
 * Utiliza el primer flujo de video que no sea una portada
 * adjunta y detecta la presencia de flujos de audio.
 *
 * La PoC admite videos con píxeles cuadrados y sin
 * rotaciones pendientes en sus metadatos.
 */
export async function inspectVideo(inputPath: string): Promise<VideoMetadata> {
  const absolutePath = resolve(inputPath);

  if (extname(absolutePath).toLowerCase() !== ".mp4") {
    throw new Error("Input video must use the .mp4 extension.");
  }

  const file = await stat(absolutePath);

  if (!file.isFile()) {
    throw new Error(`Not a regular file: ${absolutePath}`);
  }

  const metadata = probeSchema.parse(
    await probeMedia(absolutePath),
  );

  if (!metadata.format.format_name.split(",").includes("mp4")) {
    throw new Error("Unsupported video container.");
  }

  const stream = metadata.streams.find(
    (item) =>
      item.codec_type === "video" &&
      item.disposition?.attached_pic !== 1,
  );

  if (!stream) {
    throw new Error("No video stream found.");
  }

  const { width, height, codec_name: codec } = stream;

  if (!width || !height || !codec) {
    throw new Error("Invalid video stream metadata.");
  }

  const sar = stream.sample_aspect_ratio;

  if (
    sar &&
    sar !== "N/A" &&
    sar !== "0:1" &&
    sar !== "1:1"
  ) {
    throw new Error(
      `Unsupported sample aspect ratio: ${sar}`,
    );
  }

  const rotations = [
    Number(stream.tags?.rotate ?? 0),
    ...(stream.side_data_list ?? []).map(
      (item) => item.rotation ?? 0,
    ),
  ];

  if (
    rotations.some(
      (rotation) =>
        !Number.isFinite(rotation) ||
        rotation % 360 !== 0,
    )
  ) {
    throw new Error("Videos with rotation metadata are not supported yet.");
  }

  const durationSeconds =
    parsePositiveNumber(stream.duration) ??
    parsePositiveNumber(metadata.format.duration);

  const fps =
    parseFrameRate(stream.avg_frame_rate) ??
    parseFrameRate(stream.r_frame_rate);

  if (durationSeconds === null || fps === null) {
    throw new Error("Invalid video duration or frame rate.");
  }

  const parsedFrameCount = parsePositiveNumber(
    stream.nb_frames,
  );

  const frameCount =
    parsedFrameCount !== null &&
    Number.isSafeInteger(parsedFrameCount)
      ? parsedFrameCount
      : null;

  return {
    streamIndex: stream.index,
    width,
    height,
    aspectRatio: width / height,
    durationSeconds,
    fps,
    codec,
    pixelFormat: stream.pix_fmt ?? null,
    frameCount,
    hasAudio: metadata.streams.some(
      (item) => item.codec_type === "audio",
    ),
    sizeBytes: file.size,
  };
}

/**
 * Prepara un video para una composición multimedia.
 *
 * Recorta el fragmento solicitado, conserva las proporciones,
 * normaliza la resolución y los FPS, y elimina el audio.
 *
 * El archivo se procesa primero en un directorio temporal.
 * Solo se publica el resultado después de verificarlo.
 *
 * No modifica originales ni sobrescribe destinos existentes.
 */
export async function prepareVideo(
  inputPath: string,
  outputPath: string,
  options: VideoPreparationOptions,
): Promise<PreparedVideo> {
  const absoluteInputPath = resolve(inputPath);
  const absoluteOutputPath = resolve(outputPath);

  const {
    width,
    height,
    durationSeconds,
    startSeconds = 0,
    fps = 30,
    fit = "contain",
    backgroundColor = "#000000",
  } = options;

  for (const value of [width, height]) {
    if (
      !Number.isSafeInteger(value) ||
      value <= 0 ||
      value > MAX_OUTPUT_DIMENSION ||
      value % 2 !== 0
    ) {
      throw new Error(`Invalid target dimensions: ${width}x${height}`);
    }
  }

  if (
    !Number.isSafeInteger(fps) ||
    fps <= 0 ||
    fps > MAX_FPS
  ) {
    throw new Error(`Invalid target frame rate: ${fps}`);
  }

  if (fit !== "contain" && fit !== "cover") {
    throw new Error(`Unsupported video fit: ${fit}`);
  }

  if (!/^#[0-9a-fA-F]{6}$/.test(backgroundColor)) {
    throw new Error("Invalid background color.");
  }

  if (
    !Number.isFinite(startSeconds) ||
    startSeconds < 0
  ) {
    throw new Error("Invalid video start time.");
  }

  if (
    !Number.isFinite(durationSeconds) ||
    durationSeconds <= 0
  ) {
    throw new Error("Invalid video duration.");
  }

  if (extname(absoluteOutputPath).toLowerCase() !== ".mp4") {
    throw new Error("Output video must use the .mp4 extension.");
  }

  const expectedFrames = Math.round(durationSeconds * fps);

  if (
    !Number.isSafeInteger(expectedFrames) ||
    expectedFrames < 1 ||
    Math.abs(durationSeconds * fps - expectedFrames) > 0.000001
  ) {
    throw new Error("Video duration must align with whole output frames.");
  }

  const source = await inspectVideo(absoluteInputPath);

  if (
    startSeconds + durationSeconds >
    source.durationSeconds + 0.000001
  ) {
    throw new Error("Requested video segment exceeds source duration.");
  }

  const color = `0x${backgroundColor.slice(1)}`;

  const resizeFilter =
    fit === "contain"
      ? [
          `scale=${width}:${height}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos`,
          `pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=${color}`,
        ]
      : [
          `scale=${width}:${height}:force_original_aspect_ratio=increase:force_divisible_by=2:flags=lanczos`,
          `crop=${width}:${height}:(iw-ow)/2:(ih-oh)/2`,
        ];

  const filters = [
    ...resizeFilter,
    "setsar=1",
    `fps=${fps}`,
  ].join(",");

  const outputDirectory = dirname(absoluteOutputPath);

  await mkdir(outputDirectory, { recursive: true });

  const temporaryDirectory = await mkdtemp(
    join(outputDirectory, ".kinetik-video-"),
  );

  const temporaryOutput = join(
    temporaryDirectory,
    "prepared.mp4",
  );

  try {
    await runProcess("ffmpeg", [
      "-hide_banner",
      "-loglevel", "error",
      "-nostdin",
      "-n",

      "-ss", String(startSeconds),
      "-i", absoluteInputPath,

      "-map", `0:${source.streamIndex}`,
      "-t", String(durationSeconds),
      "-frames:v", String(expectedFrames),

      "-vf", filters,

      "-c:v", "libx264",
      "-preset", "medium",
      "-crf", "18",
      "-pix_fmt", "yuv420p",

      "-an",
      "-sn",
      "-dn",
      "-map_metadata", "-1",
      "-map_chapters", "-1",

      "-movflags", "+faststart",

      temporaryOutput,
    ]);

    const result = await inspectVideo(temporaryOutput);

    const durationTolerance = 0.5 / fps + 0.001;

    if (
      result.width !== width ||
      result.height !== height ||
      Math.abs(result.fps - fps) > 0.001 ||
      Math.abs(result.durationSeconds - durationSeconds) >
        durationTolerance ||
      result.codec !== "h264" ||
      result.pixelFormat !== "yuv420p" ||
      result.hasAudio ||
      result.frameCount !== expectedFrames
    ) {
      throw new Error("Prepared video does not match requested parameters.");
    }

    await copyFile(
      temporaryOutput,
      absoluteOutputPath,
      constants.COPYFILE_EXCL,
    );

    return {
      ...result,
      path: absoluteOutputPath,
      fit,
      startSeconds,
    };
  } finally {
    await rm(temporaryDirectory, {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 100,
    });
  }
}
