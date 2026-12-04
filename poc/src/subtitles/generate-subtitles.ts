import { mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import {
    subtitleMethodSchema,
} from "../schemas/subtitles.schema.js";

import { transcribeAudio } from "./transcribe-audio.js";
import { normalizeSubtitles } from "./normalize-timestamps.js";
import { exportSubtitles } from "./export-subtitles.js";

/**
 * Muestra las opciones disponibles de la CLI.
 */
function printHelp(): void {
    console.log(`
Kinetik - Subtitle Generator

Usage:
  tsx src/subtitles/generate-subtitles.ts [options]

Required:
  --input <path>       Input audio file
  --output <path>      New output directory

Optional:
  --method <method>    dtw | conventional (default: dtw)
  --language <code>    Language code (default: es)
  --threads <number>   CPU threads (default: 8)
  --help               Show this help
`);
}

/**
 * Coordina la generación completa de subtítulos.
 */
async function main(): Promise<void> {
    const { values } = parseArgs({
        options: {
            input: { type: "string" },
            output: { type: "string" },
            method: {
                type: "string",
                default: "dtw",
            },
            language: {
                type: "string",
                default: "es",
            },
            threads: {
                type: "string",
                default: "8",
            },
            help: {
                type: "boolean",
                default: false,
            },
        },
        strict: true,
        allowPositionals: false,
    });

    if (values.help) {
        printHelp();
        return;
    }

    if (!values.input?.trim() || !values.output?.trim()) {
        throw new Error(
            "Both --input and --output are required.",
        );
    }

    const method = subtitleMethodSchema.parse(
        values.method,
    );

    const language = values.language ?? "es";
    const threads = Number(values.threads);

    if (
        !Number.isSafeInteger(threads) ||
        threads <= 0
    ) {
        throw new Error(
            "Threads must be a positive integer.",
        );
    }

    const inputPath = resolve(values.input);
    const outputDirectory = resolve(values.output);

    const rawDirectory = join(
        outputDirectory,
        "raw",
    );

    const startedAt = performance.now();

    console.log("\nKinetik - Subtitle Generator");
    console.log("-----------------------------");
    console.log(`Input: ${inputPath}`);
    console.log(`Output: ${outputDirectory}`);
    console.log(`Method: ${method}`);
    console.log(`Language: ${language}`);
    console.log(`Threads: ${threads}`);

    await mkdir(dirname(outputDirectory), {
        recursive: true,
    });

    // Reserva un directorio exclusivo para esta generación.
    // Si ya existe, la operación falla sin modificarlo.
    await mkdir(outputDirectory);

    try {
        console.log("\n[1/3] Transcribing audio...");

        const transcription = await transcribeAudio({
            inputPath,
            rawDirectory,
            method,
            language,
            threads,
        });

        console.log("[2/3] Normalizing timestamps...");

        const subtitles = normalizeSubtitles(
            transcription.rawOutput,
            transcription.normalizationOptions,
        );

        console.log("[3/3] Exporting subtitles...");

        const paths = await exportSubtitles(
            subtitles,
            outputDirectory,
        );

        const elapsedMs = Math.round(
            performance.now() - startedAt,
        );

        const minimumDurationMs = Math.min(
            ...subtitles.words.map(
                (word) => word.endMs - word.startMs,
            ),
        );

        console.log("\nGeneration completed.");
        console.log("-----------------------------");
        console.log(`Engine: ${subtitles.engine}`);
        console.log(`Version: ${subtitles.engineVersion}`);
        console.log(`Model: ${subtitles.model}`);
        console.log(`Method: ${subtitles.method}`);
        console.log(`Audio duration: ${subtitles.durationMs} ms`);
        console.log(`Recognized words: ${subtitles.words.length}`);
        console.log(`Minimum word duration: ${minimumDurationMs} ms`);
        console.log(`Warnings: ${subtitles.warnings.length}`);
        console.log(`Transcription time: ${transcription.elapsedMs} ms`);
        console.log(`Total time: ${elapsedMs} ms`);

        console.log("\nGenerated files:");
        console.log(`JSON: ${paths.json}`);
        console.log(`SRT: ${paths.srt}`);
        console.log(`TXT: ${paths.txt}`);
        console.log(`Raw JSON: ${transcription.rawJsonPath}`);

        if (subtitles.warnings.length > 0) {
            console.log("\nNormalization warnings:");

            for (const warning of subtitles.warnings) {
                console.log(
                    `- [${warning.code}] ${warning.message}`,
                );
            }
        }
    } catch (error) {
        // Elimina únicamente el directorio creado por
        // esta ejecución si la generación queda incompleta.
        try {
            await rm(outputDirectory, {
                recursive: true,
                force: true,
            });
        } catch (cleanupError) {
            throw new AggregateError(
                [error, cleanupError],
                "Generation and cleanup failed.",
            );
        }

        throw error;
    }
}

main().catch((error: unknown) => {
    console.error("\nSubtitle generation failed.");
    console.error(error);
    process.exitCode = 1;
});
