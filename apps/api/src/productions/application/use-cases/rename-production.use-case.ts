import {
  productionSchema,
  updateProductionSchema,
  type UpdateProductionInput
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../../projects/application/use-cases/get-project.use-case.js';
import type { Production } from '../../domain/production.js';
import type { ProductionRepository } from '../../domain/production.repository.js';
import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../errors/production.errors.js';

export class RenameProductionUseCase {
  constructor(
    private readonly repository: ProductionRepository,
    private readonly getProject: Pick<GetProjectUseCase, 'execute'>,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(id: string, input: UpdateProductionInput): Promise<Production> {
    const validId = productionSchema.shape.id.parse(id);
    const data = updateProductionSchema.parse(input);

    const production = await this.repository.findById(validId);

    if (!production) {
      throw new ProductionNotFoundError(validId);
    }

    const { projectId } = production.toSnapshot();

    const project = await this.getProject.execute(projectId);

    if (!project) {
      throw new ProductionProjectNotFoundError(projectId);
    }

    if (project.toSnapshot().status === 'ARCHIVED') {
      throw new ProductionProjectArchivedError(projectId);
    }

    const renamed = production.rename(data, this.clock());

    if (renamed !== production) {
      await this.repository.update(renamed);
    }

    return renamed;
  }
}
