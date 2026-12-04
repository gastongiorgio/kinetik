import { z } from "zod";

import {
    subtitlesSchema,
    type SubtitleMethod,
    type SubtitleWarning,
    type SubtitleWord,
    type Subtitles,
} from "../schemas/subtitles.schema.js";

const MIN_DURATION_MS = 34;
const SHORT_DURATION_MS = 100;

/**
 * Estructura de los tokens exportados por Whisper.cpp.
 */
const whisperTokenSchema = z.object({
    text: z.string(),
    id: z.number().int(),
    t_dtw: z.number().int().optional(),
});

const whisperSegmentSchema = z.object({
    text: z.string(),
    offsets: z.object({
        from: z.number().int(),
        to: z.number().int(),
    }),
    tokens: z.array(whisperTokenSchema).optional(),
});

const whisperOutputSchema = z.object({
    transcription: z.array(whisperSegmentSchema).min(1),
});

type WhisperSegment = z.infer<typeof whisperSegmentSchema>;

export interface NormalizeSubtitlesOptions {
    engineVersion: string;
    model: string;
    method: SubtitleMethod;
    language: string;
    durationMs: number;
}

/**
 * Normaliza los espacios sin alterar el contenido textual.
 */
function normalizeText(text: string): string {
    return text.trim().replace(/\s+/g, " ");
}

/**
 * Extrae las palabras mediante la segmentación convencional.
 */
function extractConventionalWords(
    segments: WhisperSegment[],
    warnings: SubtitleWarning[],
): SubtitleWord[] {
    const words: SubtitleWord[] = [];

    for (const segment of segments) {
        const text = normalizeText(segment.text);

        if (!text) {
            warnings.push({
                code: "EMPTY_SEGMENT",
                message: "An empty Whisper segment was ignored.",
            });

            continue;
        }

        words.push({
            text,
            startMs: segment.offsets.from,
            endMs: segment.offsets.to,
        });
    }

    return words;
}

/**
 * Reconstruye palabras a partir de los tokens DTW.
 *
 * Las marcas DTW están expresadas en unidades de 10 ms.
 * El inicio del primer token se utiliza como inicio de
 * visualización de la palabra.
 */
function extractDtwWords(
    segments: WhisperSegment[],
    durationMs: number,
    warnings: SubtitleWarning[],
): SubtitleWord[] {
    const words: Array<{
        text: string;
        startMs: number;
    }> = [];

    for (const segment of segments) {
        if (!segment.text.trim()) {
            warnings.push({
                code: "EMPTY_SEGMENT",
                message: "An empty Whisper segment was ignored.",
            });

            continue;
        }

        if (!segment.tokens?.length) {
            throw new Error("DTW segment has no tokens.");
        }

        let startsNewWord = true;

        for (const token of segment.tokens) {
            // Ignora los tokens internos de control sin marca DTW.
            if (
                /^\[_[A-Z0-9_]+\]$/.test(token.text) &&
                (token.t_dtw ?? -1) < 0
            ) {
                continue;
            }

            if (!token.text.trim()) {
                startsNewWord = true;
                continue;
            }

            const timestamp = token.t_dtw;

            if (timestamp === undefined || timestamp < 0) {
                throw new Error(
                    `Missing DTW timestamp for token: ${token.text}`,
                );
            }

            const previousWord = words.at(-1);

            if (
                startsNewWord ||
                /^\s/.test(token.text) ||
                !previousWord
            ) {
                words.push({
                    text: token.text.trim(),
                    startMs: timestamp * 10,
                });
            } else {
                previousWord.text += token.text;
            }

            startsNewWord = false;
        }
    }

    return words.map((word, index) => ({
        text: normalizeText(word.text),
        startMs: word.startMs,
        endMs: words[index + 1]?.startMs ?? durationMs,
    }));
}

/**
 * Corrige intervalos temporales inválidos conservando
 * el orden y el contenido de todas las palabras.
 */
function normalizeWordTimings(
    words: SubtitleWord[],
    durationMs: number,
    warnings: SubtitleWarning[],
): SubtitleWord[] {
    if (words.length * MIN_DURATION_MS > durationMs) {
        throw new Error(
            "Audio is too short to display all recognized words.",
        );
    }

    let previousEnd = 0;

    return words.map((word, index) => {
        const originalDuration = word.endMs - word.startMs;

        if (
            word.startMs < 0 ||
            word.endMs > durationMs ||
            originalDuration <= 0
        ) {
            warnings.push({
                code: "INVALID_TIMESTAMP",
                message: `Invalid timestamps for "${word.text}".`,
                wordIndex: index,
            });
        }

        if (originalDuration < SHORT_DURATION_MS) {
            warnings.push({
                code: "SHORT_DURATION",
                message:
                    `"${word.text}" has an original display ` +
                    `duration of ${originalDuration} ms.`,
                wordIndex: index,
            });
        }

        if (word.startMs < previousEnd) {
            warnings.push({
                code: "OVERLAPPING_TIMESTAMPS",
                message: `Overlapping timestamps for "${word.text}".`,
                wordIndex: index,
            });
        }

        // Reserva tiempo suficiente para las palabras restantes.
        const remainingWords = words.length - index - 1;

        const latestEnd =
            durationMs - remainingWords * MIN_DURATION_MS;

        const latestStart = latestEnd - MIN_DURATION_MS;

        const startMs = Math.min(
            latestStart,
            Math.max(previousEnd, word.startMs, 0),
        );

        const endMs = Math.min(
            latestEnd,
            Math.max(startMs + MIN_DURATION_MS, word.endMs),
        );

        if (
            startMs !== word.startMs ||
            endMs !== word.endMs
        ) {
            warnings.push({
                code: "TIMESTAMP_ADJUSTED",
                message:
                    `"${word.text}": ` +
                    `${word.startMs}-${word.endMs} ms adjusted to ` +
                    `${startMs}-${endMs} ms.`,
                wordIndex: index,
            });
        }

        previousEnd = endMs;

        return {
            text: word.text,
            startMs,
            endMs,
        };
    });
}

/**
 * Convierte la salida original de Whisper.cpp en
 * el contrato común de subtítulos de Kinetik.
 */
export function normalizeSubtitles(
    rawOutput: unknown,
    options: NormalizeSubtitlesOptions,
): Subtitles {
    const durationMs = z
        .number()
        .int()
        .positive()
        .parse(options.durationMs);

    const output = whisperOutputSchema.parse(rawOutput);

    const warnings: SubtitleWarning[] = [];

    const originalText = normalizeText(
        output.transcription
            .map((segment) => segment.text)
            .join(" "),
    );

    const extractedWords =
        options.method === "dtw"
            ? extractDtwWords(
                output.transcription,
                durationMs,
                warnings,
            )
            : extractConventionalWords(
                output.transcription,
                warnings,
            );

    if (extractedWords.length === 0) {
        throw new Error("No subtitle words were recognized.");
    }

    const reconstructedText = normalizeText(
        extractedWords.map((word) => word.text).join(" "),
    );

    // Impide perder o modificar palabras silenciosamente.
    if (originalText !== reconstructedText) {
        throw new Error(
            "Reconstructed words do not match the original transcription.",
        );
    }

    const words = normalizeWordTimings(
        extractedWords,
        durationMs,
        warnings,
    );

    return subtitlesSchema.parse({
        schemaVersion: 1,
        engine: "whisper.cpp",
        engineVersion: options.engineVersion,
        model: options.model,
        method: options.method,
        language: options.language,
        durationMs,
        text: originalText,
        words,
        warnings,
    });
}
