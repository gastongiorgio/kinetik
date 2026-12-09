import type { Repository } from 'typeorm';

import {
  ProductionDraft,
  type ProductionDraftSnapshot
} from '../../domain/production-draft.js';

import type { ProductionDraftRepository } from '../../domain/production-draft.repository.js';

export class TypeOrmProductionDraftRepository implements ProductionDraftRepository {
  constructor(
    private readonly repository: Repository<ProductionDraftSnapshot>
  ) {}

  async insert(draft: ProductionDraft): Promise<boolean> {
    const snapshot = draft.toSnapshot();

    if (snapshot.revision !== 1) {
      throw new Error('A new production draft must start at revision one');
    }

    const rows: unknown = await this.repository.query(
      `INSERT INTO production_drafts (
        production_id,
        composition,
        revision,
        created_at,
        updated_at
      )
      VALUES ($1, $2::jsonb, $3, $4, $5)
      ON CONFLICT (production_id) DO NOTHING
      RETURNING production_id`,
      [
        snapshot.productionId,
        JSON.stringify(snapshot.composition),
        snapshot.revision,
        snapshot.createdAt,
        snapshot.updatedAt
      ]
    );

    if (!Array.isArray(rows) || rows.length > 1) {
      throw new Error('Unexpected production draft insert result');
    }

    return rows.length === 1;
  }

  async findByProductionId(
    productionId: string
  ): Promise<ProductionDraft | null> {
    const entity = await this.repository.findOneBy({
      productionId
    });

    return entity ? ProductionDraft.rehydrate(entity) : null;
  }

  async updateIfRevision(
    draft: ProductionDraft,
    expectedRevision: number
  ): Promise<boolean> {
    const snapshot = draft.toSnapshot();

    if (snapshot.revision !== expectedRevision + 1) {
      throw new Error(
        'The updated draft revision must follow the expected revision'
      );
    }

    const result = await this.repository.update(
      {
        productionId: snapshot.productionId,
        revision: expectedRevision
      },
      {
        composition: snapshot.composition,
        revision: snapshot.revision,
        updatedAt: snapshot.updatedAt
      }
    );

    if (result.affected === 0) {
      return false;
    }

    if (result.affected !== 1) {
      throw new Error('Production draft update did not affect exactly one row');
    }

    return true;
  }
}
