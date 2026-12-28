import { createHash, randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { isDeepStrictEqual } from 'node:util';

import {
  assetOriginalFileNameSchema,
  importMediaAssetSchema,
  synthesizedAudioSchema,
  mediaAssetQuerySchema,
  mediaAssetSchema,
  type ImportMediaAssetInput,
  type SynthesizedAudio,
  type MediaAssetQuery,
  type MediaAssetScope
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../projects/application/use-cases/get-project.use-case.js';

import type { GetProductionUseCase } from '../../productions/application/use-cases/get-production.use-case.js';

import { MediaAsset } from '../domain/media-asset.js';

import type { MediaAssetRepository } from '../domain/media-asset.repository.js';

import { MediaAssetApplicationError } from './errors/media-asset.errors.js';

import type {
  MediaDraftReferences,
  MediaAssetDeletionImpact
} from './ports/media-draft-references.js';

import type { MediaFileInspector } from './ports/media-file-inspector.js';

import type { MediaFileStorage } from './ports/media-file-storage.js';

export interface MediaAssetsDependencies {
  repository: MediaAssetRepository;
  storage: MediaFileStorage;
  inspector: MediaFileInspector;
  draftReferences: MediaDraftReferences;
  getProject: Pick<GetProjectUseCase, 'execute'>;
  getProduction: Pick<GetProductionUseCase, 'execute'>;
}

export class MediaAssetsService {
  constructor(
    private readonly dependencies: MediaAssetsDependencies,
    private readonly maxImportBytes: number,
    private readonly clock: () => Date = () => new Date()
  ) {
    if (!Number.isSafeInteger(maxImportBytes) || maxImportBytes <= 0) {
      throw new Error(
        'The media import size limit must be a positive safe integer'
      );
    }
  }

  async importAsset(
    input: ImportMediaAssetInput,
    originalFileName: string,
    source: Readable
  ): Promise<MediaAsset> {
    return this.storeAsset(input, originalFileName, source);
  }

  async storeGeneratedAudio(
    input: ImportMediaAssetInput,
    originalFileName: string,
    source: Readable,
    expectedAudio: SynthesizedAudio
  ): Promise<MediaAsset> {
    const expected = synthesizedAudioSchema.parse(expectedAudio);

    return this.storeAsset(input, originalFileName, source, expected);
  }

  private async storeAsset(
    input: ImportMediaAssetInput,
    originalFileName: string,
    source: Readable,
    expectedAudio?: SynthesizedAudio
  ): Promise<MediaAsset> {
    const data = importMediaAssetSchema.parse(input);

    const fileName = assetOriginalFileNameSchema.parse(originalFileName);

    await this.validateScope(data.scope, true);

    const staged = await this.dependencies.storage.stage(
      source,
      this.maxImportBytes
    );

    let asset: MediaAsset;
    let publishedKey: string | undefined;

    try {
      const inspected = await this.dependencies.inspector.inspect(
        staged,
        fileName
      );

      if (
        inspected.sizeBytes !== staged.sizeBytes ||
        inspected.checksum !== staged.checksum ||
        inspected.originalFileName !== fileName
      ) {
        throw new Error(
          'Inspected media does not match the staged file descriptor'
        );
      }

      if (
        expectedAudio &&
        (inspected.sizeBytes !== expectedAudio.sizeBytes ||
          inspected.checksum.toLowerCase() !==
            expectedAudio.checksum.toLowerCase() ||
          !isDeepStrictEqual(inspected.metadata, expectedAudio.metadata))
      ) {
        throw new Error('Generated audio does not match the synthesis result');
      }

      const createAsset = expectedAudio
        ? MediaAsset.createGenerated
        : MediaAsset.create;

      asset = createAsset(
        data,
        {
          assetId: randomUUID(),
          fileId: randomUUID()
        },
        inspected,
        this.clock()
      );

      const storageKey = asset.toSnapshot().file.storageKey;

      await this.dependencies.storage.publish(staged.id, storageKey);

      publishedKey = storageKey;

      await this.dependencies.storage.discard(staged.id);
    } catch (error) {
      const cleanupErrors: unknown[] = [];

      if (publishedKey !== undefined) {
        try {
          await this.dependencies.storage.remove(publishedKey);
        } catch (cleanupError) {
          cleanupErrors.push(cleanupError);
        }
      }

      try {
        await this.dependencies.storage.discard(staged.id);
      } catch (cleanupError) {
        cleanupErrors.push(cleanupError);
      }

      if (cleanupErrors.length > 0) {
        throw new AggregateError(
          [error, ...cleanupErrors],
          'Media import failed and cleanup was incomplete',
          { cause: error }
        );
      }

      throw error;
    }

    try {
      await this.dependencies.repository.insert(asset);
    } catch (error) {
      return this.resolveFailedInsert(asset, error);
    }

    return asset;
  }

  async getAsset(id: string): Promise<MediaAsset> {
    const validId = mediaAssetSchema.shape.id.parse(id);

    const asset = await this.dependencies.repository.findById(validId);

    if (!asset) {
      throw new MediaAssetApplicationError(
        'ASSET_NOT_FOUND',
        'The media asset does not exist'
      );
    }

    return asset;
  }

  async listAvailable(query: MediaAssetQuery): Promise<MediaAsset[]> {
    const data = mediaAssetQuerySchema.parse(query);

    if (data.projectId) {
      const scope: MediaAssetScope = data.productionId
        ? {
            type: 'PRODUCTION',
            projectId: data.projectId,
            productionId: data.productionId
          }
        : {
            type: 'PROJECT',
            projectId: data.projectId
          };

      await this.validateScope(scope, false);
    }

    return this.dependencies.repository.findAvailable(data);
  }

  async getDeletionImpact(id: string): Promise<MediaAssetDeletionImpact> {
    const asset = await this.getAsset(id);

    await this.validateScope(asset.toSnapshot().scope, true);

    return this.buildDeletionImpact(asset);
  }

  async deleteAsset(
    id: string,
    confirmationToken: string
  ): Promise<MediaAsset> {
    const asset = await this.getAsset(id);

    await this.validateScope(asset.toSnapshot().scope, true);

    if (asset.availability === 'DELETED') {
      return asset;
    }

    const impact = await this.buildDeletionImpact(asset);

    if (confirmationToken !== impact.confirmationToken) {
      throw new MediaAssetApplicationError(
        'DELETION_CONFIRMATION_REQUIRED',
        'The current deletion impact must be confirmed'
      );
    }

    let pending = asset;

    if (asset.availability === 'AVAILABLE') {
      pending = asset.markDeletionPending(this.clock());

      const updated = await this.dependencies.repository.updateAvailability(
        pending,
        'AVAILABLE'
      );

      if (!updated) {
        throw new MediaAssetApplicationError(
          'ASSET_STATE_CONFLICT',
          'The media asset availability has changed'
        );
      }
    }

    await this.dependencies.storage.remove(
      pending.toSnapshot().file.storageKey
    );

    const deleted = pending.markDeleted(this.clock());

    const completed = await this.dependencies.repository.updateAvailability(
      deleted,
      'DELETION_PENDING'
    );

    if (completed) {
      return deleted;
    }

    const current = await this.getAsset(id);

    if (current.availability === 'DELETED') {
      return current;
    }

    throw new MediaAssetApplicationError(
      'ASSET_STATE_CONFLICT',
      'The media asset deletion could not be completed'
    );
  }

  private async validateScope(
    scope: MediaAssetScope,
    writable: boolean
  ): Promise<void> {
    if (scope.type === 'GLOBAL') {
      return;
    }

    const project = await this.dependencies.getProject.execute(scope.projectId);

    if (!project) {
      throw new MediaAssetApplicationError(
        'PROJECT_NOT_FOUND',
        'The associated project does not exist'
      );
    }

    if (writable && project.toSnapshot().status === 'ARCHIVED') {
      throw new MediaAssetApplicationError(
        'PROJECT_ARCHIVED',
        'The associated project is archived'
      );
    }

    if (scope.type === 'PRODUCTION') {
      const production = await this.dependencies.getProduction.execute(
        scope.productionId
      );

      if (!production) {
        throw new MediaAssetApplicationError(
          'PRODUCTION_NOT_FOUND',
          'The associated production does not exist'
        );
      }

      if (
        production.toSnapshot().projectId.toLowerCase() !==
        scope.projectId.toLowerCase()
      ) {
        throw new MediaAssetApplicationError(
          'PRODUCTION_PROJECT_MISMATCH',
          'The production does not belong to the selected project'
        );
      }
    }
  }

  private async buildDeletionImpact(
    asset: MediaAsset
  ): Promise<MediaAssetDeletionImpact> {
    const drafts = (
      await this.dependencies.draftReferences.findByFileId(asset.fileId)
    ).sort((first, second) =>
      first.productionId.localeCompare(second.productionId)
    );

    const confirmationToken = createHash('sha256')
      .update(
        JSON.stringify({
          assetId: asset.id,
          fileId: asset.fileId,
          drafts: drafts.map((draft) => ({
            productionId: draft.productionId,
            revision: draft.revision
          }))
        })
      )
      .digest('hex');

    return {
      assetId: asset.id,
      fileId: asset.fileId,
      drafts,
      confirmationToken
    };
  }

  private async resolveFailedInsert(
    asset: MediaAsset,
    originalError: unknown
  ): Promise<MediaAsset> {
    let byAssetId: MediaAsset | null;
    let byFileId: MediaAsset | null;

    try {
      [byAssetId, byFileId] = await Promise.all([
        this.dependencies.repository.findById(asset.id),
        this.dependencies.repository.findByFileId(asset.fileId)
      ]);
    } catch (verificationError) {
      throw new AggregateError(
        [originalError, verificationError],
        'Media persistence could not be verified; the published file was retained',
        { cause: verificationError }
      );
    }

    if (
      byAssetId &&
      byFileId &&
      isDeepStrictEqual(byAssetId.toSnapshot(), asset.toSnapshot()) &&
      isDeepStrictEqual(byFileId.toSnapshot(), asset.toSnapshot())
    ) {
      return byAssetId;
    }

    if (byAssetId || byFileId) {
      // Retain the file when a persisted identity exists.
      throw originalError;
    }

    try {
      await this.dependencies.storage.remove(
        asset.toSnapshot().file.storageKey
      );
    } catch (cleanupError) {
      throw new AggregateError(
        [originalError, cleanupError],
        'Media persistence failed and the published file could not be removed',
        { cause: cleanupError }
      );
    }

    throw originalError;
  }
}
