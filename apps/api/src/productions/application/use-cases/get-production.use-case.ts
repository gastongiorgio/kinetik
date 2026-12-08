import { productionSchema } from '@kinetik/contracts';

import type { Production } from '../../domain/production.js';
import type { ProductionRepository } from '../../domain/production.repository.js';

export class GetProductionUseCase {
  constructor(private readonly repository: ProductionRepository) {}

  async execute(id: string): Promise<Production | null> {
    const validId = productionSchema.shape.id.parse(id);

    return this.repository.findById(validId);
  }
}
