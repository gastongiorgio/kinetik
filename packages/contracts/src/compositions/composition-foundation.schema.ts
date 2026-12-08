import { z } from 'zod';

import { contentTypeSchema } from '../productions/production.schema.js';

export const compositionSchemaVersionSchema = z.literal(1);

export const compositionCanvasSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  backgroundColor: z
    .string()
    .length(7)
    .regex(/^#[0-9a-fA-F]{6}$/)
});

export const compositionTimingSchema = z.strictObject({
  fps: z.number().int().positive()
});

export const staticCompositionOutputSchema = z.strictObject({
  format: z.literal('PNG')
});

export const temporalCompositionOutputSchema = z.strictObject({
  format: z.literal('MP4')
});

const compositionFoundationShape = {
  schemaVersion: compositionSchemaVersionSchema,
  canvas: compositionCanvasSchema
};

export const staticCompositionFoundationSchema = z.strictObject({
  ...compositionFoundationShape,
  contentType: contentTypeSchema.extract(['STORY', 'CAROUSEL']),
  mode: z.literal('STATIC'),
  output: staticCompositionOutputSchema
});

export const temporalCompositionFoundationSchema = z.strictObject({
  ...compositionFoundationShape,
  contentType: contentTypeSchema.extract(['REEL', 'STORY']),
  mode: z.literal('TEMPORAL'),
  timing: compositionTimingSchema,
  output: temporalCompositionOutputSchema
});

export const compositionFoundationSchema = z.discriminatedUnion('mode', [
  staticCompositionFoundationSchema,
  temporalCompositionFoundationSchema
]);

export type CompositionSchemaVersion = z.infer<
  typeof compositionSchemaVersionSchema
>;

export type CompositionCanvas = z.infer<typeof compositionCanvasSchema>;

export type CompositionTiming = z.infer<typeof compositionTimingSchema>;

export type StaticCompositionOutput = z.infer<
  typeof staticCompositionOutputSchema
>;

export type TemporalCompositionOutput = z.infer<
  typeof temporalCompositionOutputSchema
>;

export type StaticCompositionFoundation = z.infer<
  typeof staticCompositionFoundationSchema
>;

export type TemporalCompositionFoundation = z.infer<
  typeof temporalCompositionFoundationSchema
>;

export type CompositionFoundation = z.infer<typeof compositionFoundationSchema>;

export type CompositionMode = CompositionFoundation['mode'];
