import { mkdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, resolve } from "node:path";
import sharp from "sharp";

export type ImageFormat = "png" | "jpeg";

export type ImageFit = "contain" | "cover";

export interface ImageMetadata {
  format: ImageFormat;
  width: number;
  height: number;
  aspectRatio: number;
  hasAlpha: boolean;
  sizeBytes: number;
}

export interface ImagePreparationOptions {
  width: number;
  height: number;
  fit?: ImageFit;
}

export interface PreparedImage {
  path: string;
  width: number;
  height: number;
  format: "png";
  fit: ImageFit;
  sizeBytes: number;
}

/**
 * Límites preventivos de procesamiento para la PoC.
 */
const MAX_INPUT_PIXELS = 40_000_000;
const MAX_OUTPUT_DIMENSION = 4096;

/**
 * Inspecciona una imagen local y valida su formato.
 *
 * Las dimensiones contemplan la orientación EXIF
 * para evitar cálculos incorrectos de composición.
 *
 * @param inputPath Ruta de la imagen original.
 * @returns Metadatos normalizados de la imagen.
 */
export async function inspectImage(
  inputPath: string,
): Promise<ImageMetadata> {
  const absolutePath = resolve(inputPath);

  const file = await stat(absolutePath);

  if (!file.isFile()) {
    throw new Error(`Not a regular file: ${absolutePath}`);
  }

  const metadata = await sharp(absolutePath, {
    limitInputPixels: MAX_INPUT_PIXELS,
  }).metadata();

  const format = metadata.format;

  if (format !== "png" && format !== "jpeg") {
    throw new Error(`Unsupported image format: ${format ?? "unknown"}`);
  }

  if ((metadata.pages ?? 1) > 1) {
    throw new Error("Animated or multi-page images are not supported.");
  }

  const width =
    metadata.autoOrient?.width ?? metadata.width;

  const height =
    metadata.autoOrient?.height ?? metadata.height;

  if (!width || !height || width <= 0 || height <= 0) {
    throw new Error("Invalid image dimensions.");
  }

  return {
    format,
    width,
    height,
    aspectRatio: width / height,
    hasAlpha: metadata.hasAlpha ?? false,
    sizeBytes: file.size,
  };
}

/**
 * Valida las dimensiones del área de destino.
 */
function validateDimensions(
  width: number,
  height: number,
): void {
  for (const value of [width, height]) {
    if (
      !Number.isSafeInteger(value) ||
      value <= 0 ||
      value > MAX_OUTPUT_DIMENSION
    ) {
      throw new Error(`Invalid target dimensions: ${width}x${height}`);
    }
  }
}

/**
 * Prepara una imagen para una composición multimedia.
 *
 * Conserva la relación de aspecto original y aplica
 * el modo de ajuste seleccionado.
 *
 * El resultado se exporta como PNG para conservar
 * la transparencia y evitar nuevas pérdidas por JPEG.
 *
 * No modifica el archivo original ni sobrescribe
 * archivos de destino existentes.
 *
 * @param inputPath Ruta de la imagen original.
 * @param outputPath Ruta del nuevo archivo PNG.
 * @param options Dimensiones y modo de ajuste.
 * @returns Información de la imagen preparada.
 */
export async function prepareImage(
  inputPath: string,
  outputPath: string,
  options: ImagePreparationOptions,
): Promise<PreparedImage> {
  const absoluteInputPath = resolve(inputPath);
  const absoluteOutputPath = resolve(outputPath);

  const {
    width,
    height,
    fit = "contain",
  } = options;

  validateDimensions(width, height);

  if (fit !== "contain" && fit !== "cover") {
    throw new Error(`Unsupported image fit: ${fit}`);
  }

  if (extname(absoluteOutputPath).toLowerCase() !== ".png") {
    throw new Error("Output image must use the .png extension.");
  }

  await inspectImage(absoluteInputPath);

  const { data, info } = await sharp(absoluteInputPath, {
    limitInputPixels: MAX_INPUT_PIXELS,
  })
    .autoOrient()
    .resize(width, height, {
      fit,
      position: "centre",
      background: {
        r: 0,
        g: 0,
        b: 0,
        alpha: 0,
      },
      kernel: "lanczos3",
    })
    .toColourspace("srgb")
    .png({
      compressionLevel: 6,
    })
    .toBuffer({
      resolveWithObject: true,
    });

  if (info.width !== width || info.height !== height) {
    throw new Error("Unexpected prepared image dimensions.");
  }

  await mkdir(dirname(absoluteOutputPath), {
    recursive: true,
  });

  await writeFile(absoluteOutputPath, data, {
    flag: "wx",
  });

  return {
    path: absoluteOutputPath,
    width: info.width,
    height: info.height,
    format: "png",
    fit,
    sizeBytes: data.length,
  };
}
