import { z } from 'zod';

import {
  compositionVisualElementBaseSchema,
  compositionTransformSchema,
  compositionTextPropertiesSchema,
  compositionRectanglePropertiesSchema,
  compositionImagePropertiesSchema,
  compositionVideoPropertiesSchema,
  compositionTemporalElementSchema,
  type CompositionTemporalElement
} from '@kinetik/contracts';

const commonUpdateSchema = compositionVisualElementBaseSchema
  .pick({
    name: true,
    opacity: true,
    visible: true
  })
  .partial()
  .extend({
    transform: compositionTransformSchema.partial().optional()
  });

export const elementUpdateSchema = z.discriminatedUnion('type', [
  commonUpdateSchema.extend({
    type: z.literal('TEXT'),
    properties: compositionTextPropertiesSchema.partial().optional()
  }),

  commonUpdateSchema.extend({
    type: z.literal('SHAPE'),
    properties: compositionRectanglePropertiesSchema
      .omit({ shape: true })
      .partial()
      .optional()
  }),

  commonUpdateSchema.extend({
    type: z.literal('IMAGE'),
    properties: compositionImagePropertiesSchema
      .pick({ fit: true })
      .partial()
      .optional()
  }),

  commonUpdateSchema.extend({
    type: z.literal('VIDEO'),
    properties: compositionVideoPropertiesSchema
      .pick({ fit: true })
      .partial()
      .optional()
  })
]);

export type ElementUpdate = z.infer<typeof elementUpdateSchema>;

export function applyElementUpdate(
  element: CompositionTemporalElement,
  update: ElementUpdate
): CompositionTemporalElement | null {
  const parsed = elementUpdateSchema.safeParse(update);

  if (!parsed.success || parsed.data.type !== element.type) {
    return null;
  }

  const { type, transform, properties, ...commonChanges } = parsed.data;

  const result = compositionTemporalElementSchema.safeParse({
    ...element,
    ...commonChanges,
    type,
    transform: {
      ...element.transform,
      ...transform
    },
    properties: {
      ...element.properties,
      ...properties
    }
  });

  return result.success ? result.data : null;
}
