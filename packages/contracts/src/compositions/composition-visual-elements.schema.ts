import { z } from 'zod';

import { compositionCanvasSchema } from './composition-foundation.schema.js';

import { compositionSafeAreaPolicySchema } from './composition-safe-area.schema.js';

export const compositionColorSchema =
  compositionCanvasSchema.shape.backgroundColor;

export const compositionTransformSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
  width: z.number().positive(),
  height: z.number().positive(),
  rotation: z.number()
});

export const compositionVisualElementBaseSchema = z.strictObject({
  id: z.uuid(),
  name: z
    .string()
    .min(1)
    .max(120)
    .refine((value) => value.trim().length > 0, {
      message: 'Element name must not be blank.'
    }),
  transform: compositionTransformSchema,
  opacity: z.number().min(0).max(1),
  visible: z.boolean(),
  locked: z.boolean().optional(),
  safeAreaPolicy: compositionSafeAreaPolicySchema.optional()
});

export const compositionFontStyleSchema = z.enum(['NORMAL', 'ITALIC']);

export const compositionTextAlignmentSchema = z.enum([
  'LEFT',
  'CENTER',
  'RIGHT'
]);

export const compositionVerticalAlignmentSchema = z.enum([
  'TOP',
  'MIDDLE',
  'BOTTOM'
]);

export const compositionTextWidthModeSchema = z.enum(['AUTO', 'FIXED']);

export const compositionTextPropertiesSchema = z.strictObject({
  widthMode: compositionTextWidthModeSchema.optional(),
  text: z.string(),
  fontFamily: z
    .string()
    .min(1)
    .max(200)
    .refine((value) => value.trim().length > 0, {
      message: 'Font family must not be blank.'
    }),
  fontSize: z.number().positive(),
  fontWeight: z.number().int().min(1).max(1000),
  fontStyle: compositionFontStyleSchema,
  color: compositionColorSchema,
  alignment: compositionTextAlignmentSchema,
  verticalAlignment: compositionVerticalAlignmentSchema,
  lineHeight: z.number().positive(),
  letterSpacing: z.number()
});

export const compositionTextElementSchema =
  compositionVisualElementBaseSchema.extend({
    type: z.literal('TEXT'),
    properties: compositionTextPropertiesSchema
  });

export const compositionImageFitSchema = z.enum([
  'CONTAIN',
  'COVER',
  'STRETCH'
]);

export const compositionImagePropertiesSchema = z.strictObject({
  resourceId: z.uuid(),
  fit: compositionImageFitSchema
});

export const compositionImageElementSchema =
  compositionVisualElementBaseSchema.extend({
    type: z.literal('IMAGE'),
    properties: compositionImagePropertiesSchema
  });

export const compositionShapeStrokeSchema = z.strictObject({
  color: compositionColorSchema,
  width: z.number().positive()
});

const compositionShapeAppearance = {
  fillColor: compositionColorSchema.nullable(),
  stroke: compositionShapeStrokeSchema.nullable()
};

export const compositionRectanglePropertiesSchema = z.strictObject({
  ...compositionShapeAppearance,
  shape: z.literal('RECTANGLE'),
  cornerRadius: z.number().nonnegative()
});

export const compositionEllipsePropertiesSchema = z.strictObject({
  ...compositionShapeAppearance,
  shape: z.literal('ELLIPSE')
});

export const compositionShapePropertiesSchema = z.discriminatedUnion('shape', [
  compositionRectanglePropertiesSchema,
  compositionEllipsePropertiesSchema
]);

export const compositionShapeElementSchema = compositionVisualElementBaseSchema
  .extend({
    type: z.literal('SHAPE'),
    properties: compositionShapePropertiesSchema
  })
  .refine(
    (element) =>
      element.properties.shape !== 'RECTANGLE' ||
      element.properties.cornerRadius <=
        Math.min(element.transform.width, element.transform.height) / 2,
    {
      path: ['properties', 'cornerRadius'],
      message:
        'Corner radius must not exceed half of the shortest element dimension.'
    }
  );

export const compositionVisualElementSchema = z.discriminatedUnion('type', [
  compositionTextElementSchema,
  compositionImageElementSchema,
  compositionShapeElementSchema
]);

export type CompositionColor = z.infer<typeof compositionColorSchema>;

export type CompositionTransform = z.infer<typeof compositionTransformSchema>;

export type CompositionVisualElementBase = z.infer<
  typeof compositionVisualElementBaseSchema
>;

export type CompositionFontStyle = z.infer<typeof compositionFontStyleSchema>;

export type CompositionTextAlignment = z.infer<
  typeof compositionTextAlignmentSchema
>;

export type CompositionVerticalAlignment = z.infer<
  typeof compositionVerticalAlignmentSchema
>;

export type CompositionTextProperties = z.infer<
  typeof compositionTextPropertiesSchema
>;

export type CompositionTextElement = z.infer<
  typeof compositionTextElementSchema
>;

export type CompositionImageFit = z.infer<typeof compositionImageFitSchema>;

export type CompositionImageProperties = z.infer<
  typeof compositionImagePropertiesSchema
>;

export type CompositionImageElement = z.infer<
  typeof compositionImageElementSchema
>;

export type CompositionShapeStroke = z.infer<
  typeof compositionShapeStrokeSchema
>;

export type CompositionRectangleProperties = z.infer<
  typeof compositionRectanglePropertiesSchema
>;

export type CompositionEllipseProperties = z.infer<
  typeof compositionEllipsePropertiesSchema
>;

export type CompositionShapeProperties = z.infer<
  typeof compositionShapePropertiesSchema
>;

export type CompositionShapeElement = z.infer<
  typeof compositionShapeElementSchema
>;

export type CompositionVisualElement = z.infer<
  typeof compositionVisualElementSchema
>;

export type CompositionVisualElementType = CompositionVisualElement['type'];
