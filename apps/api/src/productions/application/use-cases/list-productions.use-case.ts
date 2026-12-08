import {
  productionQuerySchema,
  type ProductionQuery
} from '@kinetik/contracts';

import type { Production } from '../../domain/production.js';
import type { ProductionRepository } from '../../domain/production.repository.js';

export class ListProductionsUseCase {
  constructor(private readonly repository: ProductionRepository) {}

  async execute(query: ProductionQuery = {}): Promise<Production[]> {
    const data = productionQuerySchema.parse(query);

    if (data.projectId !== undefined) {
      return this.repository.findByProjectId(data.projectId);
    }

    return this.repository.findAll();
  }
}
