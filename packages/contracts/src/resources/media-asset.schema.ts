import { z } from 'zod';

import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';

export const mediaTypeSchema = z.enum(['IMAGE', 'VIDEO', 'AUDIO']);

export const mediaAssetOriginSchema = z.enum(['IMPORTED', 'GENERATED']);

const mediaAssetNameSchema = z.string().trim().min(1).max(120);

const mediaAssetDescriptionSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .nullable();

const mediaAssetLicenseInfoSchema = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .nullable();

const positiveIntegerSchema = z.number().int().positive();

const codecSchema = z.string().trim().min(1).max(80);

export const mediaAssetScopeSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('GLOBAL')
  }),

  z.strictObject({
    type: z.literal('PROJECT'),
    projectId: z.uuid()
  }),

  z.strictObject({
    type: z.literal('PRODUCTION'),
    projectId: z.uuid(),
    productionId: z.uuid()
  })
]);

export const imageFileMetadataSchema = z.strictObject({
  mediaType: z.literal('IMAGE'),
  format: z.enum(['PNG', 'JPEG', 'WEBP']),
  width: positiveIntegerSchema,
  height: positiveIntegerSchema,
  hasAlpha: z.boolean()
});

export const videoFileMetadataSchema = z.strictObject({
  mediaType: z.literal('VIDEO'),
  format: z.literal('MP4'),
  width: positiveIntegerSchema,
  height: positiveIntegerSchema,
  durationMs: positiveIntegerSchema,
  videoCodec: codecSchema,
  audioCodec: codecSchema.nullable()
});

export const audioFileMetadataSchema = z.strictObject({
  mediaType: z.literal('AUDIO'),
  format: z.enum(['MP3', 'WAV', 'M4A']),
  durationMs: positiveIntegerSchema,
  audioCodec: codecSchema,
  sampleRate: positiveIntegerSchema,
  channels: positiveIntegerSchema
});

export const mediaFileMetadataSchema = z.discriminatedUnion('mediaType', [
  imageFileMetadataSchema,
  videoFileMetadataSchema,
  audioFileMetadataSchema
]);

export const assetOriginalFileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .refine(
    (value) =>
      value.trim().length > 0 &&
      value !== '.' &&
      value !== '..' &&
      !/[\\/]/.test(value) &&
      !Array.from(value).some((character) => {
        const code = character.charCodeAt(0);

        return code < 32 || code === 127;
      }),
    {
      message:
        'The original file name must not contain a path or control characters.'
    }
  );

export const assetFileAvailabilitySchema = z.enum([
  'AVAILABLE',
  'DELETION_PENDING',
  'DELETED'
]);

export const assetFileSchema = z.strictObject({
  id: z.uuid(),
  originalFileName: assetOriginalFileNameSchema,
  sizeBytes: positiveIntegerSchema,
  checksum: compositionResourceChecksumSchema,
  metadata: mediaFileMetadataSchema,
  availability: assetFileAvailabilitySchema,
  createdAt: z.iso.datetime()
});

export const importMediaAssetSchema = z.strictObject({
  name: mediaAssetNameSchema,
  description: mediaAssetDescriptionSchema.optional(),
  scope: mediaAssetScopeSchema,
  licenseInfo: mediaAssetLicenseInfoSchema.optional()
});

export const mediaAssetSchema = z
  .strictObject({
    id: z.uuid(),
    name: mediaAssetNameSchema,
    description: mediaAssetDescriptionSchema,
    scope: mediaAssetScopeSchema,
    originType: mediaAssetOriginSchema,
    licenseInfo: mediaAssetLicenseInfoSchema,
    file: assetFileSchema,
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime()
  })
  .refine(
    (asset) =>
      asset.originType !== 'GENERATED' ||
      asset.file.metadata.mediaType === 'AUDIO',
    {
      path: ['originType'],
      message: 'Generated media assets must contain audio.'
    }
  );

export const mediaAssetListSchema = z.array(mediaAssetSchema);

export const mediaAssetQuerySchema = z
  .strictObject({
    projectId: z.uuid().optional(),
    productionId: z.uuid().optional(),
    mediaType: mediaTypeSchema.optional(),
    search: z.string().trim().min(1).max(120).optional()
  })
  .superRefine((query, ctx) => {
    if (query.productionId && !query.projectId) {
      ctx.addIssue({
        code: 'custom',
        path: ['productionId'],
        message: 'A production filter requires a project identifier.'
      });
    }
  });

export type MediaType = z.infer<typeof mediaTypeSchema>;

export type MediaAssetOrigin = z.infer<typeof mediaAssetOriginSchema>;

export type MediaAssetScope = z.infer<typeof mediaAssetScopeSchema>;

export type ImageFileMetadata = z.infer<typeof imageFileMetadataSchema>;

export type VideoFileMetadata = z.infer<typeof videoFileMetadataSchema>;

export type AudioFileMetadata = z.infer<typeof audioFileMetadataSchema>;

export type MediaFileMetadata = z.infer<typeof mediaFileMetadataSchema>;

export type AssetFileAvailability = z.infer<typeof assetFileAvailabilitySchema>;

export type AssetFile = z.infer<typeof assetFileSchema>;

export type ImportMediaAssetInput = z.infer<typeof importMediaAssetSchema>;

export type MediaAsset = z.infer<typeof mediaAssetSchema>;

export type MediaAssetList = z.infer<typeof mediaAssetListSchema>;

export type MediaAssetQuery = z.infer<typeof mediaAssetQuerySchema>;
