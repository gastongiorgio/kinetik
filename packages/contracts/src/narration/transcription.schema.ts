import { z } from 'zod';

import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';
import {
  compositionDurationMsSchema,
  compositionStartMsSchema
} from '../compositions/composition-time.schema.js';

export const transcriptionMethodSchema = z.enum(['DTW', 'CONVENTIONAL']);

export const transcriptionLanguageSchema = z.string().regex(/^[a-z]{2,3}$/);

const transcriptionOptionsShape = {
  audioAssetId: z.uuid(),
  language: transcriptionLanguageSchema,
  method: transcriptionMethodSchema
};

export const transcriptionInputSchema = z.strictObject({
  ...transcriptionOptionsShape,
  language: transcriptionLanguageSchema.default('es'),
  method: transcriptionMethodSchema.default('DTW')
});

export const transcriptionSourceSchema = z.strictObject({
  assetFileId: z.uuid(),
  checksum: compositionResourceChecksumSchema,
  durationMs: compositionDurationMsSchema
});

export const transcriptionEngineSchema = z.strictObject({
  id: z.string().trim().min(1).max(80),
  version: z.string().trim().min(1).max(120),
  model: z.string().trim().min(1).max(255),
  modelChecksum: compositionResourceChecksumSchema,
  parameters: z.record(
    z.string().min(1).max(80),
    z.union([z.string().max(500), z.number(), z.boolean(), z.null()])
  )
});

export const transcriptionWordSchema = z
  .strictObject({
    text: z.string().trim().min(1).regex(/^\S+$/u),
    startMs: compositionStartMsSchema,
    endMs: compositionDurationMsSchema
  })
  .refine((word) => word.endMs > word.startMs, {
    path: ['endMs'],
    message: 'Word end time must be greater than its start time.'
  });

export const transcriptionWarningSchema = z.strictObject({
  code: z.enum([
    'EMPTY_SEGMENT',
    'INVALID_TIMESTAMP',
    'SHORT_DURATION',
    'OVERLAPPING_TIMESTAMPS',
    'TIMESTAMP_ADJUSTED',
    'MISSING_TOKEN_TIMESTAMP'
  ]),
  message: z.string().trim().min(1),
  wordIndex: z.number().int().nonnegative().optional()
});

export const transcriptionResultSchema = z
  .strictObject({
    input: z.strictObject(transcriptionOptionsShape),
    source: transcriptionSourceSchema,
    engine: transcriptionEngineSchema,
    text: z.string().trim().min(1),
    words: z.array(transcriptionWordSchema).min(1),
    warnings: z.array(transcriptionWarningSchema)
  })
  .superRefine((result, ctx) => {
    let previousEndMs = 0;

    for (const [index, word] of result.words.entries()) {
      if (word.startMs < previousEndMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['words', index, 'startMs'],
          message: 'Transcription words must be ordered and must not overlap.'
        });
      }

      if (word.endMs > result.source.durationMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['words', index, 'endMs'],
          message: 'Transcription word exceeds the source audio duration.'
        });
      }

      previousEndMs = Math.max(previousEndMs, word.endMs);
    }

    if (result.text !== result.words.map((word) => word.text).join(' ')) {
      ctx.addIssue({
        code: 'custom',
        path: ['text'],
        message: 'Transcription text must match the recognized words in order.'
      });
    }

    for (const [index, warning] of result.warnings.entries()) {
      if (
        warning.wordIndex !== undefined &&
        warning.wordIndex >= result.words.length
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['warnings', index, 'wordIndex'],
          message: 'Warning must reference an existing transcription word.'
        });
      }
    }
  });

export type TranscriptionMethod = z.infer<typeof transcriptionMethodSchema>;
export type TranscriptionLanguage = z.infer<typeof transcriptionLanguageSchema>;
export type TranscriptionInput = z.input<typeof transcriptionInputSchema>;
export type TranscriptionOptions = z.infer<typeof transcriptionInputSchema>;
export type TranscriptionSource = z.infer<typeof transcriptionSourceSchema>;
export type TranscriptionEngine = z.infer<typeof transcriptionEngineSchema>;
export type TranscriptionWord = z.infer<typeof transcriptionWordSchema>;
export type TranscriptionWarning = z.infer<typeof transcriptionWarningSchema>;
export type TranscriptionResult = z.infer<typeof transcriptionResultSchema>;
