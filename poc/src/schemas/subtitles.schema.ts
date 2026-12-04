import { z } from "zod";

/**
 * Métodos de sincronización disponibles.
 */
export const subtitleMethodSchema = z.enum([
    "dtw",
    "conventional",
]);

export type SubtitleMethod = z.infer<
    typeof subtitleMethodSchema
>;

/**
 * Representa una palabra con sus marcas temporales
 * de visualización expresadas en milisegundos.
 */
export const subtitleWordSchema = z
    .strictObject({
        text: z.string().trim().min(1),
        startMs: z.number().int().nonnegative(),
        endMs: z.number().int().nonnegative(),
    })
    .refine(
        (word) => word.endMs > word.startMs,
        {
            message: "End time must be greater than start time.",
            path: ["endMs"],
        },
    );

export type SubtitleWord = z.infer<
    typeof subtitleWordSchema
>;

/**
 * Advertencias generadas durante la normalización
 * de las marcas temporales.
 */
export const subtitleWarningSchema = z.strictObject({
    code: z.enum([
        "EMPTY_SEGMENT",
        "INVALID_TIMESTAMP",
        "SHORT_DURATION",
        "OVERLAPPING_TIMESTAMPS",
        "TIMESTAMP_ADJUSTED",
        "MISSING_TOKEN_TIMESTAMP",
    ]),
    message: z.string().min(1),
    wordIndex: z.number().int().nonnegative().optional(),
});

export type SubtitleWarning = z.infer<
    typeof subtitleWarningSchema
>;

/**
 * Contrato común de subtítulos, independiente del
 * método de sincronización y del motor de renderizado.
 */
export const subtitlesSchema = z
    .strictObject({
        schemaVersion: z.literal(1),
        engine: z.literal("whisper.cpp"),
        engineVersion: z.string().min(1),
        model: z.string().min(1),
        method: subtitleMethodSchema,
        language: z.string().trim().min(2),
        durationMs: z.number().int().positive(),
        text: z.string().trim().min(1),
        words: z.array(subtitleWordSchema).min(1),
        warnings: z.array(subtitleWarningSchema),
    })
    .superRefine((data, ctx) => {
        let previousEnd = 0;

        for (const [index, word] of data.words.entries()) {
            if (word.startMs < previousEnd) {
                ctx.addIssue({
                    code: "custom",
                    path: ["words", index, "startMs"],
                    message: "Word timestamps must not overlap.",
                });
            }

            if (word.endMs > data.durationMs) {
                ctx.addIssue({
                    code: "custom",
                    path: ["words", index, "endMs"],
                    message: "Word exceeds audio duration.",
                });
            }

            previousEnd = word.endMs;
        }
    });

export type Subtitles = z.infer<
    typeof subtitlesSchema
>;
