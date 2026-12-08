import {
  createProductionSchema,
  productionListSchema,
  productionQuerySchema,
  productionSchema,
  updateProductionSchema,
  type CreateProductionInput,
  type Production,
  type ProductionList,
  type ProductionQuery,
  type UpdateProductionInput
} from '@kinetik/contracts';

import { apiClient } from './client';

export async function getProductions(
  query: ProductionQuery = {},
  signal?: AbortSignal
): Promise<ProductionList> {
  const params = productionQuerySchema.parse(query);

  const response = await apiClient.get<unknown>('/productions', {
    params,
    signal
  });

  return productionListSchema.parse(response.data);
}

export async function getProduction(
  id: string,
  signal?: AbortSignal
): Promise<Production> {
  const validId = productionSchema.shape.id.parse(id);

  const response = await apiClient.get<unknown>(`/productions/${validId}`, {
    signal
  });

  return productionSchema.parse(response.data);
}

export async function createProduction(
  input: CreateProductionInput
): Promise<Production> {
  const data = createProductionSchema.parse(input);

  const response = await apiClient.post<unknown>('/productions', data);

  return productionSchema.parse(response.data);
}

export async function renameProduction(
  id: string,
  input: UpdateProductionInput
): Promise<Production> {
  const validId = productionSchema.shape.id.parse(id);
  const data = updateProductionSchema.parse(input);

  const response = await apiClient.patch<unknown>(
    `/productions/${validId}`,
    data
  );

  return productionSchema.parse(response.data);
}
