import { z } from 'zod';

export const contentTypeSchema = z.enum(['REEL', 'STORY', 'CAROUSEL']);

const productionNameSchema = z.string().trim().min(1).max(120);

export const createProductionSchema = z.strictObject({
  projectId: z.uuid(),
  name: productionNameSchema,
  contentType: contentTypeSchema
});

export const updateProductionSchema = z.strictObject({
  name: productionNameSchema
});

export const productionSchema = z.strictObject({
  id: z.uuid(),
  projectId: z.uuid(),
  name: productionNameSchema,
  contentType: contentTypeSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
});

export const productionListSchema = z.array(productionSchema);

export const productionQuerySchema = z.strictObject({
  projectId: z.uuid().optional()
});

export type ContentType = z.infer<typeof contentTypeSchema>;

export type CreateProductionInput = z.infer<typeof createProductionSchema>;

export type UpdateProductionInput = z.infer<typeof updateProductionSchema>;

export type Production = z.infer<typeof productionSchema>;

export type ProductionList = z.infer<typeof productionListSchema>;

export type ProductionQuery = z.infer<typeof productionQuerySchema>;
