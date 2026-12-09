import { z } from 'zod';

import { productionDraftRevisionSchema } from '../productions/production-draft.schema.js';

import {
  assetOriginalFileNameSchema,
  importMediaAssetSchema
} from './media-asset.schema.js';

export const mediaImportCapabilitiesSchema = z.strictObject({
  maxImportBytes: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)
});

export const mediaAssetUploadMetadataSchema = z.strictObject({
  ...importMediaAssetSchema.shape,
  originalFileName: assetOriginalFileNameSchema
});

export const mediaDraftReferenceSchema = z.strictObject({
  productionId: z.uuid(),
  projectId: z.uuid(),
  productionName: z.string().min(1).max(120),
  revision: productionDraftRevisionSchema
});

export const mediaAssetDeletionConfirmationSchema = z.strictObject({
  confirmationToken: z.string().regex(/^[0-9a-f]{64}$/)
});

export const mediaAssetDeletionImpactSchema = z.strictObject({
  assetId: z.uuid(),
  fileId: z.uuid(),
  drafts: z.array(mediaDraftReferenceSchema),
  ...mediaAssetDeletionConfirmationSchema.shape
});

export type MediaImportCapabilities = z.infer<
  typeof mediaImportCapabilitiesSchema
>;

export type MediaAssetUploadMetadata = z.infer<
  typeof mediaAssetUploadMetadataSchema
>;

export type MediaDraftReference = z.infer<typeof mediaDraftReferenceSchema>;

export type MediaAssetDeletionConfirmation = z.infer<
  typeof mediaAssetDeletionConfirmationSchema
>;

export type MediaAssetDeletionImpact = z.infer<
  typeof mediaAssetDeletionImpactSchema
>;
