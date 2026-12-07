import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { Project } from '../../../src/projects/domain/project.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';
import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

describe('TypeOrmProjectRepository (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let repository: TypeOrmProjectRepository;

  let verifiedTestDatabase = false;

  const createdIds: string[] = [];

  const initialDate = new Date('2026-12-07T12:00:00.000Z');

  function nextProjectId(): string {
    const id = randomUUID();

    createdIds.push(id);

    return id;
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

    repository = new TypeOrmProjectRepository(
      dataSource.getRepository(ProjectEntity)
    );
  });

  afterEach(async () => {
    if (
      verifiedTestDatabase &&
      dataSource.isInitialized &&
      createdIds.length > 0
    ) {
      await dataSource.getRepository(ProjectEntity).delete(createdIds);

      createdIds.length = 0;
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('persists and retrieves a new project', async () => {
    const project = Project.create(
      { name: 'Proyecto de prueba' },
      nextProjectId(),
      initialDate
    );

    await repository.insert(project);

    const result = await repository.findById(project.id);

    expect(result?.toSnapshot()).toEqual(project.toSnapshot());
  });

  it('preserves all project properties', async () => {
    const project = Project.rehydrate({
      id: nextProjectId(),
      name: 'Proyecto archivado de prueba',
      description: 'Descripción del proyecto',
      niche: 'Educación',
      status: 'ARCHIVED',
      createdAt: initialDate,
      updatedAt: new Date('2026-12-08T12:00:00.000Z')
    });

    await repository.insert(project);

    const result = await repository.findById(project.id);

    expect(result?.toSnapshot()).toEqual(project.toSnapshot());
  });

  it('returns null for a nonexistent project', async () => {
    const result = await repository.findById(randomUUID());

    expect(result).toBeNull();
  });

  it('lists projects from newest to oldest', async () => {
    const olderProject = Project.create(
      { name: 'Proyecto anterior' },
      nextProjectId(),
      new Date('2026-12-06T12:00:00.000Z')
    );

    const newerProject = Project.create(
      { name: 'Proyecto reciente' },
      nextProjectId(),
      initialDate
    );

    await repository.insert(olderProject);
    await repository.insert(newerProject);

    const projects = await repository.findAll();

    const testProjects = projects.filter(
      (project) =>
        project.id === olderProject.id || project.id === newerProject.id
    );

    expect(testProjects.map((project) => project.id)).toEqual([
      newerProject.id,
      olderProject.id
    ]);
  });

  it('rejects duplicate identifiers without replacing data', async () => {
    const id = nextProjectId();

    const original = Project.create(
      { name: 'Proyecto original' },
      id,
      initialDate
    );

    const duplicate = Project.create(
      { name: 'Proyecto duplicado' },
      id,
      initialDate
    );

    await repository.insert(original);

    await expect(repository.insert(duplicate)).rejects.toThrow();

    const result = await repository.findById(id);

    expect(result?.toSnapshot()).toEqual(original.toSnapshot());
  });

  it('rejects unsupported statuses at database level', async () => {
    const id = nextProjectId();

    await expect(
      dataSource.query(
        `INSERT INTO projects
          (id, name, status, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [id, 'Proyecto inválido', 'INVALID', initialDate, initialDate]
      )
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });

    expect(await repository.findById(id)).toBeNull();
  });
});
