import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import type {
  CompositionResourceReference,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { DataSource } from 'typeorm';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';

import { Project } from '../../../src/projects/domain/project.js';

import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

import { Production } from '../../../src/productions/domain/production.js';

import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';

import { ProductionDraft } from '../../../src/productions/domain/production-draft.js';

import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';

import { TypeOrmProductionDraftRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production-draft.repository.js';

import { TypeOrmMediaDraftReferences } from '../../../src/resources/infrastructure/persistence/typeorm-media-draft-references.js';

describe('TypeOrmMediaDraftReferences (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  let projectRepository: TypeOrmProjectRepository;

  let productionRepository: TypeOrmProductionRepository;

  let draftRepository: TypeOrmProductionDraftRepository;

  let references: TypeOrmMediaDraftReferences;

  let verifiedTestDatabase = false;

  const createdProjectIds = new Set<string>();

  const createdProductionIds = new Set<string>();

  const initialDate = new Date('2026-12-09T10:00:00.000Z');
  const updateDate = new Date('2026-12-09T10:15:00.000Z');

  function imageResource(
    assetFileId: string | null
  ): CompositionResourceReference {
    return {
      id: randomUUID(),
      assetFileId,
      name: 'Imagen de referencia',
      checksum: 'ab'.repeat(32),
      mediaType: 'IMAGE'
    };
  }

  async function createDraft(resources: CompositionResourceReference[]) {
    const projectId = randomUUID();
    const productionId = randomUUID();

    createdProjectIds.add(projectId);

    createdProductionIds.add(productionId);

    const project = Project.create(
      {
        name: 'Proyecto de referencias multimedia'
      },
      projectId,
      initialDate
    );

    await projectRepository.insert(project);

    const production = Production.create(
      {
        projectId,
        name: 'Reel de prueba',
        contentType: 'REEL'
      },
      productionId,
      initialDate
    );

    await productionRepository.insert(production);

    const composition: TemporalCompositionDocument = {
      schemaVersion: 1,
      contentType: 'REEL',
      mode: 'TEMPORAL',
      canvas: {
        width: 1080,
        height: 1920,
        backgroundColor: '#FFFFFF'
      },
      safeArea: {
        enabled: false,
        margins: {
          top: 0,
          bottom: 0,
          left: 0,
          right: 0
        }
      },
      resources,
      timing: {
        fps: 30
      },
      scenes: [
        {
          id: randomUUID(),
          name: 'Escena inicial',
          durationMs: 5000,
          layers: []
        }
      ],
      tracks: [],
      output: {
        format: 'MP4'
      }
    };

    const draft = ProductionDraft.create(
      { composition },
      productionId,
      initialDate
    );

    expect(await draftRepository.insert(draft)).toBe(true);

    return {
      project,
      production,
      draft,
      composition
    };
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

    projectRepository = new TypeOrmProjectRepository(
      dataSource.getRepository(ProjectEntity)
    );

    productionRepository = new TypeOrmProductionRepository(
      dataSource.getRepository(ProductionEntity)
    );

    draftRepository = new TypeOrmProductionDraftRepository(
      dataSource.getRepository(ProductionDraftEntity)
    );

    references = new TypeOrmMediaDraftReferences(dataSource);
  });

  afterEach(async () => {
    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    if (createdProductionIds.size > 0) {
      const ids = [...createdProductionIds];

      await dataSource.getRepository(ProductionDraftEntity).delete(ids);

      await dataSource.getRepository(ProductionEntity).delete(ids);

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

  it('finds the production and revision referencing a file', async () => {
    const fileId = randomUUID();

    const { project, production } = await createDraft([imageResource(fileId)]);

    expect(await references.findByFileId(fileId)).toEqual([
      {
        productionId: production.id,
        projectId: project.id,
        productionName: 'Reel de prueba',
        revision: 1
      }
    ]);
  });

  it('finds multiple affected productions across projects', async () => {
    const fileId = randomUUID();

    const first = await createDraft([imageResource(fileId)]);

    const second = await createDraft([imageResource(fileId)]);

    const result = await references.findByFileId(fileId);

    expect(result.map((item) => item.productionId).sort()).toEqual(
      [first.production.id, second.production.id].sort()
    );
  });

  it('returns each affected production only once', async () => {
    const fileId = randomUUID();

    const { production } = await createDraft([
      imageResource(fileId),
      imageResource(fileId)
    ]);

    const result = await references.findByFileId(fileId);

    expect(result).toHaveLength(1);

    expect(result[0].productionId).toBe(production.id);
  });

  it('ignores unrelated and null file references', async () => {
    const fileId = randomUUID();

    await createDraft([imageResource(randomUUID()), imageResource(null)]);

    await createDraft([]);

    expect(await references.findByFileId(fileId)).toEqual([]);
  });

  it('matches UUID references without case sensitivity', async () => {
    const fileId = randomUUID();

    const { production } = await createDraft([
      imageResource(fileId.toUpperCase())
    ]);

    const result = await references.findByFileId(fileId);

    expect(result).toHaveLength(1);

    expect(result[0].productionId).toBe(production.id);
  });

  it('returns the current persisted draft revision', async () => {
    const fileId = randomUUID();

    const { draft, composition, production } = await createDraft([
      imageResource(fileId)
    ]);

    const updated = draft.update(
      {
        composition: {
          ...composition,
          canvas: {
            ...composition.canvas,
            backgroundColor: '#000000'
          }
        },
        expectedRevision: 1
      },
      updateDate
    );

    expect(await draftRepository.updateIfRevision(updated, 1)).toBe(true);

    const result = await references.findByFileId(fileId);

    expect(result).toHaveLength(1);

    expect(result[0]).toMatchObject({
      productionId: production.id,
      revision: 2
    });
  });

  it('stops reporting a reference removed from the current draft', async () => {
    const fileId = randomUUID();

    const { draft, composition } = await createDraft([imageResource(fileId)]);

    const updated = draft.update(
      {
        composition: {
          ...composition,
          resources: []
        },
        expectedRevision: 1
      },
      updateDate
    );

    expect(await draftRepository.updateIfRevision(updated, 1)).toBe(true);

    expect(await references.findByFileId(fileId)).toEqual([]);
  });

  it('rejects invalid file identifiers', async () => {
    await expect(references.findByFileId('invalid-id')).rejects.toThrow();
  });
});
