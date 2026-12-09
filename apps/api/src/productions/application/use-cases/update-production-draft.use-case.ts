import {
  productionDraftSchema,
  updateProductionDraftSchema,
  type UpdateProductionDraftInput
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../../projects/application/use-cases/get-project.use-case.js';

import type { ProductionDraft } from '../../domain/production-draft.js';
import type { ProductionDraftRepository } from '../../domain/production-draft.repository.js';
import type { ProductionRepository } from '../../domain/production.repository.js';

import { ProductionDraftRevisionConflictError } from '../../domain/production-draft.errors.js';

import { ProductionDraftNotFoundError } from '../errors/production-draft.errors.js';
import { requireWritableProduction } from '../require-writable-production.js';

export class UpdateProductionDraftUseCase {
  constructor(
    private readonly repository: ProductionDraftRepository,
    private readonly productionRepository: Pick<
      ProductionRepository,
      'findById'
    >,
    private readonly getProject: Pick<GetProjectUseCase, 'execute'>,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(
    productionId: string,
    input: UpdateProductionDraftInput
  ): Promise<ProductionDraft> {
    const validId =
      productionDraftSchema.shape.productionId.parse(productionId);

    const data = updateProductionDraftSchema.parse(input);

    const production = await requireWritableProduction(
      validId,
      data.composition.contentType,
      this.productionRepository,
      this.getProject
    );

    const draft = await this.repository.findByProductionId(production.id);

    if (!draft) {
      throw new ProductionDraftNotFoundError(production.id);
    }

    const updated = draft.update(data, this.clock());

    const saved = await this.repository.updateIfRevision(
      updated,
      data.expectedRevision
    );

    if (!saved) {
      throw new ProductionDraftRevisionConflictError(
        production.id,
        data.expectedRevision
      );
    }

    return updated;
  }
}
