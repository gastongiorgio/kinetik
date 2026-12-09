import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import type {
  CompositionDocument,
  StaticCompositionDocument,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { DataSource } from 'typeorm';

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../../../src/app.module.js';

import { ProductionDraft } from '../../../src/productions/domain/production-draft.js';

import { Production } from '../../../src/productions/domain/production.js';

import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';

import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { TypeOrmProductionDraftRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production-draft.repository.js';

import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';

import { Project } from '../../../src/projects/domain/project.js';

import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

describe('TypeOrmProductionDraftRepository (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  let repository: TypeOrmProductionDraftRepository;
  let productionRepository: TypeOrmProductionRepository;
  let projectRepository: TypeOrmProjectRepository;

  let verifiedTestDatabase = false;

  const createdProductionIds = new Set<string>();
  const createdProjectIds = new Set<string>();

  const initialDate = new Date('2026-12-08T10:00:00.000Z');
  const updateDate = new Date('2026-12-08T10:15:00.000Z');

  const reel: TemporalCompositionDocument = {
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
    timing: {
      fps: 30
    },
    resources: [],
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

  const carousel: StaticCompositionDocument = {
    schemaVersion: 1,
    contentType: 'CAROUSEL',
    mode: 'STATIC',
    canvas: {
      ...reel.canvas,
      height: 1350
    },
    safeArea: reel.safeArea,
    resources: [],
    pages: [
      {
        id: randomUUID(),
        name: 'Página inicial',
        layers: []
      }
    ],
    output: {
      format: 'PNG'
    }
  };

  const staticStory: StaticCompositionDocument = {
    ...carousel,
    contentType: 'STORY'
  };

  const animatedStory: TemporalCompositionDocument = {
    ...reel,
    contentType: 'STORY'
  };

  async function createProduction(
    composition: CompositionDocument = reel
  ): Promise<Production> {
    const projectId = randomUUID();
    const productionId = randomUUID();

    createdProjectIds.add(projectId);
    createdProductionIds.add(productionId);

    const project = Project.create(
      { name: 'Proyecto de borradores' },
      projectId,
      initialDate
    );

    await projectRepository.insert(project);

    const production = Production.create(
      {
        projectId,
        name: 'Producción de prueba',
        contentType: composition.contentType
      },
      productionId,
      initialDate
    );

    await productionRepository.insert(production);

    return production;
  }

  async function createDraft(
    composition: CompositionDocument = reel
  ): Promise<ProductionDraft> {
    const production = await createProduction(composition);

    return ProductionDraft.create({ composition }, production.id, initialDate);
  }

  function updateDraft(
    draft: ProductionDraft,
    backgroundColor: string
  ): ProductionDraft {
    const snapshot = draft.toSnapshot();

    return draft.update(
      {
        composition: {
          ...snapshot.composition,
          canvas: {
            ...snapshot.composition.canvas,
            backgroundColor
          }
        },
        expectedRevision: snapshot.revision
      },
      updateDate
    );
  }

  async function insertRawDraft(
    productionId: string,
    composition: unknown = reel,
    revision = 1,
    createdAt = initialDate,
    updatedAt = initialDate
  ): Promise<void> {
    await dataSource.query(
      `INSERT INTO production_drafts (
        production_id,
        composition,
        revision,
        created_at,
        updated_at
      )
      VALUES ($1, $2::jsonb, $3, $4, $5)`,
      [
        productionId,
        JSON.stringify(composition),
        revision,
        createdAt,
        updatedAt
      ]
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

    repository = new TypeOrmProductionDraftRepository(
      dataSource.getRepository(ProductionDraftEntity)
    );

    productionRepository = new TypeOrmProductionRepository(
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
        .getRepository(ProductionDraftEntity)
        .delete([...createdProductionIds]);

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

  it.each([reel, carousel, staticStory, animatedStory])(
    'persists and retrieves $contentType in $mode mode',
    async (composition) => {
      const draft = await createDraft(composition);

      expect(await repository.insert(draft)).toBe(true);

      const result = await repository.findByProductionId(draft.productionId);

      expect(result?.toSnapshot()).toEqual(draft.toSnapshot());
    }
  );

  it('returns null for a nonexistent draft', async () => {
    expect(await repository.findByProductionId(randomUUID())).toBeNull();
  });

  it('returns null when the production has no draft', async () => {
    const production = await createProduction();

    expect(await repository.findByProductionId(production.id)).toBeNull();
  });

  it('rejects duplicate drafts without replacing data', async () => {
    const draft = await createDraft();

    const duplicate = ProductionDraft.create(
      {
        composition: {
          ...reel,
          canvas: {
            ...reel.canvas,
            backgroundColor: '#000000'
          }
        }
      },
      draft.productionId,
      updateDate
    );

    expect(await repository.insert(draft)).toBe(true);
    expect(await repository.insert(duplicate)).toBe(false);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });

  it('allows only one concurrent insert for a production', async () => {
    const first = await createDraft();

    const second = ProductionDraft.create(
      {
        composition: {
          ...reel,
          canvas: {
            ...reel.canvas,
            backgroundColor: '#000000'
          }
        }
      },
      first.productionId,
      initialDate
    );

    const results = await Promise.all([
      repository.insert(first),
      repository.insert(second)
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);

    const winner = results[0] ? first : second;

    const stored = await repository.findByProductionId(first.productionId);

    expect(stored?.toSnapshot()).toEqual(winner.toSnapshot());
  });

  it('rejects inserting a draft with a revision other than one', async () => {
    const draft = await createDraft();
    const updated = updateDraft(draft, '#000000');

    await expect(repository.insert(updated)).rejects.toThrow(
      'A new production draft must start at revision one'
    );

    expect(await repository.findByProductionId(draft.productionId)).toBeNull();
  });

  it('rejects drafts associated with nonexistent productions', async () => {
    const draft = ProductionDraft.create(
      { composition: reel },
      randomUUID(),
      initialDate
    );

    await expect(repository.insert(draft)).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });
  });

  it('updates a draft when the expected revision matches', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const updated = updateDraft(draft, '#000000');

    expect(await repository.updateIfRevision(updated, 1)).toBe(true);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(updated.toSnapshot());

    expect(stored?.revision).toBe(2);
  });

  it('rejects stale revisions without replacing the saved composition', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(draft, '#FF0000');

    expect(await repository.updateIfRevision(first, 1)).toBe(true);

    expect(await repository.updateIfRevision(second, 1)).toBe(false);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(first.toSnapshot());
  });

  it('allows only one concurrent update of the same revision', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(draft, '#FF0000');

    const results = await Promise.all([
      repository.updateIfRevision(first, 1),
      repository.updateIfRevision(second, 1)
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);

    const winner = results[0] ? first : second;

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.revision).toBe(2);

    expect(stored?.toSnapshot()).toEqual(winner.toSnapshot());
  });

  it('supports consecutive updates with matching revisions', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(first, '#FF0000');

    expect(await repository.updateIfRevision(first, 1)).toBe(true);

    expect(await repository.updateIfRevision(second, 2)).toBe(true);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.revision).toBe(3);

    expect(stored?.toSnapshot()).toEqual(second.toSnapshot());
  });

  it('returns false when updating a nonexistent draft', async () => {
    const draft = await createDraft();
    const updated = updateDraft(draft, '#000000');

    expect(await repository.updateIfRevision(updated, 1)).toBe(false);
  });

  it('rejects an inconsistent next revision', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const updated = updateDraft(draft, '#000000');

    await expect(repository.updateIfRevision(updated, 2)).rejects.toThrow(
      'The updated draft revision must follow the expected revision'
    );

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });

  it('rejects deletion of productions with an associated draft', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    await expect(
      dataSource.getRepository(ProductionEntity).delete(draft.productionId)
    ).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });

    expect(
      await repository.findByProductionId(draft.productionId)
    ).not.toBeNull();
  });

  it.each([0, -1])(
    'rejects revision %s at database level',
    async (revision) => {
      const production = await createProduction();

      await expect(
        insertRawDraft(production.id, reel, revision)
      ).rejects.toMatchObject({
        driverError: {
          code: '23514'
        }
      });
    }
  );

  it.each([null, [], 'invalid', 42])(
    'rejects non-object compositions at database level %#',
    async (composition) => {
      const production = await createProduction();

      await expect(
        insertRawDraft(production.id, composition)
      ).rejects.toMatchObject({
        driverError: {
          code: '23514'
        }
      });
    }
  );

  it('rejects inconsistent dates at database level', async () => {
    const production = await createProduction();

    await expect(
      insertRawDraft(production.id, reel, 1, updateDate, initialDate)
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });
  });

  it('rejects structurally invalid persisted documents when rehydrating', async () => {
    const production = await createProduction();

    await insertRawDraft(production.id, {});

    await expect(
      repository.findByProductionId(production.id)
    ).rejects.toThrow();
  });

  it('preserves drafts when their project becomes archived', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const production = await productionRepository.findById(draft.productionId);

    if (!production) {
      throw new Error('Test production was not found');
    }

    await dataSource.getRepository(ProjectEntity).update(
      {
        id: production.toSnapshot().projectId
      },
      {
        status: 'ARCHIVED',
        updatedAt: updateDate
      }
    );

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });
});
