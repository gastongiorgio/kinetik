import type { ProductionDraft } from './production-draft.js';

export interface ProductionDraftRepository {
  insert(draft: ProductionDraft): Promise<boolean>;

  findByProductionId(productionId: string): Promise<ProductionDraft | null>;

  updateIfRevision(
    draft: ProductionDraft,
    expectedRevision: number
  ): Promise<boolean>;
}
