import { productionDraftSchema } from '@kinetik/contracts';

import type { ProductionDraft } from '../../domain/production-draft.js';
import type { ProductionDraftRepository } from '../../domain/production-draft.repository.js';

export class GetProductionDraftUseCase {
  constructor(private readonly repository: ProductionDraftRepository) {}

  async execute(productionId: string): Promise<ProductionDraft | null> {
    const validId =
      productionDraftSchema.shape.productionId.parse(productionId);

    return this.repository.findByProductionId(validId);
  }
}
