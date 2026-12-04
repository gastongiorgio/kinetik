import {
    access,
    mkdir,
    readFile,
    writeFile,
} from "node:fs/promises";

import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

import { runProcess } from "../process/run-process.js";
import { probeMedia } from "../media/ffprobe.js";

import {
    subtitleMethodSchema,
    type SubtitleMethod,
} from "../schemas/subtitles.schema.js";

import type {
    NormalizeSubtitlesOptions,
} from "./normalize-timestamps.js";

const ROOT_DIRECTORY = fileURLToPath(
    new URL("../../../", import.meta.url),
);

const WHISPER_EXECUTABLE = join(
    ROOT_DIRECTORY,
    "kinetik-data",
    "tools",
    "whisper",
    "Release",
    "whisper-cli.exe",
);

const WHISPER_MODEL = join(
    ROOT_DIRECTORY,
    "kinetik-data",
    "models",
    "whisper",
    "ggml-small.bin",
);

const ENGINE_VERSION = "1.9.6";
const MODEL_NAME = "small";

export interface TranscribeAudioOptions {
    inputPath: string;
    rawDirectory: string;
    method?: SubtitleMethod;
    language?: string;
    threads?: number;
}

export interface TranscriptionResult {
    rawOutput: unknown;
    rawJsonPath: string;
    normalizationOptions: NormalizeSubtitlesOptions;
    elapsedMs: number;
}

const mediaDurationSchema = z.object({
    format: z.object({
        duration: z
            .string()
            .transform(Number)
            .pipe(z.number().positive()),
    }),
});

/**
 * Verifica la disponibilidad y versión del motor.
 */
async function verifyWhisper(): Promise<void> {
    await access(WHISPER_EXECUTABLE);
    await access(WHISPER_MODEL);

    const result = await runProcess(
        WHISPER_EXECUTABLE,
        ["--version"],
    );

    const output = result.stdout + "\n" + result.stderr;

    const version = output.match(
        /whisper\.cpp version:\s*(\S+)/,
    )?.[1];

    if (version !== ENGINE_VERSION) {
        throw new Error(
            `Expected Whisper.cpp ${ENGINE_VERSION}, ` +
            `received ${version ?? "unknown"}.`,
        );
    }
}

/**
 * Prepara el audio sin modificar el archivo original.
 */
async function prepareAudio(
    inputPath: string,
    outputPath: string,
): Promise<number> {
    await runProcess("ffmpeg", [
        "-hide_banner",
        "-nostdin",
        "-n",
        "-i", inputPath,
        "-map", "0:a:0",
        "-vn",
        "-ar", "16000",
        "-ac", "1",
        "-c:a", "pcm_s16le",
        outputPath,
    ]);

    const metadata = mediaDurationSchema.parse(
        await probeMedia(outputPath),
    );

    return z
        .number()
        .int()
        .positive()
        .parse(
            Math.round(metadata.format.duration * 1000),
        );
}

/**
 * Construye los argumentos correspondientes al
 * método de sincronización seleccionado.
 */
function buildWhisperArgs(
    audioPath: string,
    outputPrefix: string,
    method: SubtitleMethod,
    language: string,
    threads: number,
): string[] {
    const args = [
        "-m", WHISPER_MODEL,
        "-f", audioPath,
        "-l", language,
        "-t", String(threads),
        "-ng",
    ];

    if (method === "dtw") {
        args.push(
            "-nfa",
            "-dtw", MODEL_NAME,
        );
    } else {
        args.push(
            "-ml", "1",
            "-sow",
        );
    }

    args.push(
        "-ojf",
        "-osrt",
        "-otxt",
        "-of", outputPrefix,
    );

    return args;
}

/**
 * Transcribe un archivo de audio utilizando
 * Whisper.cpp de forma local y sin GPU.
 *
 * Conserva los archivos originales generados
 * por el motor en un directorio independiente.
 */
export async function transcribeAudio(
    options: TranscribeAudioOptions,
): Promise<TranscriptionResult> {
    const method = subtitleMethodSchema.parse(
        options.method ?? "dtw",
    );

    const language = z
        .string()
        .regex(/^[a-z]{2,3}$/)
        .parse(options.language ?? "es");

    const threads = z
        .number()
        .int()
        .positive()
        .parse(options.threads ?? 8);

    const inputPath = resolve(options.inputPath);
    const rawDirectory = resolve(options.rawDirectory);

    await access(inputPath);
    await verifyWhisper();

    // Protege los resultados de generaciones anteriores.
    await mkdir(dirname(rawDirectory), {
        recursive: true,
    });

    await mkdir(rawDirectory);

    const preparedAudioPath = join(
        rawDirectory,
        "input.wav",
    );

    const outputPrefix = join(
        rawDirectory,
        "whisper",
    );

    const durationMs = await prepareAudio(
        inputPath,
        preparedAudioPath,
    );

    const args = buildWhisperArgs(
        preparedAudioPath,
        outputPrefix,
        method,
        language,
        threads,
    );

    const startedAt = performance.now();

    const result = await runProcess(
        WHISPER_EXECUTABLE,
        args,
    );

    const elapsedMs = Math.round(
        performance.now() - startedAt,
    );

    await Promise.all([
        writeFile(
            join(rawDirectory, "stdout.log"),
            result.stdout,
            "utf8",
        ),
        writeFile(
            join(rawDirectory, "stderr.log"),
            result.stderr,
            "utf8",
        ),
    ]);

    // Evita aceptar una ejecución en la que Whisper
    // haya desactivado DTW silenciosamente.
    if (
        method === "dtw" &&
        !/\bdtw\s*=\s*1\b/.test(result.stderr)
    ) {
        throw new Error(
            "DTW was requested but was not enabled.",
        );
    }

    const rawJsonPath = `${outputPrefix}.json`;

    const rawOutput: unknown = JSON.parse(
        (await readFile(rawJsonPath, "utf8"))
            .replace(/^\uFEFF/, ""),
    );

    return {
        rawOutput,
        rawJsonPath,
        elapsedMs,
        normalizationOptions: {
            engineVersion: ENGINE_VERSION,
            model: MODEL_NAME,
            method,
            language,
            durationMs,
        },
    };
}
