import type { Repository } from 'typeorm';

import {
  Production,
  type ProductionSnapshot
} from '../../domain/production.js';
import type { ProductionRepository } from '../../domain/production.repository.js';

export class TypeOrmProductionRepository implements ProductionRepository {
  constructor(private readonly repository: Repository<ProductionSnapshot>) {}

  async insert(production: Production): Promise<void> {
    await this.repository.insert(production.toSnapshot());
  }

  async update(production: Production): Promise<void> {
    const snapshot = production.toSnapshot();

    const result = await this.repository.update(
      { id: snapshot.id },
      {
        name: snapshot.name,
        updatedAt: snapshot.updatedAt
      }
    );

    if (result.affected !== 1) {
      throw new Error('Production update did not affect exactly one row');
    }
  }

  async findById(id: string): Promise<Production | null> {
    const entity = await this.repository.findOneBy({ id });

    return entity ? Production.rehydrate(entity) : null;
  }

  async findAll(): Promise<Production[]> {
    const entities = await this.repository.find({
      order: {
        createdAt: 'DESC',
        id: 'ASC'
      }
    });

    return entities.map((entity) => Production.rehydrate(entity));
  }

  async findByProjectId(projectId: string): Promise<Production[]> {
    const entities = await this.repository.find({
      where: {
        projectId
      },
      order: {
        createdAt: 'DESC',
        id: 'ASC'
      }
    });

    return entities.map((entity) => Production.rehydrate(entity));
  }
}
