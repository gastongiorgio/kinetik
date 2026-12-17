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
    visible: true,
    locked: true,
    safeAreaPolicy: true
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

  const { type, transform, properties, locked, ...commonChanges } = parsed.data;

  // El bloqueo protege al elemento incluso si una accion
  // intenta modificarlo sin pasar por la interfaz.

  if (
    element.locked &&
    (transform !== undefined ||
      properties !== undefined ||
      commonChanges.name !== undefined ||
      commonChanges.opacity !== undefined ||
      commonChanges.safeAreaPolicy !== undefined)
  ) {
    return null;
  }

  // Bloquear o desbloquear debe ser una operacion independiente.

  if (
    locked !== undefined &&
    (transform !== undefined ||
      properties !== undefined ||
      Object.keys(commonChanges).length > 0)
  ) {
    return null;
  }

  const result = compositionTemporalElementSchema.safeParse({
    ...element,
    ...commonChanges,

    // Omitir el valor cuando se desbloquea para recuperar
    // la representacion original de los elementos anteriores.

    ...(locked === undefined ? {} : { locked: locked || undefined }),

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
