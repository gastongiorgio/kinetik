import { z } from 'zod';

import { compositionDocumentSchema } from '../compositions/composition-document.schema.js';

export const productionDraftRevisionSchema = z
  .number()
  .int()
  .min(1)
  .max(2147483647);

export const createProductionDraftSchema = z.strictObject({
  composition: compositionDocumentSchema
});

export const updateProductionDraftSchema = z.strictObject({
  composition: compositionDocumentSchema,
  expectedRevision: productionDraftRevisionSchema
});

export const productionDraftSchema = z.strictObject({
  productionId: z.uuid(),
  composition: compositionDocumentSchema,
  revision: productionDraftRevisionSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
});

export type ProductionDraftRevision = z.infer<
  typeof productionDraftRevisionSchema
>;

export type CreateProductionDraftInput = z.infer<
  typeof createProductionDraftSchema
>;

export type UpdateProductionDraftInput = z.infer<
  typeof updateProductionDraftSchema
>;

export type ProductionDraft = z.infer<typeof productionDraftSchema>;
