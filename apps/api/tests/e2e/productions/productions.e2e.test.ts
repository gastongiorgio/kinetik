import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  productionListSchema,
  productionSchema,
  type ContentType,
  type ProjectStatus
} from '@kinetik/contracts';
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
import { CreateProductionUseCase } from '../../../src/productions/application/use-cases/create-production.use-case.js';
import { GetProductionUseCase } from '../../../src/productions/application/use-cases/get-production.use-case.js';
import { ListProductionsUseCase } from '../../../src/productions/application/use-cases/list-productions.use-case.js';
import { RenameProductionUseCase } from '../../../src/productions/application/use-cases/rename-production.use-case.js';
import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';
import { Project } from '../../../src/projects/domain/project.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

describe('ProductionsController (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let verifiedTestDatabase = false;

  const createdProjectIds = new Set<string>();
  const createdProductionIds = new Set<string>();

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

  async function createProject(
    status: ProjectStatus = 'ACTIVE'
  ): Promise<string> {
    const id = randomUUID();
    const now = new Date();

    createdProjectIds.add(id);

    const project = Project.create(
      { name: 'Proyecto de prueba de API Productions' },
      id,
      now
    );

    await dataSource.getRepository(ProjectEntity).insert({
      ...project.toSnapshot(),
      status
    });

    return id;
  }

  async function archiveProject(projectId: string): Promise<void> {
    await dataSource.getRepository(ProjectEntity).update(
      { id: projectId },
      {
        status: 'ARCHIVED',
        updatedAt: new Date()
      }
    );
  }

  async function postProduction(input: Record<string, unknown>) {
    const response = await request(app.getHttpServer())
      .post('/productions')
      .send(input);

    const identifier = productionSchema.shape.id.safeParse(response.body?.id);

    if (response.status === 201 && identifier.success) {
      createdProductionIds.add(identifier.data);
    }

    return response;
  }

  async function createProduction(
    projectId: string,
    contentType: ContentType = 'REEL',
    name = 'Producción de prueba'
  ) {
    const response = await postProduction({
      projectId,
      name,
      contentType
    });

    expect(response.status).toBe(201);

    return productionSchema.parse(response.body);
  }

  describe('POST /productions', () => {
    it.each(['REEL', 'STORY', 'CAROUSEL'] as const)(
      'creates and persists a %s production',
      async (contentType) => {
        const projectId = await createProject();

        const response = await postProduction({
          projectId,
          name: 'Producción de prueba',
          contentType
        });

        expect(response.status).toBe(201);
        expect(response.headers['cache-control']).toBe('no-store');

        const production = productionSchema.parse(response.body);

        expect(production).toMatchObject({
          projectId,
          name: 'Producción de prueba',
          contentType
        });

        expect(production.updatedAt).toBe(production.createdAt);

        const stored = await dataSource
          .getRepository(ProductionEntity)
          .findOneBy({ id: production.id });

        expect(stored).toEqual({
          ...production,
          createdAt: new Date(production.createdAt),
          updatedAt: new Date(production.updatedAt)
        });
      }
    );

    it('normalizes the production name', async () => {
      const projectId = await createProject();

      const production = await createProduction(
        projectId,
        'REEL',
        ' Producción educativa '
      );

      expect(production.name).toBe('Producción educativa');
    });

    it.each([
      {
        label: 'missing name',
        input: { name: undefined }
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
        label: 'missing project identifier',
        input: { projectId: undefined }
      },
      {
        label: 'invalid project identifier',
        input: { projectId: 'invalid-id' }
      },
      {
        label: 'missing content type',
        input: { contentType: undefined }
      },
      {
        label: 'unsupported content type',
        input: { contentType: 'VIDEO' }
      },
      {
        label: 'server-managed properties',
        input: { id: randomUUID() }
      },
      {
        label: 'unknown properties',
        input: { composition: {} }
      }
    ])('rejects invalid input: $label', async ({ input }) => {
      const projectId = await createProject();

      const response = await postProduction({
        projectId,
        name: 'Producción de prueba',
        contentType: 'REEL',
        ...input
      });

      expect(response.status).toBe(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'Los datos de la producción no son válidos.',
        errors: expect.any(Array)
      });

      expect(response.body.errors.length).toBeGreaterThan(0);

      expect(
        await dataSource.getRepository(ProductionEntity).countBy({ projectId })
      ).toBe(0);
    });

    it('returns 404 when the associated project does not exist', async () => {
      const response = await postProduction({
        projectId: randomUUID(),
        name: 'Producción de prueba',
        contentType: 'REEL'
      });

      expect(response.status).toBe(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'El proyecto asociado no existe.'
      });
    });

    it('returns 409 when the associated project is archived', async () => {
      const projectId = await createProject('ARCHIVED');

      const response = await postProduction({
        projectId,
        name: 'Producción de prueba',
        contentType: 'REEL'
      });

      expect(response.status).toBe(409);

      expect(response.body).toMatchObject({
        statusCode: 409,
        message: 'El proyecto asociado está archivado.'
      });

      expect(
        await dataSource.getRepository(ProductionEntity).countBy({ projectId })
      ).toBe(0);
    });

    it('returns a generic error when persistence fails', async () => {
      const projectId = await createProject();
      const useCase = app.get(CreateProductionUseCase);

      const executionSpy = vi
        .spyOn(useCase, 'execute')
        .mockRejectedValueOnce(new Error('Internal persistence failure'));

      try {
        const response = await postProduction({
          projectId,
          name: 'Producción de prueba',
          contentType: 'REEL'
        });

        expect(response.status).toBe(500);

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

  describe('GET /productions', () => {
    it('returns persisted productions using the shared contract', async () => {
      const projectId = await createProject();

      const first = await createProduction(projectId, 'REEL');
      const second = await createProduction(projectId, 'STORY');
      const third = await createProduction(projectId, 'CAROUSEL');

      const response = await request(app.getHttpServer())
        .get('/productions')
        .expect(200)
        .expect('Cache-Control', 'no-store');

      const productions = productionListSchema.parse(response.body);

      expect(productions).toContainEqual(first);
      expect(productions).toContainEqual(second);
      expect(productions).toContainEqual(third);
    });

    it('filters productions by project', async () => {
      const firstProjectId = await createProject();
      const secondProjectId = await createProject();

      const first = await createProduction(firstProjectId, 'REEL');
      const second = await createProduction(firstProjectId, 'CAROUSEL');
      const unrelated = await createProduction(secondProjectId, 'STORY');

      const response = await request(app.getHttpServer())
        .get('/productions')
        .query({ projectId: firstProjectId })
        .expect(200)
        .expect('Cache-Control', 'no-store');

      const productions = productionListSchema.parse(response.body);

      expect(productions).toHaveLength(2);
      expect(productions).toContainEqual(first);
      expect(productions).toContainEqual(second);
      expect(productions).not.toContainEqual(unrelated);
    });

    it('returns an empty list for a project without productions', async () => {
      const projectId = await createProject();

      await request(app.getHttpServer())
        .get('/productions')
        .query({ projectId })
        .expect(200)
        .expect([]);
    });

    it('returns an empty list for a nonexistent project', async () => {
      await request(app.getHttpServer())
        .get('/productions')
        .query({ projectId: randomUUID() })
        .expect(200)
        .expect([]);
    });

    it('returns productions belonging to archived projects', async () => {
      const projectId = await createProject();

      const production = await createProduction(projectId);

      await archiveProject(projectId);

      const response = await request(app.getHttpServer())
        .get('/productions')
        .query({ projectId })
        .expect(200);

      expect(productionListSchema.parse(response.body)).toEqual([production]);

      const unfiltered = await request(app.getHttpServer())
        .get('/productions')
        .expect(200);

      expect(productionListSchema.parse(unfiltered.body)).toContainEqual(
        production
      );
    });

    it.each([
      {
        label: 'invalid project identifier',
        query: { projectId: 'invalid-id' }
      },
      {
        label: 'empty project identifier',
        query: { projectId: '' }
      },
      {
        label: 'unsupported query parameter',
        query: { contentType: 'REEL' }
      },
      {
        label: 'repeated project identifiers',
        query: `projectId=${randomUUID()}&projectId=${randomUUID()}`
      }
    ])('rejects invalid filters: $label', async ({ query }) => {
      const response = await request(app.getHttpServer())
        .get('/productions')
        .query(query)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'Los filtros de producción no son válidos.',
        errors: expect.any(Array)
      });

      expect(response.body.errors.length).toBeGreaterThan(0);
    });

    it('returns a generic error when listing fails', async () => {
      const useCase = app.get(ListProductionsUseCase);

      const executionSpy = vi
        .spyOn(useCase, 'execute')
        .mockRejectedValueOnce(new Error('Internal persistence failure'));

      try {
        const response = await request(app.getHttpServer())
          .get('/productions')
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

  describe('GET /productions/:id', () => {
    it('returns an existing production', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      const response = await request(app.getHttpServer())
        .get(`/productions/${production.id}`)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(productionSchema.parse(response.body)).toEqual(production);
    });

    it('returns a production belonging to an archived project', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      await archiveProject(projectId);

      const response = await request(app.getHttpServer())
        .get(`/productions/${production.id}`)
        .expect(200);

      expect(productionSchema.parse(response.body)).toEqual(production);
    });

    it('rejects invalid production identifiers', async () => {
      const response = await request(app.getHttpServer())
        .get('/productions/invalid-id')
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'El identificador de la producción no es válido.'
      });
    });

    it('returns 404 when the production does not exist', async () => {
      const response = await request(app.getHttpServer())
        .get(`/productions/${randomUUID()}`)
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'La producción no existe.'
      });
    });

    it('returns a generic error when retrieval fails', async () => {
      const useCase = app.get(GetProductionUseCase);

      const executionSpy = vi
        .spyOn(useCase, 'execute')
        .mockRejectedValueOnce(new Error('Internal persistence failure'));

      try {
        const response = await request(app.getHttpServer())
          .get(`/productions/${randomUUID()}`)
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

  describe('PATCH /productions/:id', () => {
    it('renames and persists a production', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId, 'CAROUSEL');

      const response = await request(app.getHttpServer())
        .patch(`/productions/${production.id}`)
        .send({ name: ' Nuevo nombre ' })
        .expect(200)
        .expect('Cache-Control', 'no-store');

      const updated = productionSchema.parse(response.body);

      expect(updated).toEqual({
        ...production,
        name: 'Nuevo nombre',
        updatedAt: updated.updatedAt
      });

      expect(new Date(updated.updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(production.updatedAt).getTime()
      );

      const stored = await dataSource
        .getRepository(ProductionEntity)
        .findOneBy({ id: production.id });

      expect(stored).toEqual({
        ...updated,
        createdAt: new Date(updated.createdAt),
        updatedAt: new Date(updated.updatedAt)
      });

      const retrieved = await request(app.getHttpServer())
        .get(`/productions/${production.id}`)
        .expect(200);

      expect(productionSchema.parse(retrieved.body)).toEqual(updated);
    });

    it('preserves timestamps when the name is unchanged', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      const response = await request(app.getHttpServer())
        .patch(`/productions/${production.id}`)
        .send({ name: ` ${production.name} ` })
        .expect(200);

      expect(productionSchema.parse(response.body)).toEqual(production);
    });

    it.each([
      {
        label: 'empty request',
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
        label: 'associated project change',
        input: {
          name: 'Nuevo nombre',
          projectId: randomUUID()
        }
      },
      {
        label: 'content type change',
        input: {
          name: 'Nuevo nombre',
          contentType: 'STORY'
        }
      },
      {
        label: 'server-managed properties',
        input: {
          name: 'Nuevo nombre',
          updatedAt: new Date().toISOString()
        }
      }
    ])('rejects invalid updates: $label', async ({ input }) => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      const response = await request(app.getHttpServer())
        .patch(`/productions/${production.id}`)
        .send(input)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'Los datos de la producción no son válidos.',
        errors: expect.any(Array)
      });

      expect(response.body.errors.length).toBeGreaterThan(0);

      const stored = await dataSource
        .getRepository(ProductionEntity)
        .findOneBy({ id: production.id });

      expect(stored).toEqual({
        ...production,
        createdAt: new Date(production.createdAt),
        updatedAt: new Date(production.updatedAt)
      });
    });

    it('rejects invalid production identifiers', async () => {
      const response = await request(app.getHttpServer())
        .patch('/productions/invalid-id')
        .send({ name: 'Nuevo nombre' })
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'El identificador de la producción no es válido.'
      });
    });

    it('returns 404 when the production does not exist', async () => {
      const response = await request(app.getHttpServer())
        .patch(`/productions/${randomUUID()}`)
        .send({ name: 'Nuevo nombre' })
        .expect(404);

      expect(response.body).toMatchObject({
        statusCode: 404,
        message: 'La producción no existe.'
      });
    });

    it('rejects renaming productions belonging to archived projects', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      await archiveProject(projectId);

      const response = await request(app.getHttpServer())
        .patch(`/productions/${production.id}`)
        .send({ name: 'Nuevo nombre' })
        .expect(409);

      expect(response.body).toMatchObject({
        statusCode: 409,
        message: 'El proyecto asociado está archivado.'
      });

      const retrieved = await request(app.getHttpServer())
        .get(`/productions/${production.id}`)
        .expect(200);

      expect(productionSchema.parse(retrieved.body)).toEqual(production);
    });

    it('rejects unchanged names when the project is archived', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      await archiveProject(projectId);

      await request(app.getHttpServer())
        .patch(`/productions/${production.id}`)
        .send({ name: production.name })
        .expect(409);
    });

    it('returns a generic error when an update fails', async () => {
      const projectId = await createProject();
      const production = await createProduction(projectId);

      const useCase = app.get(RenameProductionUseCase);

      const executionSpy = vi
        .spyOn(useCase, 'execute')
        .mockRejectedValueOnce(new Error('Internal persistence failure'));

      try {
        const response = await request(app.getHttpServer())
          .patch(`/productions/${production.id}`)
          .send({ name: 'Nuevo nombre' })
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
});
