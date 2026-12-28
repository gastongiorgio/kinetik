import {
  mediaAssetQuerySchema,
  type AssetFileAvailability,
  type MediaAssetQuery,
  type MediaAssetScope
} from '@kinetik/contracts';

import type { DataSource } from 'typeorm';

import { MediaAsset } from '../../domain/media-asset.js';

import type { MediaAssetRepository } from '../../domain/media-asset.repository.js';

import { AssetFileEntity, type AssetFileRecord } from './asset-file.entity.js';

import {
  MediaAssetEntity,
  type MediaAssetRecord
} from './media-asset.entity.js';

type MediaAssetRow = MediaAssetRecord &
  Omit<AssetFileRecord, 'id' | 'assetId' | 'createdAt'> & {
    fileId: string;
    fileCreatedAt: Date;
  };

export class TypeOrmMediaAssetRepository implements MediaAssetRepository {
  constructor(private readonly dataSource: DataSource) {}

  async insert(asset: MediaAsset): Promise<void> {
    const snapshot = asset.toSnapshot();

    if (snapshot.file.availability !== 'AVAILABLE') {
      throw new Error('A new media asset must be available');
    }

    const scope = snapshot.scope;

    await this.dataSource.transaction(async (manager) => {
      await manager.getRepository(MediaAssetEntity).insert({
        id: snapshot.id,
        scopeType: scope.type,
        projectId: scope.type === 'GLOBAL' ? null : scope.projectId,
        productionId: scope.type === 'PRODUCTION' ? scope.productionId : null,
        name: snapshot.name,
        description: snapshot.description,
        originType: snapshot.originType,
        licenseInfo: snapshot.licenseInfo,
        createdAt: snapshot.createdAt,
        updatedAt: snapshot.updatedAt
      });

      await manager.getRepository(AssetFileEntity).insert({
        id: snapshot.file.id,
        assetId: snapshot.id,
        storageKey: snapshot.file.storageKey,
        originalFileName: snapshot.file.originalFileName,
        sizeBytes: String(snapshot.file.sizeBytes),
        checksum: snapshot.file.checksum,
        metadata: snapshot.file.metadata,
        availability: snapshot.file.availability,
        createdAt: snapshot.file.createdAt
      });
    });
  }

  async findById(id: string): Promise<MediaAsset | null> {
    const row = await this.createReadQuery()
      .where('asset.id = :id', { id })
      .getRawOne<MediaAssetRow>();

    return row ? this.toDomain(row) : null;
  }

  async findByFileId(fileId: string): Promise<MediaAsset | null> {
    const row = await this.createReadQuery()
      .where('file.id = :fileId', { fileId })
      .getRawOne<MediaAssetRow>();

    return row ? this.toDomain(row) : null;
  }

  async findAvailable(query: MediaAssetQuery): Promise<MediaAsset[]> {
    const filter = mediaAssetQuerySchema.parse(query);

    const builder = this.createReadQuery().where(
      'file.availability = :availability',
      {
        availability: 'AVAILABLE'
      }
    );

    const scopes = ['asset.scopeType = :globalScope'];

    builder.setParameter('globalScope', 'GLOBAL');

    if (filter.projectId) {
      scopes.push(`
        (
          asset.scopeType = :projectScope
          AND asset.projectId = :projectId
        )
      `);

      builder.setParameters({
        projectScope: 'PROJECT',
        projectId: filter.projectId
      });
    }

    if (filter.projectId && filter.productionId) {
      scopes.push(`
        (
          asset.scopeType = :productionScope
          AND asset.projectId = :projectId
          AND asset.productionId = :productionId
        )
      `);

      builder.setParameters({
        productionScope: 'PRODUCTION',
        productionId: filter.productionId
      });
    }

    builder.andWhere(`(${scopes.join(' OR ')})`);

    if (filter.mediaType) {
      builder.andWhere("file.metadata ->> 'mediaType' = :mediaType", {
        mediaType: filter.mediaType
      });
    }

    if (filter.search) {
      builder.andWhere(
        `(
          strpos(lower(asset.name), lower(:search)) > 0
          OR strpos(
            lower(file.originalFileName),
            lower(:search)
          ) > 0
        )`,
        {
          search: filter.search
        }
      );
    }

    const rows = await builder
      .orderBy('asset.createdAt', 'DESC')
      .addOrderBy('asset.id', 'ASC')
      .getRawMany<MediaAssetRow>();

    return rows.map((row) => this.toDomain(row));
  }

  async findPendingDeletions(): Promise<MediaAsset[]> {
    const rows = await this.createReadQuery()
      .where('file.availability = :availability', {
        availability: 'DELETION_PENDING'
      })
      .orderBy('asset.updatedAt', 'ASC')
      .addOrderBy('asset.id', 'ASC')
      .getRawMany<MediaAssetRow>();

    return rows.map((row) => this.toDomain(row));
  }

  async updateAvailability(
    asset: MediaAsset,
    expectedAvailability: AssetFileAvailability
  ): Promise<boolean> {
    const snapshot = asset.toSnapshot();

    const requestedAvailability = snapshot.file.availability;

    const isValidTransition =
      (expectedAvailability === 'AVAILABLE' &&
        requestedAvailability === 'DELETION_PENDING') ||
      (expectedAvailability === 'DELETION_PENDING' &&
        requestedAvailability === 'DELETED');

    if (!isValidTransition) {
      throw new Error('Invalid persisted media asset availability transition');
    }

    return this.dataSource.transaction(async (manager) => {
      if (expectedAvailability === 'AVAILABLE') {
        // Use the same row lock as render admission, then read committed reservations.
        await manager.query(
          'SELECT id FROM asset_files WHERE id = $1 FOR UPDATE',
          [snapshot.file.id]
        );
        const reservations: unknown[] = await manager.query(
          'SELECT 1 FROM render_file_reservations WHERE file_id = $1 LIMIT 1',
          [snapshot.file.id]
        );
        if (reservations.length) return false;
      }
      const fileResult = await manager.getRepository(AssetFileEntity).update(
        {
          id: snapshot.file.id,
          assetId: snapshot.id,
          availability: expectedAvailability
        },
        {
          availability: requestedAvailability
        }
      );

      if (fileResult.affected === 0) {
        return false;
      }

      if (fileResult.affected !== 1) {
        throw new Error('Asset file update did not affect exactly one row');
      }

      const assetResult = await manager
        .getRepository(MediaAssetEntity)
        .createQueryBuilder()
        .update()
        .set({
          updatedAt: snapshot.updatedAt
        })
        .where('id = :id', {
          id: snapshot.id
        })
        .andWhere('updated_at <= :updatedAt', {
          updatedAt: snapshot.updatedAt
        })
        .execute();

      if (assetResult.affected !== 1) {
        throw new Error('Media asset update did not affect exactly one row');
      }

      return true;
    });
  }

  private createReadQuery() {
    return this.dataSource
      .getRepository(MediaAssetEntity)
      .createQueryBuilder('asset')
      .innerJoin('AssetFile', 'file', 'file.assetId = asset.id')
      .select('asset.id', 'id')
      .addSelect('asset.scopeType', 'scopeType')
      .addSelect('asset.projectId', 'projectId')
      .addSelect('asset.productionId', 'productionId')
      .addSelect('asset.name', 'name')
      .addSelect('asset.description', 'description')
      .addSelect('asset.originType', 'originType')
      .addSelect('asset.licenseInfo', 'licenseInfo')
      .addSelect('asset.createdAt', 'createdAt')
      .addSelect('asset.updatedAt', 'updatedAt')
      .addSelect('file.id', 'fileId')
      .addSelect('file.storageKey', 'storageKey')
      .addSelect('file.originalFileName', 'originalFileName')
      .addSelect('file.sizeBytes', 'sizeBytes')
      .addSelect('file.checksum', 'checksum')
      .addSelect('file.metadata', 'metadata')
      .addSelect('file.availability', 'availability')
      .addSelect('file.createdAt', 'fileCreatedAt');
  }

  private toDomain(row: MediaAssetRow): MediaAsset {
    return MediaAsset.rehydrate({
      id: row.id,
      name: row.name,
      description: row.description,
      scope: this.restoreScope(row),
      originType: row.originType,
      licenseInfo: row.licenseInfo,
      file: {
        id: row.fileId,
        storageKey: row.storageKey,
        originalFileName: row.originalFileName,
        sizeBytes: Number(row.sizeBytes),
        checksum: row.checksum,
        metadata: row.metadata,
        availability: row.availability,
        createdAt: row.fileCreatedAt
      },
      createdAt: row.createdAt,
      updatedAt: row.updatedAt
    });
  }

  private restoreScope(row: MediaAssetRecord): MediaAssetScope {
    if (
      row.scopeType === 'GLOBAL' &&
      row.projectId === null &&
      row.productionId === null
    ) {
      return {
        type: 'GLOBAL'
      };
    }

    if (
      row.scopeType === 'PROJECT' &&
      row.projectId !== null &&
      row.productionId === null
    ) {
      return {
        type: 'PROJECT',
        projectId: row.projectId
      };
    }

    if (
      row.scopeType === 'PRODUCTION' &&
      row.projectId !== null &&
      row.productionId !== null
    ) {
      return {
        type: 'PRODUCTION',
        projectId: row.projectId,
        productionId: row.productionId
      };
    }

    throw new Error('Invalid persisted media asset scope');
  }
}
