import { randomUUID } from 'node:crypto';
import {
  createProductionSchema,
  type CreateProductionInput
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../../projects/application/use-cases/get-project.use-case.js';
import { Production } from '../../domain/production.js';
import type { ProductionRepository } from '../../domain/production.repository.js';
import {
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../errors/production.errors.js';

export class CreateProductionUseCase {
  constructor(
    private readonly repository: ProductionRepository,
    private readonly getProject: Pick<GetProjectUseCase, 'execute'>,
    private readonly generateId: () => string = randomUUID,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(input: CreateProductionInput): Promise<Production> {
    const data = createProductionSchema.parse(input);

    const project = await this.getProject.execute(data.projectId);

    if (!project) {
      throw new ProductionProjectNotFoundError(data.projectId);
    }

    if (project.toSnapshot().status === 'ARCHIVED') {
      throw new ProductionProjectArchivedError(data.projectId);
    }

    const production = Production.create(data, this.generateId(), this.clock());

    await this.repository.insert(production);

    return production;
  }
}
