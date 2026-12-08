import { z } from 'zod';

import { compositionStartMsSchema } from './composition-time.schema.js';

import {
  compositionImageElementSchema,
  compositionImageFitSchema,
  compositionShapeElementSchema,
  compositionTextElementSchema,
  compositionVisualElementBaseSchema
} from './composition-visual-elements.schema.js';

export const compositionAudioGainSchema = z.number().min(0).max(4);

export const compositionVideoPropertiesSchema = z.strictObject({
  resourceId: z.uuid(),
  fit: compositionImageFitSchema,
  sourceStartMs: compositionStartMsSchema,
  audioGain: compositionAudioGainSchema
});

export const compositionVideoElementSchema =
  compositionVisualElementBaseSchema.extend({
    type: z.literal('VIDEO'),
    properties: compositionVideoPropertiesSchema
  });

export const compositionTemporalElementSchema = z.discriminatedUnion('type', [
  compositionTextElementSchema,
  compositionImageElementSchema,
  compositionShapeElementSchema,
  compositionVideoElementSchema
]);

export type CompositionAudioGain = z.infer<typeof compositionAudioGainSchema>;

export type CompositionVideoProperties = z.infer<
  typeof compositionVideoPropertiesSchema
>;

export type CompositionVideoElement = z.infer<
  typeof compositionVideoElementSchema
>;

export type CompositionTemporalElement = z.infer<
  typeof compositionTemporalElementSchema
>;

export type CompositionTemporalElementType = CompositionTemporalElement['type'];
