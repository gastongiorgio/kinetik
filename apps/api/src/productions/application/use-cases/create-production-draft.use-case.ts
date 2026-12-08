import {
  createProductionDraftSchema,
  productionDraftSchema,
  type CreateProductionDraftInput
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../../projects/application/use-cases/get-project.use-case.js';

import { ProductionDraft } from '../../domain/production-draft.js';
import type { ProductionDraftRepository } from '../../domain/production-draft.repository.js';
import type { ProductionRepository } from '../../domain/production.repository.js';

import { ProductionDraftAlreadyExistsError } from '../errors/production-draft.errors.js';
import { requireWritableProduction } from '../require-writable-production.js';

export class CreateProductionDraftUseCase {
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
    input: CreateProductionDraftInput
  ): Promise<ProductionDraft> {
    const validId =
      productionDraftSchema.shape.productionId.parse(productionId);

    const data = createProductionDraftSchema.parse(input);

    const production = await requireWritableProduction(
      validId,
      data.composition.contentType,
      this.productionRepository,
      this.getProject
    );

    const draft = ProductionDraft.create(data, production.id, this.clock());

    const inserted = await this.repository.insert(draft);

    if (!inserted) {
      throw new ProductionDraftAlreadyExistsError(production.id);
    }

    return draft;
  }
}
