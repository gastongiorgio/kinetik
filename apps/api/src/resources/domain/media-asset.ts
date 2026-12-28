import {
  importMediaAssetSchema,
  mediaAssetSchema,
  type AssetFile,
  type AssetFileAvailability,
  type ImportMediaAssetInput,
  type MediaAsset as MediaAssetContract,
  type MediaAssetOrigin,
  type MediaAssetScope
} from '@kinetik/contracts';

import { MediaAssetAvailabilityTransitionError } from './media-asset.errors.js';

export type InspectedMediaFile = Omit<
  AssetFile,
  'id' | 'availability' | 'createdAt'
>;

export interface MediaAssetIdentifiers {
  assetId: string;
  fileId: string;
}

export interface AssetFileSnapshot extends Omit<AssetFile, 'createdAt'> {
  storageKey: string;
  createdAt: Date;
}

export interface MediaAssetSnapshot extends Omit<
  MediaAssetContract,
  'file' | 'createdAt' | 'updatedAt'
> {
  file: AssetFileSnapshot;
  createdAt: Date;
  updatedAt: Date;
}

export class MediaAsset {
  private constructor(
    private readonly snapshot: Readonly<MediaAssetSnapshot>
  ) {}

  static create(
    input: ImportMediaAssetInput,
    identifiers: MediaAssetIdentifiers,
    inspectedFile: InspectedMediaFile,
    now: Date
  ): MediaAsset {
    return MediaAsset.createWithOrigin(
      input,
      identifiers,
      inspectedFile,
      now,
      'IMPORTED'
    );
  }

  static createGenerated(
    input: ImportMediaAssetInput,
    identifiers: MediaAssetIdentifiers,
    inspectedFile: InspectedMediaFile,
    now: Date
  ): MediaAsset {
    return MediaAsset.createWithOrigin(
      input,
      identifiers,
      inspectedFile,
      now,
      'GENERATED'
    );
  }

  private static createWithOrigin(
    input: ImportMediaAssetInput,
    identifiers: MediaAssetIdentifiers,
    inspectedFile: InspectedMediaFile,
    now: Date,
    originType: MediaAssetOrigin
  ): MediaAsset {
    const data = importMediaAssetSchema.parse(input);

    return MediaAsset.rehydrate({
      id: identifiers.assetId,
      name: data.name,
      description: data.description ?? null,
      scope: data.scope,
      originType,
      licenseInfo: data.licenseInfo ?? null,
      file: {
        ...inspectedFile,
        id: identifiers.fileId,
        storageKey: MediaAsset.buildStorageKey(data.scope, identifiers.fileId),
        availability: 'AVAILABLE',
        createdAt: now
      },
      createdAt: now,
      updatedAt: now
    });
  }

  static rehydrate(snapshot: MediaAssetSnapshot): MediaAsset {
    const { file, ...asset } = snapshot;
    const { storageKey, ...fileDescriptor } = file;

    const data = mediaAssetSchema.parse({
      ...asset,
      file: {
        ...fileDescriptor,
        createdAt: file.createdAt.toISOString()
      },
      createdAt: asset.createdAt.toISOString(),
      updatedAt: asset.updatedAt.toISOString()
    });

    const createdAt = new Date(data.createdAt);
    const updatedAt = new Date(data.updatedAt);
    const fileCreatedAt = new Date(data.file.createdAt);

    if (updatedAt.getTime() < createdAt.getTime()) {
      throw new Error(
        'Media asset update date cannot precede its creation date'
      );
    }

    if (
      fileCreatedAt.getTime() < createdAt.getTime() ||
      fileCreatedAt.getTime() > updatedAt.getTime()
    ) {
      throw new Error(
        'Asset file creation date is inconsistent with the media asset dates'
      );
    }

    const expectedStorageKey = MediaAsset.buildStorageKey(
      data.scope,
      data.file.id
    );

    if (storageKey !== expectedStorageKey) {
      throw new Error('Invalid media asset storage key');
    }

    return new MediaAsset({
      ...structuredClone(data),
      file: {
        ...structuredClone(data.file),
        storageKey,
        createdAt: fileCreatedAt
      },
      createdAt,
      updatedAt
    });
  }

  get id(): string {
    return this.snapshot.id;
  }

  get fileId(): string {
    return this.snapshot.file.id;
  }

  get availability(): AssetFileAvailability {
    return this.snapshot.file.availability;
  }

  markDeletionPending(now: Date): MediaAsset {
    if (this.availability === 'DELETION_PENDING') {
      return this;
    }

    if (this.availability !== 'AVAILABLE') {
      throw new MediaAssetAvailabilityTransitionError(
        this.id,
        this.availability,
        'DELETION_PENDING'
      );
    }

    return this.changeAvailability('DELETION_PENDING', now);
  }

  markDeleted(now: Date): MediaAsset {
    if (this.availability === 'DELETED') {
      return this;
    }

    if (this.availability !== 'DELETION_PENDING') {
      throw new MediaAssetAvailabilityTransitionError(
        this.id,
        this.availability,
        'DELETED'
      );
    }

    return this.changeAvailability('DELETED', now);
  }

  toSnapshot(): MediaAssetSnapshot {
    return structuredClone(this.snapshot);
  }

  private changeAvailability(
    availability: AssetFileAvailability,
    now: Date
  ): MediaAsset {
    if (!Number.isFinite(now.getTime())) {
      throw new Error('Media asset update date must be valid');
    }

    if (now.getTime() < this.snapshot.updatedAt.getTime()) {
      throw new Error(
        'Media asset update date cannot precede its previous update date'
      );
    }

    return MediaAsset.rehydrate({
      ...this.snapshot,
      file: {
        ...this.snapshot.file,
        availability
      },
      updatedAt: now
    });
  }

  private static buildStorageKey(
    scope: MediaAssetScope,
    fileId: string
  ): string {
    const normalizedFileId = fileId.toLowerCase();

    if (scope.type === 'PRODUCTION') {
      return [
        'productions',
        scope.productionId.toLowerCase(),
        'resources',
        normalizedFileId
      ].join('/');
    }

    return `library/${normalizedFileId}`;
  }
}
