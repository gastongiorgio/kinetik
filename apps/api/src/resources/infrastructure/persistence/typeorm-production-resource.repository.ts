import type { DataSource } from 'typeorm';

import type { ProductionResourceRepository } from '../../domain/production-resource.repository.js';

import { ProductionResourceEntity } from './production-resource.entity.js';

export class TypeOrmProductionResourceRepository implements ProductionResourceRepository {
  constructor(private readonly dataSource: DataSource) {}

  async findAssetIds(productionId: string): Promise<string[]> {
    const records = await this.dataSource
      .getRepository(ProductionResourceEntity)
      .find({
        select: {
          assetId: true
        },
        where: {
          productionId
        },
        order: {
          addedAt: 'ASC',
          assetId: 'ASC'
        }
      });

    return records.map((record) => record.assetId);
  }

  async addMany(
    productionId: string,
    assetIds: readonly string[],
    addedAt: Date
  ): Promise<void> {
    const uniqueIds = [...new Set(assetIds.map((id) => id.toLowerCase()))];

    if (uniqueIds.length === 0) {
      return;
    }

    await this.dataSource
      .getRepository(ProductionResourceEntity)
      .createQueryBuilder()
      .insert()
      .values(
        uniqueIds.map((assetId) => ({
          productionId,
          assetId,
          addedAt
        }))
      )
      .orIgnore()
      .execute();
  }

  async remove(productionId: string, assetId: string): Promise<void> {
    await this.dataSource.getRepository(ProductionResourceEntity).delete({
      productionId,
      assetId
    });
  }
}
