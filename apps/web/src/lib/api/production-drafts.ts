import {
  createProductionDraftSchema,
  productionDraftSchema,
  updateProductionDraftSchema,
  type CreateProductionDraftInput,
  type ProductionDraft,
  type UpdateProductionDraftInput
} from '@kinetik/contracts';

import { apiClient } from './client';

function parseDraftResponse(
  data: unknown,
  productionId: string
): ProductionDraft {
  const draft = productionDraftSchema.parse(data);

  if (draft.productionId.toLowerCase() !== productionId.toLowerCase()) {
    throw new Error('The returned draft belongs to a different production');
  }

  return draft;
}

export async function getProductionDraft(
  productionId: string,
  signal?: AbortSignal
): Promise<ProductionDraft> {
  const validId = productionDraftSchema.shape.productionId.parse(productionId);

  const response = await apiClient.get<unknown>(
    `/productions/${validId}/draft`,
    { signal }
  );

  return parseDraftResponse(response.data, validId);
}

export async function createProductionDraft(
  productionId: string,
  input: CreateProductionDraftInput
): Promise<ProductionDraft> {
  const validId = productionDraftSchema.shape.productionId.parse(productionId);

  const data = createProductionDraftSchema.parse(input);

  const response = await apiClient.post<unknown>(
    `/productions/${validId}/draft`,
    data
  );

  return parseDraftResponse(response.data, validId);
}

export async function updateProductionDraft(
  productionId: string,
  input: UpdateProductionDraftInput
): Promise<ProductionDraft> {
  const validId = productionDraftSchema.shape.productionId.parse(productionId);

  const data = updateProductionDraftSchema.parse(input);

  const response = await apiClient.put<unknown>(
    `/productions/${validId}/draft`,
    data
  );

  return parseDraftResponse(response.data, validId);
}
