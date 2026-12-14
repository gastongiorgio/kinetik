import {
  mediaImportCapabilitiesSchema,
  type MediaImportCapabilities,
  mediaAssetSchema,
  mediaAssetListSchema,
  mediaAssetQuerySchema,
  mediaAssetUploadMetadataSchema,
  mediaAssetDeletionConfirmationSchema,
  mediaAssetDeletionImpactSchema,
  productionSchema,
  addProductionResourcesSchema,
  productionResourceSelectionSchema,
  type AddProductionResourcesInput,
  type ProductionResourceSelection,
  type ImportMediaAssetInput,
  type MediaAsset,
  type MediaAssetList,
  type MediaAssetQuery,
  type MediaAssetDeletionConfirmation,
  type MediaAssetDeletionImpact
} from '@kinetik/contracts';

import type { AxiosProgressEvent } from 'axios';

import { apiClient } from './client';

const MEDIA_IMPORT_TIMEOUT_MS = 120_000;

export interface ImportMediaAssetOptions {
  signal?: AbortSignal;
  onUploadProgress?: (event: AxiosProgressEvent) => void;
}

export async function getMediaImportCapabilities(
  signal?: AbortSignal
): Promise<MediaImportCapabilities> {
  const response = await apiClient.get<unknown>('/assets/capabilities', {
    signal
  });

  return mediaImportCapabilitiesSchema.parse(response.data);
}

export async function getMediaAssets(
  query: MediaAssetQuery = {},
  signal?: AbortSignal
): Promise<MediaAssetList> {
  const params = mediaAssetQuerySchema.parse(query);

  const response = await apiClient.get<unknown>('/assets', {
    params,
    signal
  });

  return mediaAssetListSchema.parse(response.data);
}

export async function getMediaAsset(
  id: string,
  signal?: AbortSignal
): Promise<MediaAsset> {
  const validId = mediaAssetSchema.shape.id.parse(id);

  const response = await apiClient.get<unknown>(`/assets/${validId}`, {
    signal
  });

  return mediaAssetSchema.parse(response.data);
}

export async function importMediaAsset(
  input: ImportMediaAssetInput,
  file: File,
  options: ImportMediaAssetOptions = {}
): Promise<MediaAsset> {
  const metadata = mediaAssetUploadMetadataSchema.parse({
    ...input,
    originalFileName: file.name
  });

  if (file.size === 0) {
    throw new Error('El archivo multimedia está vacío.');
  }

  const formData = new FormData();

  formData.append('metadata', JSON.stringify(metadata));

  formData.append('file', file);

  const response = await apiClient.post<unknown>('/assets', formData, {
    timeout: MEDIA_IMPORT_TIMEOUT_MS,
    signal: options.signal,
    onUploadProgress: options.onUploadProgress
  });

  return mediaAssetSchema.parse(response.data);
}

export function getMediaAssetContentUrl(id: string): string {
  const validId = mediaAssetSchema.shape.id.parse(id);

  return apiClient.getUri({
    url: `/assets/${validId}/content`
  });
}

export async function getMediaAssetDeletionImpact(
  id: string,
  signal?: AbortSignal
): Promise<MediaAssetDeletionImpact> {
  const validId = mediaAssetSchema.shape.id.parse(id);

  const response = await apiClient.get<unknown>(
    `/assets/${validId}/deletion-impact`,
    {
      signal
    }
  );

  return mediaAssetDeletionImpactSchema.parse(response.data);
}

export async function deleteMediaAsset(
  id: string,
  confirmation: MediaAssetDeletionConfirmation
): Promise<MediaAsset> {
  const validId = mediaAssetSchema.shape.id.parse(id);

  const params = mediaAssetDeletionConfirmationSchema.parse(confirmation);

  const response = await apiClient.delete<unknown>(`/assets/${validId}`, {
    params
  });

  return mediaAssetSchema.parse(response.data);
}

export async function getProductionResources(
  productionId: string,
  signal?: AbortSignal
): Promise<ProductionResourceSelection> {
  const validId = productionSchema.shape.id.parse(productionId);

  const response = await apiClient.get<unknown>(
    `/productions/${validId}/resources`,
    { signal }
  );

  return productionResourceSelectionSchema.parse(response.data);
}

export async function addProductionResources(
  productionId: string,
  input: AddProductionResourcesInput
): Promise<ProductionResourceSelection> {
  const validId = productionSchema.shape.id.parse(productionId);
  const data = addProductionResourcesSchema.parse(input);

  const response = await apiClient.post<unknown>(
    `/productions/${validId}/resources`,
    data
  );

  return productionResourceSelectionSchema.parse(response.data);
}

export async function removeProductionResource(
  productionId: string,
  assetId: string
): Promise<ProductionResourceSelection> {
  const validId = productionSchema.shape.id.parse(productionId);
  const validAssetId = mediaAssetSchema.shape.id.parse(assetId);

  const response = await apiClient.delete<unknown>(
    `/productions/${validId}/resources/${validAssetId}`
  );

  return productionResourceSelectionSchema.parse(response.data);
}
