import type { CreateProductionInput } from '@kinetik/contracts';
import { describe, expect, it, vi } from 'vitest';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../../../../src/productions/application/errors/production.errors.js';
import { CreateProductionUseCase } from '../../../../src/productions/application/use-cases/create-production.use-case.js';
import { GetProductionUseCase } from '../../../../src/productions/application/use-cases/get-production.use-case.js';
import { ListProductionsUseCase } from '../../../../src/productions/application/use-cases/list-productions.use-case.js';
import { RenameProductionUseCase } from '../../../../src/productions/application/use-cases/rename-production.use-case.js';
import { Production } from '../../../../src/productions/domain/production.js';
import type { ProductionRepository } from '../../../../src/productions/domain/production.repository.js';
import type { GetProjectUseCase } from '../../../../src/projects/application/use-cases/get-project.use-case.js';
import { Project } from '../../../../src/projects/domain/project.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const productionId = '550e8400-e29b-41d4-a716-446655440001';

const anotherProductionId = '550e8400-e29b-41d4-a716-446655440002';

const initialDate = '2026-12-08T10:00:00.000Z';
const updateDate = '2026-12-08T10:15:00.000Z';

const validInput: CreateProductionInput = {
  projectId,
  name: 'Producción de prueba',
  contentType: 'REEL'
};

function createRepositoryMock() {
  return {
    insert: vi
      .fn<ProductionRepository['insert']>()
      .mockResolvedValue(undefined),

    update: vi
      .fn<ProductionRepository['update']>()
      .mockResolvedValue(undefined),

    findById: vi.fn<ProductionRepository['findById']>().mockResolvedValue(null),

    findAll: vi.fn<ProductionRepository['findAll']>().mockResolvedValue([]),

    findByProjectId: vi
      .fn<ProductionRepository['findByProjectId']>()
      .mockResolvedValue([])
  };
}

function createTestProject(): Project {
  return Project.create(
    { name: 'Proyecto de prueba' },
    projectId,
    new Date(initialDate)
  );
}

function createArchivedProject(): Project {
  return Project.rehydrate({
    ...createTestProject().toSnapshot(),
    status: 'ARCHIVED'
  });
}

function createProjectLookupMock() {
  return {
    execute: vi
      .fn<GetProjectUseCase['execute']>()
      .mockResolvedValue(createTestProject())
  };
}

function createTestProduction(): Production {
  return Production.create(validInput, productionId, new Date(initialDate));
}

describe('CreateProductionUseCase', () => {
  function setup() {
    const repository = createRepositoryMock();
    const getProject = createProjectLookupMock();

    const generateId = vi.fn(() => productionId);
    const clock = vi.fn(() => new Date(initialDate));

    const useCase = new CreateProductionUseCase(
      repository,
      getProject,
      generateId,
      clock
    );

    return {
      repository,
      getProject,
      generateId,
      clock,
      useCase
    };
  }

  it.each(['REEL', 'STORY', 'CAROUSEL'] as const)(
    'creates and persists a %s production',
    async (contentType) => {
      const { repository, getProject, useCase } = setup();

      const result = await useCase.execute({
        ...validInput,
        contentType,
        name: ' Producción de prueba '
      });

      expect(result.toSnapshot()).toEqual({
        id: productionId,
        projectId,
        name: validInput.name,
        contentType,
        createdAt: new Date(initialDate),
        updatedAt: new Date(initialDate)
      });

      expect(getProject.execute).toHaveBeenCalledExactlyOnceWith(projectId);

      expect(repository.insert).toHaveBeenCalledExactlyOnceWith(result);
    }
  );

  it('rejects invalid data before querying Projects', async () => {
    const { repository, getProject, useCase } = setup();

    await expect(
      useCase.execute({
        ...validInput,
        name: '   '
      })
    ).rejects.toThrow();

    expect(getProject.execute).not.toHaveBeenCalled();
    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('rejects nonexistent projects without persisting a production', async () => {
    const { repository, getProject, generateId, clock, useCase } = setup();

    getProject.execute.mockResolvedValueOnce(null);

    await expect(useCase.execute(validInput)).rejects.toBeInstanceOf(
      ProductionProjectNotFoundError
    );

    expect(getProject.execute).toHaveBeenCalledWith(projectId);
    expect(repository.insert).not.toHaveBeenCalled();
    expect(generateId).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it('rejects archived projects without persisting a production', async () => {
    const { repository, getProject, generateId, clock, useCase } = setup();

    getProject.execute.mockResolvedValueOnce(createArchivedProject());

    await expect(useCase.execute(validInput)).rejects.toBeInstanceOf(
      ProductionProjectArchivedError
    );

    expect(repository.insert).not.toHaveBeenCalled();
    expect(generateId).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it('propagates project lookup failures', async () => {
    const { repository, getProject, useCase } = setup();

    const error = new Error('Database unavailable');

    getProject.execute.mockRejectedValueOnce(error);

    await expect(useCase.execute(validInput)).rejects.toBe(error);

    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const { repository, useCase } = setup();

    const error = new Error('Database unavailable');

    repository.insert.mockRejectedValueOnce(error);

    await expect(useCase.execute(validInput)).rejects.toBe(error);
  });

  it('generates identifiers and timestamps by default', async () => {
    const repository = createRepositoryMock();
    const getProject = createProjectLookupMock();

    const useCase = new CreateProductionUseCase(repository, getProject);

    const before = Date.now();

    const first = await useCase.execute(validInput);
    const second = await useCase.execute(validInput);

    const after = Date.now();

    const snapshot = first.toSnapshot();

    expect(first.id).not.toBe(second.id);

    expect(snapshot.createdAt.getTime()).toBeGreaterThanOrEqual(before);

    expect(snapshot.createdAt.getTime()).toBeLessThanOrEqual(after);

    expect(snapshot.updatedAt).toEqual(snapshot.createdAt);

    expect(repository.insert).toHaveBeenCalledTimes(2);
  });
});

describe('GetProductionUseCase', () => {
  it('returns an existing production', async () => {
    const repository = createRepositoryMock();

    const production = createTestProduction();

    repository.findById.mockResolvedValueOnce(production);

    const useCase = new GetProductionUseCase(repository);

    expect(await useCase.execute(productionId)).toBe(production);

    expect(repository.findById).toHaveBeenCalledExactlyOnceWith(productionId);
  });

  it('returns null when the production does not exist', async () => {
    const repository = createRepositoryMock();
    const useCase = new GetProductionUseCase(repository);

    expect(await useCase.execute(productionId)).toBeNull();

    expect(repository.findById).toHaveBeenCalledWith(productionId);
  });

  it('rejects invalid identifiers before querying the repository', async () => {
    const repository = createRepositoryMock();
    const useCase = new GetProductionUseCase(repository);

    await expect(useCase.execute('invalid-id')).rejects.toThrow();

    expect(repository.findById).not.toHaveBeenCalled();
  });

  it('propagates repository failures', async () => {
    const repository = createRepositoryMock();
    const useCase = new GetProductionUseCase(repository);

    const error = new Error('Database unavailable');

    repository.findById.mockRejectedValueOnce(error);

    await expect(useCase.execute(productionId)).rejects.toBe(error);
  });
});

describe('ListProductionsUseCase', () => {
  it('returns all productions preserving repository order', async () => {
    const repository = createRepositoryMock();

    const older = createTestProduction();

    const newer = Production.create(
      {
        ...validInput,
        contentType: 'STORY'
      },
      anotherProductionId,
      new Date(updateDate)
    );

    repository.findAll.mockResolvedValueOnce([newer, older]);

    const useCase = new ListProductionsUseCase(repository);

    expect(await useCase.execute()).toEqual([newer, older]);

    expect(repository.findAll).toHaveBeenCalledTimes(1);
    expect(repository.findByProjectId).not.toHaveBeenCalled();
  });

  it('accepts an explicitly empty query', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    expect(await useCase.execute({})).toEqual([]);

    expect(repository.findAll).toHaveBeenCalledTimes(1);
  });

  it('returns productions filtered by project', async () => {
    const repository = createRepositoryMock();

    const production = createTestProduction();

    repository.findByProjectId.mockResolvedValueOnce([production]);

    const useCase = new ListProductionsUseCase(repository);

    expect(await useCase.execute({ projectId })).toEqual([production]);

    expect(repository.findByProjectId).toHaveBeenCalledExactlyOnceWith(
      projectId
    );

    expect(repository.findAll).not.toHaveBeenCalled();
  });

  it('returns an empty list when no productions exist', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    expect(await useCase.execute()).toEqual([]);
  });

  it('returns an empty list when a project has no productions', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    expect(await useCase.execute({ projectId })).toEqual([]);

    expect(repository.findAll).not.toHaveBeenCalled();
  });

  it('rejects invalid project identifiers before querying the repository', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    await expect(
      useCase.execute({
        projectId: 'invalid-id'
      })
    ).rejects.toThrow();

    expect(repository.findAll).not.toHaveBeenCalled();
    expect(repository.findByProjectId).not.toHaveBeenCalled();
  });

  it('propagates unfiltered repository failures', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    const error = new Error('Database unavailable');

    repository.findAll.mockRejectedValueOnce(error);

    await expect(useCase.execute()).rejects.toBe(error);
  });

  it('propagates filtered repository failures', async () => {
    const repository = createRepositoryMock();
    const useCase = new ListProductionsUseCase(repository);

    const error = new Error('Database unavailable');

    repository.findByProjectId.mockRejectedValueOnce(error);

    await expect(useCase.execute({ projectId })).rejects.toBe(error);
  });
});

describe('RenameProductionUseCase', () => {
  function setup() {
    const repository = createRepositoryMock();
    const getProject = createProjectLookupMock();

    const production = createTestProduction();

    repository.findById.mockResolvedValue(production);

    const clock = vi.fn(() => new Date(updateDate));

    const useCase = new RenameProductionUseCase(repository, getProject, clock);

    return {
      repository,
      getProject,
      production,
      clock,
      useCase
    };
  }

  it('updates the production name and update date', async () => {
    const { repository, getProject, production, useCase } = setup();

    const result = await useCase.execute(productionId, {
      name: ' Nuevo nombre '
    });

    expect(result.toSnapshot()).toEqual({
      ...production.toSnapshot(),
      name: 'Nuevo nombre',
      updatedAt: new Date(updateDate)
    });

    expect(repository.findById).toHaveBeenCalledExactlyOnceWith(productionId);

    expect(getProject.execute).toHaveBeenCalledExactlyOnceWith(projectId);

    expect(repository.update).toHaveBeenCalledExactlyOnceWith(result);

    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('does not persist updates when the name is unchanged', async () => {
    const { repository, production, useCase } = setup();

    const result = await useCase.execute(productionId, {
      name: ` ${validInput.name} `
    });

    expect(result).toBe(production);

    expect(result.toSnapshot().updatedAt).toEqual(new Date(initialDate));

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects invalid production identifiers', async () => {
    const { repository, getProject, useCase } = setup();

    await expect(
      useCase.execute('invalid-id', {
        name: 'Nuevo nombre'
      })
    ).rejects.toThrow();

    expect(repository.findById).not.toHaveBeenCalled();
    expect(getProject.execute).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects invalid names before querying the repository', async () => {
    const { repository, getProject, useCase } = setup();

    await expect(
      useCase.execute(productionId, {
        name: '   '
      })
    ).rejects.toThrow();

    expect(repository.findById).not.toHaveBeenCalled();
    expect(getProject.execute).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects nonexistent productions', async () => {
    const { repository, getProject, useCase } = setup();

    repository.findById.mockResolvedValueOnce(null);

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBeInstanceOf(ProductionNotFoundError);

    expect(getProject.execute).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('rejects nonexistent associated projects', async () => {
    const { repository, getProject, clock, useCase } = setup();

    getProject.execute.mockResolvedValueOnce(null);

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBeInstanceOf(ProductionProjectNotFoundError);

    expect(repository.update).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it('rejects productions belonging to archived projects', async () => {
    const { repository, getProject, clock, useCase } = setup();

    getProject.execute.mockResolvedValueOnce(createArchivedProject());

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBeInstanceOf(ProductionProjectArchivedError);

    expect(repository.update).not.toHaveBeenCalled();
    expect(clock).not.toHaveBeenCalled();
  });

  it('rejects unchanged names when the project is archived', async () => {
    const { repository, getProject, useCase } = setup();

    getProject.execute.mockResolvedValueOnce(createArchivedProject());

    await expect(
      useCase.execute(productionId, {
        name: validInput.name
      })
    ).rejects.toBeInstanceOf(ProductionProjectArchivedError);

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('propagates production lookup failures', async () => {
    const { repository, getProject, useCase } = setup();

    const error = new Error('Database unavailable');

    repository.findById.mockRejectedValueOnce(error);

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBe(error);

    expect(getProject.execute).not.toHaveBeenCalled();
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('propagates project lookup failures', async () => {
    const { repository, getProject, useCase } = setup();

    const error = new Error('Database unavailable');

    getProject.execute.mockRejectedValueOnce(error);

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBe(error);

    expect(repository.update).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const { repository, useCase } = setup();

    const error = new Error('Database unavailable');

    repository.update.mockRejectedValueOnce(error);

    await expect(
      useCase.execute(productionId, {
        name: 'Nuevo nombre'
      })
    ).rejects.toBe(error);
  });

  it('generates an update timestamp by default', async () => {
    const repository = createRepositoryMock();
    const getProject = createProjectLookupMock();

    const production = Production.create(
      validInput,
      productionId,
      new Date(Date.now() - 1000)
    );

    repository.findById.mockResolvedValueOnce(production);

    const useCase = new RenameProductionUseCase(repository, getProject);

    const before = Date.now();

    const result = await useCase.execute(productionId, {
      name: 'Nuevo nombre'
    });

    const after = Date.now();

    const { updatedAt } = result.toSnapshot();

    expect(updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(updatedAt.getTime()).toBeLessThanOrEqual(after);
  });
});
