import { z } from 'zod';

import {
  compositionDurationMsSchema,
  compositionStartMsSchema,
  isCompositionTimeRangeSafe
} from './composition-time.schema.js';

import { compositionTemporalElementSchema } from './composition-temporal-elements.schema.js';

import { compositionVisualElementSchema } from './composition-visual-elements.schema.js';

export {
  compositionDurationMsSchema,
  compositionStartMsSchema
} from './composition-time.schema.js';

const compositionContainerNameSchema = z
  .string()
  .min(1)
  .max(120)
  .refine((value) => value.trim().length > 0, {
    message: 'Container name must not be blank.'
  });

export const compositionStaticLayerSchema = z.strictObject({
  element: compositionVisualElementSchema
});

export const compositionTemporalLayerSchema = z
  .strictObject({
    element: compositionTemporalElementSchema,
    startMs: compositionStartMsSchema,
    durationMs: compositionDurationMsSchema
  })
  .superRefine((layer, ctx) => {
    if (!isCompositionTimeRangeSafe(layer.startMs, layer.durationMs)) {
      ctx.addIssue({
        code: 'custom',
        path: ['durationMs'],
        message: 'Layer time range exceeds the safe integer range.'
      });
    }

    if (
      layer.element.type === 'VIDEO' &&
      !isCompositionTimeRangeSafe(
        layer.element.properties.sourceStartMs,
        layer.durationMs
      )
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['element', 'properties', 'sourceStartMs'],
        message: 'Video source time range exceeds the safe integer range.'
      });
    }
  });

const compositionContainerShape = {
  id: z.uuid(),
  name: compositionContainerNameSchema
};

export const compositionPageSchema = z.strictObject({
  ...compositionContainerShape,
  layers: z.array(compositionStaticLayerSchema)
});

export const compositionSceneSchema = z
  .strictObject({
    ...compositionContainerShape,
    durationMs: compositionDurationMsSchema,
    layers: z.array(compositionTemporalLayerSchema)
  })
  .superRefine((scene, ctx) => {
    for (const [index, layer] of scene.layers.entries()) {
      if (layer.startMs >= scene.durationMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', index, 'startMs'],
          message: 'Layer must start before the end of the scene.'
        });

        continue;
      }

      if (layer.durationMs > scene.durationMs - layer.startMs) {
        ctx.addIssue({
          code: 'custom',
          path: ['layers', index, 'durationMs'],
          message: 'Layer must not extend beyond the scene duration.'
        });
      }
    }
  });

type CompositionContainerIdentity = {
  id: string;
  layers: readonly {
    element: {
      id: string;
    };
  }[];
};

function validateUniqueCompositionIds(
  containers: readonly CompositionContainerIdentity[],
  ctx: z.RefinementCtx
): void {
  const seenIds = new Set<string>();

  function registerId(id: string, path: (string | number)[]): void {
    const normalizedId = id.toLowerCase();

    if (seenIds.has(normalizedId)) {
      ctx.addIssue({
        code: 'custom',
        path,
        message: 'Composition identifiers must be unique.'
      });

      return;
    }

    seenIds.add(normalizedId);
  }

  for (const [index, container] of containers.entries()) {
    registerId(container.id, [index, 'id']);

    for (const [layerIndex, layer] of container.layers.entries()) {
      registerId(layer.element.id, [
        index,
        'layers',
        layerIndex,
        'element',
        'id'
      ]);
    }
  }
}

export const compositionPagesSchema = z
  .array(compositionPageSchema)
  .min(1)
  .superRefine(validateUniqueCompositionIds);

export const compositionScenesSchema = z
  .array(compositionSceneSchema)
  .min(1)
  .superRefine((scenes, ctx) => {
    validateUniqueCompositionIds(scenes, ctx);

    let totalDurationMs = 0;

    for (const [index, scene] of scenes.entries()) {
      totalDurationMs += scene.durationMs;

      if (!Number.isSafeInteger(totalDurationMs)) {
        ctx.addIssue({
          code: 'custom',
          path: [index, 'durationMs'],
          message: 'Total composition duration exceeds the safe integer range.'
        });

        break;
      }
    }
  });

export type CompositionDurationMs = z.infer<typeof compositionDurationMsSchema>;

export type CompositionStartMs = z.infer<typeof compositionStartMsSchema>;

export type CompositionStaticLayer = z.infer<
  typeof compositionStaticLayerSchema
>;

export type CompositionTemporalLayer = z.infer<
  typeof compositionTemporalLayerSchema
>;

export type CompositionPage = z.infer<typeof compositionPageSchema>;

export type CompositionScene = z.infer<typeof compositionSceneSchema>;

export type CompositionPages = z.infer<typeof compositionPagesSchema>;

export type CompositionScenes = z.infer<typeof compositionScenesSchema>;
