import { z } from 'zod';

import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';
import {
  speechSynthesisInputSchema,
  speechSynthesisResultSchema
} from './speech-synthesis.schema.js';
import { subtitleSegmentationResultSchema } from './subtitle-segmentation.schema.js';
import { transcriptionInputSchema } from './transcription.schema.js';

export const narrationOperationKindSchema = z.enum([
  'SPEECH_SYNTHESIS',
  'SUBTITLE_GENERATION'
]);

const requestShape = {
  productionId: z.uuid(),
  reuseResultId: z.uuid().optional()
};

export const narrationOperationRequestSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...requestShape,
    kind: z.literal('SPEECH_SYNTHESIS'),
    input: speechSynthesisInputSchema
  }),
  z.strictObject({
    ...requestShape,
    kind: z.literal('SUBTITLE_GENERATION'),
    input: transcriptionInputSchema
  })
]);

export const narrationOperationStageSchema = z.enum([
  'PREPARING',
  'SYNTHESIZING',
  'TRANSCRIBING',
  'SEGMENTING',
  'FINALIZING'
]);

export const narrationOperationErrorSchema = z.strictObject({
  code: z.enum([
    'ENGINE_UNAVAILABLE',
    'VOICE_NOT_AUTHORIZED',
    'SOURCE_UNAVAILABLE',
    'RESULT_INCOMPATIBLE',
    'NO_SPEECH',
    'TIMEOUT',
    'ENGINE_FAILED',
    'STORAGE_FAILED',
    'INTERNAL_ERROR'
  ]),
  message: z.string().trim().min(1).max(500),
  retryable: z.boolean()
});

const operationShape = {
  id: z.uuid(),
  productionId: z.uuid(),
  kind: narrationOperationKindSchema,
  createdAt: z.iso.datetime()
};

const terminalShape = {
  startedAt: z.iso.datetime().nullable(),
  finishedAt: z.iso.datetime()
};

export const narrationOperationSchema = z
  .discriminatedUnion('status', [
    z.strictObject({
      ...operationShape,
      status: z.literal('PENDING')
    }),
    z.strictObject({
      ...operationShape,
      status: z.literal('RUNNING'),
      startedAt: z.iso.datetime(),
      stage: narrationOperationStageSchema
    }),
    z.strictObject({
      ...operationShape,
      status: z.literal('CANCELLING'),
      startedAt: z.iso.datetime()
    }),
    z.strictObject({
      ...operationShape,
      ...terminalShape,
      status: z.literal('SUCCEEDED'),
      startedAt: z.iso.datetime(),
      resultId: z.uuid(),
      reused: z.boolean()
    }),
    z.strictObject({
      ...operationShape,
      ...terminalShape,
      status: z.literal('FAILED'),
      error: narrationOperationErrorSchema
    }),
    z.strictObject({
      ...operationShape,
      ...terminalShape,
      status: z.literal('CANCELLED')
    })
  ])
  .superRefine((operation, ctx) => {
    const createdAt = Date.parse(operation.createdAt);
    const startedAt =
      'startedAt' in operation && operation.startedAt !== null
        ? Date.parse(operation.startedAt)
        : null;

    if (startedAt !== null && startedAt < createdAt) {
      ctx.addIssue({
        code: 'custom',
        path: ['startedAt'],
        message: 'Operation cannot start before it was created.'
      });
    }

    if (
      'finishedAt' in operation &&
      Date.parse(operation.finishedAt) <
        Math.max(createdAt, startedAt ?? createdAt)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['finishedAt'],
        message: 'Operation cannot finish before it was created or started.'
      });
    }

    if (operation.status === 'RUNNING') {
      const incompatibleStage =
        operation.kind === 'SPEECH_SYNTHESIS'
          ? operation.stage === 'TRANSCRIBING' ||
            operation.stage === 'SEGMENTING'
          : operation.stage === 'SYNTHESIZING';

      if (incompatibleStage) {
        ctx.addIssue({
          code: 'custom',
          path: ['stage'],
          message: 'Operation stage must match its kind.'
        });
      }
    }
  });

const resultShape = {
  id: z.uuid(),
  productionId: z.uuid(),
  createdAt: z.iso.datetime(),
  compatibilityKey: compositionResourceChecksumSchema
};

export const narrationResultSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    ...resultShape,
    kind: z.literal('SPEECH_SYNTHESIS'),
    audioAssetId: z.uuid(),
    assetFileId: z.uuid(),
    output: speechSynthesisResultSchema
  }),
  z.strictObject({
    ...resultShape,
    kind: z.literal('SUBTITLE_GENERATION'),
    output: subtitleSegmentationResultSchema
  })
]);

export type NarrationOperationKind = z.infer<
  typeof narrationOperationKindSchema
>;
export type NarrationOperationRequestInput = z.input<
  typeof narrationOperationRequestSchema
>;
export type NarrationOperationRequest = z.infer<
  typeof narrationOperationRequestSchema
>;
export type NarrationOperationStage = z.infer<
  typeof narrationOperationStageSchema
>;
export type NarrationOperationError = z.infer<
  typeof narrationOperationErrorSchema
>;
export type NarrationOperation = z.infer<typeof narrationOperationSchema>;
export type NarrationOperationStatus = NarrationOperation['status'];
export type NarrationResult = z.infer<typeof narrationResultSchema>;
