import { z } from 'zod';

import { compositionDurationMsSchema } from './composition-time.schema.js';

export const compositionResourceChecksumSchema = z
  .string()
  .length(64)
  .regex(/^[0-9a-fA-F]{64}$/);

const compositionResourceShape = {
  id: z.uuid(),
  assetFileId: z.uuid().nullable(),
  name: z
    .string()
    .min(1)
    .max(255)
    .refine((value) => value.trim().length > 0, {
      message: 'Resource name must not be blank.'
    }),
  checksum: compositionResourceChecksumSchema
};

export const compositionImageResourceSchema = z.strictObject({
  ...compositionResourceShape,
  mediaType: z.literal('IMAGE')
});

export const compositionVideoResourceSchema = z.strictObject({
  ...compositionResourceShape,
  mediaType: z.literal('VIDEO'),
  durationMs: compositionDurationMsSchema.nullable()
});

export const compositionAudioResourceSchema = z.strictObject({
  ...compositionResourceShape,
  mediaType: z.literal('AUDIO'),
  durationMs: compositionDurationMsSchema.nullable()
});

export const compositionResourceReferenceSchema = z.discriminatedUnion(
  'mediaType',
  [
    compositionImageResourceSchema,
    compositionVideoResourceSchema,
    compositionAudioResourceSchema
  ]
);

export const compositionResourcesSchema = z
  .array(compositionResourceReferenceSchema)
  .superRefine((resources, ctx) => {
    const seenIds = new Set<string>();

    for (const [index, resource] of resources.entries()) {
      const normalizedId = resource.id.toLowerCase();

      if (seenIds.has(normalizedId)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'id'],
          message: 'Composition resource identifiers must be unique.'
        });

        continue;
      }

      seenIds.add(normalizedId);
    }
  });

export type CompositionResourceChecksum = z.infer<
  typeof compositionResourceChecksumSchema
>;

export type CompositionImageResource = z.infer<
  typeof compositionImageResourceSchema
>;

export type CompositionVideoResource = z.infer<
  typeof compositionVideoResourceSchema
>;

export type CompositionAudioResource = z.infer<
  typeof compositionAudioResourceSchema
>;

export type CompositionResourceReference = z.infer<
  typeof compositionResourceReferenceSchema
>;

export type CompositionResources = z.infer<typeof compositionResourcesSchema>;

export type CompositionResourceMediaType =
  CompositionResourceReference['mediaType'];
