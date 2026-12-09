import type {
  ImportMediaAssetInput,
  MediaAsset,
  MediaAssetDeletionImpact
} from '@kinetik/contracts';

export const projectId = '550e8400-e29b-41d4-a716-446655440001';

export const anotherProjectId = '550e8400-e29b-41d4-a716-446655440002';

export const productionId = '550e8400-e29b-41d4-a716-446655440003';

export const asset: MediaAsset = {
  id: '550e8400-e29b-41d4-a716-446655440004',
  name: 'Imagen de portada',
  description: null,
  scope: {
    type: 'GLOBAL'
  },
  originType: 'IMPORTED',
  licenseInfo: null,
  file: {
    id: '550e8400-e29b-41d4-a716-446655440005',
    originalFileName: 'Imagen de presentación.png',
    sizeBytes: 1024,
    checksum: 'ab'.repeat(32),
    metadata: {
      mediaType: 'IMAGE',
      format: 'PNG',
      width: 1080,
      height: 1920,
      hasAlpha: true
    },
    availability: 'AVAILABLE',
    createdAt: '2026-12-09T10:00:00.000Z'
  },
  createdAt: '2026-12-09T10:00:00.000Z',
  updatedAt: '2026-12-09T10:00:00.000Z'
};

export const projectAsset: MediaAsset = {
  ...asset,
  id: '550e8400-e29b-41d4-a716-446655440006',
  name: 'Imagen del proyecto',
  scope: {
    type: 'PROJECT',
    projectId
  },
  file: {
    ...asset.file,
    id: '550e8400-e29b-41d4-a716-446655440007'
  }
};

export const pendingAsset: MediaAsset = {
  ...asset,
  file: {
    ...asset.file,
    availability: 'DELETION_PENDING'
  },
  updatedAt: '2026-12-09T10:15:00.000Z'
};

export const deletedAsset: MediaAsset = {
  ...pendingAsset,
  file: {
    ...pendingAsset.file,
    availability: 'DELETED'
  },
  updatedAt: '2026-12-09T10:30:00.000Z'
};

export const validInput: ImportMediaAssetInput = {
  name: asset.name,
  scope: asset.scope
};

export const deletionImpact: MediaAssetDeletionImpact = {
  assetId: asset.id,
  fileId: asset.file.id,
  drafts: [
    {
      projectId,
      productionId,
      productionName: 'Reel educativo',
      revision: 1
    }
  ],
  confirmationToken: 'cd'.repeat(32)
};

export function createUploadFile(): File {
  return new File(
    [new Uint8Array([137, 80, 78, 71])],
    asset.file.originalFileName,
    {
      type: 'image/png'
    }
  );
}
