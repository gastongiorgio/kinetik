import { describe, expect, it, vi } from 'vitest';

import { CreateProjectUseCase } from '../../../src/projects/application/use-cases/create-project.use-case.js';
import { GetProjectUseCase } from '../../../src/projects/application/use-cases/get-project.use-case.js';
import { ListProjectsUseCase } from '../../../src/projects/application/use-cases/list-projects.use-case.js';
import { Project } from '../../../src/projects/domain/project.js';
import type { ProjectRepository } from '../../../src/projects/domain/project.repository.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const anotherProjectId = '550e8400-e29b-41d4-a716-446655440001';

const initialDate = '2026-12-07T12:00:00.000Z';

function createRepositoryMock() {
  return {
    insert: vi.fn<ProjectRepository['insert']>().mockResolvedValue(undefined),

    findById: vi.fn<ProjectRepository['findById']>().mockResolvedValue(null),

    findAll: vi.fn<ProjectRepository['findAll']>().mockResolvedValue([])
  };
}

function createTestProject(): Project {
  return Project.create(
    { name: 'Proyecto de prueba' },
    projectId,
    new Date(initialDate)
  );
}

describe('CreateProjectUseCase', () => {
  it('creates and persists a valid project', async () => {
    const repository = createRepositoryMock();

    const useCase = new CreateProjectUseCase(
      repository,
      () => projectId,
      () => new Date(initialDate)
    );

    const result = await useCase.execute({
      name: ' Proyecto de prueba ',
      description: ' Descripción ',
      niche: ' Educación '
    });

    expect(result.toSnapshot()).toEqual({
      id: projectId,
      name: 'Proyecto de prueba',
      description: 'Descripción',
      niche: 'Educación',
      status: 'ACTIVE',
      createdAt: new Date(initialDate),
      updatedAt: new Date(initialDate)
    });

    expect(repository.insert).toHaveBeenCalledTimes(1);
    expect(repository.insert).toHaveBeenCalledWith(result);
  });

  it('rejects invalid data without persisting a project', async () => {
    const repository = createRepositoryMock();

    const useCase = new CreateProjectUseCase(
      repository,
      () => projectId,
      () => new Date(initialDate)
    );

    await expect(useCase.execute({ name: '   ' })).rejects.toThrow();

    expect(repository.insert).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const repository = createRepositoryMock();

    const error = new Error('Database unavailable');

    repository.insert.mockRejectedValueOnce(error);

    const useCase = new CreateProjectUseCase(
      repository,
      () => projectId,
      () => new Date(initialDate)
    );

    await expect(useCase.execute({ name: 'Proyecto de prueba' })).rejects.toBe(
      error
    );
  });

  it('generates identifiers and timestamps by default', async () => {
    const repository = createRepositoryMock();
    const useCase = new CreateProjectUseCase(repository);

    const before = Date.now();

    const firstProject = await useCase.execute({
      name: 'Primer proyecto'
    });

    const secondProject = await useCase.execute({
      name: 'Segundo proyecto'
    });

    const after = Date.now();

    const snapshot = firstProject.toSnapshot();

    expect(firstProject.id).not.toBe(secondProject.id);

    expect(snapshot.createdAt.getTime()).toBeGreaterThanOrEqual(before);

    expect(snapshot.createdAt.getTime()).toBeLessThanOrEqual(after);

    expect(snapshot.updatedAt).toEqual(snapshot.createdAt);

    expect(repository.insert).toHaveBeenCalledTimes(2);
  });
});

describe('GetProjectUseCase', () => {
  it('returns an existing project', async () => {
    const repository = createRepositoryMock();
    const project = createTestProject();

    repository.findById.mockResolvedValueOnce(project);

    const useCase = new GetProjectUseCase(repository);

    const result = await useCase.execute(projectId);

    expect(result).toBe(project);

    expect(repository.findById).toHaveBeenCalledTimes(1);
    expect(repository.findById).toHaveBeenCalledWith(projectId);
  });

  it('returns null when the project does not exist', async () => {
    const repository = createRepositoryMock();

    const useCase = new GetProjectUseCase(repository);

    expect(await useCase.execute(projectId)).toBeNull();

    expect(repository.findById).toHaveBeenCalledWith(projectId);
  });

  it('rejects invalid identifiers before querying the repository', async () => {
    const repository = createRepositoryMock();

    const useCase = new GetProjectUseCase(repository);

    await expect(useCase.execute('invalid-id')).rejects.toThrow();

    expect(repository.findById).not.toHaveBeenCalled();
  });
});

describe('ListProjectsUseCase', () => {
  it('returns projects preserving repository order', async () => {
    const repository = createRepositoryMock();

    const olderProject = createTestProject();

    const newerProject = Project.create(
      { name: 'Proyecto reciente' },
      anotherProjectId,
      new Date('2026-12-08T12:00:00.000Z')
    );

    repository.findAll.mockResolvedValueOnce([newerProject, olderProject]);

    const useCase = new ListProjectsUseCase(repository);

    expect(await useCase.execute()).toEqual([newerProject, olderProject]);

    expect(repository.findAll).toHaveBeenCalledTimes(1);
  });

  it('returns an empty list when no projects exist', async () => {
    const repository = createRepositoryMock();

    const useCase = new ListProjectsUseCase(repository);

    expect(await useCase.execute()).toEqual([]);

    expect(repository.findAll).toHaveBeenCalledTimes(1);
  });

  it('propagates repository failures', async () => {
    const repository = createRepositoryMock();

    const error = new Error('Database unavailable');

    repository.findAll.mockRejectedValueOnce(error);

    const useCase = new ListProjectsUseCase(repository);

    await expect(useCase.execute()).rejects.toBe(error);
  });
});
