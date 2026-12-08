import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { ContentType } from '@kinetik/contracts';
import { DataSource } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { Production } from '../../../src/productions/domain/production.js';
import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';
import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';
import { Project } from '../../../src/projects/domain/project.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';
import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

describe('TypeOrmProductionRepository (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let repository: TypeOrmProductionRepository;
  let projectRepository: TypeOrmProjectRepository;

  let verifiedTestDatabase = false;

  const createdProductionIds = new Set<string>();
  const createdProjectIds = new Set<string>();

  const initialDate = new Date('2026-12-08T10:00:00.000Z');
  const updateDate = new Date('2026-12-08T10:15:00.000Z');

  function nextProductionId(): string {
    const id = randomUUID();

    createdProductionIds.add(id);

    return id;
  }

  async function createProject(): Promise<Project> {
    const id = randomUUID();

    createdProjectIds.add(id);

    const project = Project.create(
      { name: 'Proyecto de prueba de producciones' },
      id,
      initialDate
    );

    await projectRepository.insert(project);

    return project;
  }

  function createProduction(
    projectId: string,
    contentType: ContentType = 'REEL',
    now: Date = initialDate
  ): Production {
    return Production.create(
      {
        projectId,
        name: 'Producción de prueba',
        contentType
      },
      nextProductionId(),
      now
    );
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    dataSource = app.get(DataSource);

    expect(
      await dataSource.query(
        'SELECT current_database() AS database, current_user AS username'
      )
    ).toEqual([
      {
        database: 'kinetik_test',
        username: 'kinetik_test'
      }
    ]);

    verifiedTestDatabase = true;

    repository = new TypeOrmProductionRepository(
      dataSource.getRepository(ProductionEntity)
    );

    projectRepository = new TypeOrmProjectRepository(
      dataSource.getRepository(ProjectEntity)
    );
  });

  afterEach(async () => {
    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    if (createdProductionIds.size > 0) {
      await dataSource
        .getRepository(ProductionEntity)
        .delete([...createdProductionIds]);

      createdProductionIds.clear();
    }

    if (createdProjectIds.size > 0) {
      await dataSource
        .getRepository(ProjectEntity)
        .delete([...createdProjectIds]);

      createdProjectIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it.each(['REEL', 'STORY', 'CAROUSEL'] as const)(
    'persists and retrieves a %s production',
    async (contentType) => {
      const project = await createProject();

      const production = createProduction(project.id, contentType);

      await repository.insert(production);

      const result = await repository.findById(production.id);

      expect(result?.toSnapshot()).toEqual(production.toSnapshot());
    }
  );

  it('returns null for a nonexistent production', async () => {
    expect(await repository.findById(randomUUID())).toBeNull();
  });

  it('updates a production name and its update date', async () => {
    const project = await createProject();
    const production = createProduction(project.id);

    await repository.insert(production);

    const renamed = production.rename(
      { name: 'Producción actualizada' },
      updateDate
    );

    await repository.update(renamed);

    const result = await repository.findById(production.id);

    expect(result?.toSnapshot()).toEqual(renamed.toSnapshot());
  });

  it('rejects updates to nonexistent productions', async () => {
    const project = await createProject();
    const production = createProduction(project.id);

    await expect(repository.update(production)).rejects.toThrow(
      'Production update did not affect exactly one row'
    );

    expect(await repository.findById(production.id)).toBeNull();
  });

  it('lists productions from newest to oldest', async () => {
    const project = await createProject();

    const older = createProduction(project.id, 'REEL', initialDate);

    const newer = createProduction(project.id, 'STORY', updateDate);

    await repository.insert(older);
    await repository.insert(newer);

    const productions = await repository.findAll();

    const testProductions = productions.filter(
      (production) => production.id === older.id || production.id === newer.id
    );

    expect(testProductions.map((production) => production.id)).toEqual([
      newer.id,
      older.id
    ]);
  });

  it('orders productions with equal dates by identifier', async () => {
    const project = await createProject();

    const first = createProduction(project.id, 'REEL');
    const second = createProduction(project.id, 'STORY');

    await repository.insert(first);
    await repository.insert(second);

    const productions = await repository.findByProjectId(project.id);

    expect(productions.map((production) => production.id)).toEqual(
      [first.id, second.id].sort()
    );
  });

  it('filters productions by their associated project', async () => {
    const firstProject = await createProject();
    const secondProject = await createProject();

    const first = createProduction(firstProject.id, 'REEL', initialDate);

    const second = createProduction(firstProject.id, 'CAROUSEL', updateDate);

    const unrelated = createProduction(secondProject.id, 'STORY');

    await repository.insert(first);
    await repository.insert(second);
    await repository.insert(unrelated);

    const results = await repository.findByProjectId(firstProject.id);

    expect(results.map((production) => production.id)).toEqual([
      second.id,
      first.id
    ]);
  });

  it('returns an empty list for a project without productions', async () => {
    const project = await createProject();

    expect(await repository.findByProjectId(project.id)).toEqual([]);
  });

  it('allows different productions with the same name', async () => {
    const project = await createProject();

    const first = createProduction(project.id, 'REEL');
    const second = createProduction(project.id, 'REEL');

    await repository.insert(first);
    await repository.insert(second);

    const results = await repository.findByProjectId(project.id);

    expect(results).toHaveLength(2);

    expect(results.map((production) => production.id)).toEqual(
      [first.id, second.id].sort()
    );
  });

  it('rejects duplicate identifiers without replacing data', async () => {
    const project = await createProject();
    const original = createProduction(project.id);

    const duplicate = original.rename(
      { name: 'Producción duplicada' },
      updateDate
    );

    await repository.insert(original);

    await expect(repository.insert(duplicate)).rejects.toMatchObject({
      driverError: {
        code: '23505'
      }
    });

    const result = await repository.findById(original.id);

    expect(result?.toSnapshot()).toEqual(original.toSnapshot());
  });

  it('rejects productions associated with nonexistent projects', async () => {
    const production = createProduction(randomUUID());

    await expect(repository.insert(production)).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });

    expect(await repository.findById(production.id)).toBeNull();
  });

  it('rejects deletion of projects with associated productions', async () => {
    const project = await createProject();
    const production = createProduction(project.id);

    await repository.insert(production);

    await expect(
      dataSource.getRepository(ProjectEntity).delete(project.id)
    ).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });

    expect(await projectRepository.findById(project.id)).not.toBeNull();

    expect(await repository.findById(production.id)).not.toBeNull();
  });

  it('rejects unsupported content types at database level', async () => {
    const project = await createProject();
    const id = nextProductionId();

    await expect(
      dataSource.query(
        `INSERT INTO productions
          (id, project_id, name, content_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          id,
          project.id,
          'Producción inválida',
          'INVALID',
          initialDate,
          initialDate
        ]
      )
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });

    expect(await repository.findById(id)).toBeNull();
  });

  it('rejects blank names at database level', async () => {
    const project = await createProject();
    const id = nextProductionId();

    await expect(
      dataSource.query(
        `INSERT INTO productions
          (id, project_id, name, content_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, project.id, '   ', 'REEL', initialDate, initialDate]
      )
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });

    expect(await repository.findById(id)).toBeNull();
  });

  it('rejects inconsistent dates at database level', async () => {
    const project = await createProject();
    const id = nextProductionId();

    await expect(
      dataSource.query(
        `INSERT INTO productions
          (id, project_id, name, content_type, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, project.id, 'Producción inválida', 'REEL', updateDate, initialDate]
      )
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });

    expect(await repository.findById(id)).toBeNull();
  });

  it('preserves productions when their project becomes archived', async () => {
    const project = await createProject();
    const production = createProduction(project.id);

    await repository.insert(production);

    await dataSource.getRepository(ProjectEntity).update(
      { id: project.id },
      {
        status: 'ARCHIVED',
        updatedAt: updateDate
      }
    );

    const result = await repository.findById(production.id);

    expect(result?.toSnapshot()).toEqual(production.toSnapshot());

    const productions = await repository.findByProjectId(project.id);

    expect(productions.map((item) => item.toSnapshot())).toEqual([
      production.toSnapshot()
    ]);
  });
});
