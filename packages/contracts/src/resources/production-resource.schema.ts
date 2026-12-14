import { z } from 'zod';

export const addProductionResourcesSchema = z.strictObject({
  assetIds: z.array(z.uuid()).min(1)
});

export const productionResourceSelectionSchema = z.strictObject({
  assetIds: z.array(z.uuid())
});

export type AddProductionResourcesInput = z.infer<
  typeof addProductionResourcesSchema
>;

export type ProductionResourceSelection = z.infer<
  typeof productionResourceSelectionSchema
>;
