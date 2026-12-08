import type { ContentType } from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../projects/application/use-cases/get-project.use-case.js';

import type { Production } from '../domain/production.js';
import type { ProductionRepository } from '../domain/production.repository.js';

import { ProductionDraftContentTypeMismatchError } from '../domain/production-draft.errors.js';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from './errors/production.errors.js';

export async function requireWritableProduction(
  productionId: string,
  contentType: ContentType,
  repository: Pick<ProductionRepository, 'findById'>,
  getProject: Pick<GetProjectUseCase, 'execute'>
): Promise<Production> {
  const production = await repository.findById(productionId);

  if (!production) {
    throw new ProductionNotFoundError(productionId);
  }

  const snapshot = production.toSnapshot();

  const project = await getProject.execute(snapshot.projectId);

  if (!project) {
    throw new ProductionProjectNotFoundError(snapshot.projectId);
  }

  if (project.toSnapshot().status === 'ARCHIVED') {
    throw new ProductionProjectArchivedError(snapshot.projectId);
  }

  if (snapshot.contentType !== contentType) {
    throw new ProductionDraftContentTypeMismatchError(production.id);
  }

  return production;
}
