import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { projectListSchema, projectSchema } from '@kinetik/contracts';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { ListProjectsUseCase } from '../../../src/projects/application/use-cases/list-projects.use-case.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

describe('ProjectsController (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let verifiedTestDatabase = false;

  const createdIds = new Set<string>();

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
  });

  afterEach(async () => {
    if (
      verifiedTestDatabase &&
      dataSource.isInitialized &&
      createdIds.size > 0
    ) {
      await dataSource.getRepository(ProjectEntity).delete([...createdIds]);

      createdIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  async function postProject(input: Record<string, unknown>) {
    const response = await request(app.getHttpServer())
      .post('/projects')
      .send(input);

    const identifier = projectSchema.shape.id.safeParse(response.body?.id);

    if (response.status === 201 && identifier.success) {
      createdIds.add(identifier.data);
    }

    return response;
  }

  describe('POST /projects', () => {
    it('creates and persists a project with only a name', async () => {
      const response = await postProject({
        name: 'Proyecto de prueba'
      });

      expect(response.status).toBe(201);
      expect(response.headers['cache-control']).toBe('no-store');

      const project = projectSchema.parse(response.body);

      expect(project).toMatchObject({
        name: 'Proyecto de prueba',
        description: null,
        niche: null,
        status: 'ACTIVE'
      });

      expect(project.updatedAt).toBe(project.createdAt);

      const storedProject = await dataSource
        .getRepository(ProjectEntity)
        .findOneBy({ id: project.id });

      expect(storedProject).toEqual({
        ...project,
        createdAt: new Date(project.createdAt),
        updatedAt: new Date(project.updatedAt)
      });
    });

    it('normalizes and preserves optional project properties', async () => {
      const response = await postProject({
        name: ' Proyecto educativo ',
        description: ' Descripción del proyecto ',
        niche: ' Educación '
      });

      expect(response.status).toBe(201);

      const project = projectSchema.parse(response.body);

      expect(project).toMatchObject({
        name: 'Proyecto educativo',
        description: 'Descripción del proyecto',
        niche: 'Educación'
      });

      const storedProject = await dataSource
        .getRepository(ProjectEntity)
        .findOneBy({ id: project.id });

      expect(storedProject).toEqual({
        ...project,
        createdAt: new Date(project.createdAt),
        updatedAt: new Date(project.updatedAt)
      });
    });

    it.each([
      {
        label: 'missing name',
        input: {}
      },
      {
        label: 'blank name',
        input: { name: '   ' }
      },
      {
        label: 'name exceeding maximum length',
        input: { name: 'a'.repeat(121) }
      },
      {
        label: 'server-managed properties',
        input: {
          name: 'Proyecto inválido',
          status: 'ARCHIVED'
        }
      }
    ])('rejects invalid input: $label', async ({ input }) => {
      const response = await postProject(input);

      expect(response.status).toBe(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'Los datos del proyecto no son válidos.',
        errors: expect.any(Array)
      });

      expect(response.body.errors.length).toBeGreaterThan(0);
    });
  });

  describe('GET /projects', () => {
    it('returns persisted projects using the shared contract', async () => {
      const firstResponse = await postProject({
        name: 'Primer proyecto'
      });

      const secondResponse = await postProject({
        name: 'Segundo proyecto'
      });

      expect(firstResponse.status).toBe(201);
      expect(secondResponse.status).toBe(201);

      const firstProject = projectSchema.parse(firstResponse.body);

      const secondProject = projectSchema.parse(secondResponse.body);

      const response = await request(app.getHttpServer())
        .get('/projects')
        .expect(200)
        .expect('Cache-Control', 'no-store');

      const projects = projectListSchema.parse(response.body);

      expect(projects).toContainEqual(firstProject);
      expect(projects).toContainEqual(secondProject);
    });

    it('returns a generic error without exposing internal details', async () => {
      const useCase = app.get(ListProjectsUseCase);

      const executionSpy = vi
        .spyOn(useCase, 'execute')
        .mockRejectedValueOnce(new Error('Internal persistence failure'));

      try {
        const response = await request(app.getHttpServer())
          .get('/projects')
          .expect(500);

        expect(response.body).toMatchObject({
          statusCode: 500,
          message: 'Internal server error'
        });

        expect(JSON.stringify(response.body)).not.toContain(
          'Internal persistence failure'
        );
      } finally {
        executionSpy.mockRestore();
      }
    });
  });

  describe('GET /projects/:id', () => {
    it('returns an existing project', async () => {
      const creationResponse = await postProject({
        name: 'Proyecto de consulta'
      });

      expect(creationResponse.status).toBe(201);

      const project = projectSchema.parse(creationResponse.body);

      const response = await request(app.getHttpServer())
        .get(`/projects/${project.id}`)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(projectSchema.parse(response.body)).toEqual(project);
    });

    it('rejects invalid project identifiers', async () => {
      const response = await request(app.getHttpServer())
        .get('/projects/invalid-id')
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'El identificador del proyecto no es válido.'
      });
    });

    it('returns 404 when the project does not exist', async () => {
      const response = await request(app.getHttpServer())
        .get(`/projects/${randomUUID()}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'El proyecto no existe.'
      });
    });
  });
});
