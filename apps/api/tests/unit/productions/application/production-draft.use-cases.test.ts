import type {
  CompositionDocument,
  StaticCompositionDocument,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { describe, expect, it, vi } from 'vitest';

import {
  ProductionDraftAlreadyExistsError,
  ProductionDraftNotFoundError
} from '../../../../src/productions/application/errors/production-draft.errors.js';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../../../../src/productions/application/errors/production.errors.js';

import { CreateProductionDraftUseCase } from '../../../../src/productions/application/use-cases/create-production-draft.use-case.js';
import { GetProductionDraftUseCase } from '../../../../src/productions/application/use-cases/get-production-draft.use-case.js';
import { UpdateProductionDraftUseCase } from '../../../../src/productions/application/use-cases/update-production-draft.use-case.js';

import {
  ProductionDraftContentTypeMismatchError,
  ProductionDraftRevisionConflictError,
  ProductionDraftRevisionExhaustedError
} from '../../../../src/productions/domain/production-draft.errors.js';

import { ProductionDraft } from '../../../../src/productions/domain/production-draft.js';
import type { ProductionDraftRepository } from '../../../../src/productions/domain/production-draft.repository.js';

import { Production } from '../../../../src/productions/domain/production.js';
import type { ProductionRepository } from '../../../../src/productions/domain/production.repository.js';

import type { GetProjectUseCase } from '../../../../src/projects/application/use-cases/get-project.use-case.js';
import { Project } from '../../../../src/projects/domain/project.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';
const productionId = '550e8400-e29b-41d4-a716-446655440001';
const sceneId = '550e8400-e29b-41d4-a716-446655440002';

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
      id: sceneId,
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
      id: sceneId,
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

const compositions = [reel, carousel, staticStory, animatedStory];

function createUpdatedComposition(
  composition: CompositionDocument = reel
): CompositionDocument {
  return {
    ...structuredClone(composition),
    canvas: {
      ...composition.canvas,
      backgroundColor: '#000000'
    }
  };
}

function setup(composition: CompositionDocument = reel) {
  const project = Project.create(
    { name: 'Proyecto de prueba' },
    projectId,
    initialDate
  );

  const production = Production.create(
    {
      projectId,
      name: 'Producción de prueba',
      contentType: composition.contentType
    },
    productionId,
    initialDate
  );

  const draft = ProductionDraft.create(
    { composition },
    productionId,
    initialDate
  );

  const repository = {
    insert: vi
      .fn<ProductionDraftRepository['insert']>()
      .mockResolvedValue(true),

    findByProductionId: vi
      .fn<ProductionDraftRepository['findByProductionId']>()
      .mockResolvedValue(draft),

    updateIfRevision: vi
      .fn<ProductionDraftRepository['updateIfRevision']>()
      .mockResolvedValue(true)
  };

  const productionRepository = {
    findById: vi
      .fn<ProductionRepository['findById']>()
      .mockResolvedValue(production)
  };

  const getProject = {
    execute: vi.fn<GetProjectUseCase['execute']>().mockResolvedValue(project)
  };

  const clock = vi.fn(() => new Date(updateDate));

  const create = new CreateProductionDraftUseCase(
    repository,
    productionRepository,
    getProject,
    clock
  );

  const get = new GetProductionDraftUseCase(repository);

  const update = new UpdateProductionDraftUseCase(
    repository,
    productionRepository,
    getProject,
    clock
  );

  return {
    project,
    production,
    draft,
    repository,
    productionRepository,
    getProject,
    clock,
    create,
    get,
    update
  };
}

describe.each(['create', 'update'] as const)(
  'ProductionDraft write operation: %s',
  (operation) => {
    function execute(
      context: ReturnType<typeof setup>,
      id = productionId,
      composition: CompositionDocument = reel
    ): Promise<ProductionDraft> {
      if (operation === 'create') {
        return context.create.execute(id, { composition });
      }

      return context.update.execute(id, {
        composition,
        expectedRevision: 1
      });
    }

    function expectNoWrite(context: ReturnType<typeof setup>): void {
      expect(context.repository.insert).not.toHaveBeenCalled();
      expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
    }

    it('rejects invalid production identifiers before querying', async () => {
      const context = setup();

      await expect(execute(context, 'invalid-id')).rejects.toThrow();

      expect(context.productionRepository.findById).not.toHaveBeenCalled();

      expectNoWrite(context);
    });

    it('rejects invalid compositions before querying', async () => {
      const context = setup();

      await expect(
        execute(context, productionId, {
          ...reel,
          scenes: []
        })
      ).rejects.toThrow();

      expect(context.productionRepository.findById).not.toHaveBeenCalled();

      expectNoWrite(context);
    });

    it('rejects nonexistent productions', async () => {
      const context = setup();

      context.productionRepository.findById.mockResolvedValueOnce(null);

      await expect(execute(context)).rejects.toBeInstanceOf(
        ProductionNotFoundError
      );

      expect(context.getProject.execute).not.toHaveBeenCalled();

      expectNoWrite(context);
    });

    it('rejects nonexistent associated projects', async () => {
      const context = setup();

      context.getProject.execute.mockResolvedValueOnce(null);

      await expect(execute(context)).rejects.toBeInstanceOf(
        ProductionProjectNotFoundError
      );

      expectNoWrite(context);
    });

    it('rejects archived projects', async () => {
      const context = setup();

      context.getProject.execute.mockResolvedValueOnce(
        Project.rehydrate({
          ...context.project.toSnapshot(),
          status: 'ARCHIVED'
        })
      );

      await expect(execute(context)).rejects.toBeInstanceOf(
        ProductionProjectArchivedError
      );

      expect(context.repository.findByProductionId).not.toHaveBeenCalled();

      expect(context.clock).not.toHaveBeenCalled();

      expectNoWrite(context);
    });

    it('rejects incompatible composition content types', async () => {
      const context = setup();

      await expect(
        execute(context, productionId, carousel)
      ).rejects.toBeInstanceOf(ProductionDraftContentTypeMismatchError);

      expectNoWrite(context);
    });

    it('propagates production lookup failures', async () => {
      const context = setup();
      const error = new Error('Database unavailable');

      context.productionRepository.findById.mockRejectedValueOnce(error);

      await expect(execute(context)).rejects.toBe(error);

      expectNoWrite(context);
    });

    it('propagates project lookup failures', async () => {
      const context = setup();
      const error = new Error('Database unavailable');

      context.getProject.execute.mockRejectedValueOnce(error);

      await expect(execute(context)).rejects.toBe(error);

      expectNoWrite(context);
    });
  }
);

describe('CreateProductionDraftUseCase', () => {
  it.each(compositions)(
    'creates a $contentType draft in $mode mode',
    async (composition) => {
      const context = setup(composition);

      const result = await context.create.execute(productionId, {
        composition
      });

      expect(result.toSnapshot()).toEqual({
        productionId,
        composition,
        revision: 1,
        createdAt: updateDate,
        updatedAt: updateDate
      });

      expect(
        context.productionRepository.findById
      ).toHaveBeenCalledExactlyOnceWith(productionId);

      expect(context.getProject.execute).toHaveBeenCalledExactlyOnceWith(
        projectId
      );

      expect(context.repository.insert).toHaveBeenCalledExactlyOnceWith(result);

      expect(context.repository.findByProductionId).not.toHaveBeenCalled();
    }
  );

  it('rejects duplicate drafts', async () => {
    const context = setup();

    context.repository.insert.mockResolvedValueOnce(false);

    await expect(
      context.create.execute(productionId, {
        composition: reel
      })
    ).rejects.toBeInstanceOf(ProductionDraftAlreadyExistsError);

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const context = setup();
    const error = new Error('Database unavailable');

    context.repository.insert.mockRejectedValueOnce(error);

    await expect(
      context.create.execute(productionId, {
        composition: reel
      })
    ).rejects.toBe(error);
  });

  it('generates creation timestamps by default', async () => {
    const context = setup();

    const useCase = new CreateProductionDraftUseCase(
      context.repository,
      context.productionRepository,
      context.getProject
    );

    const before = Date.now();

    const result = await useCase.execute(productionId, {
      composition: reel
    });

    const after = Date.now();
    const snapshot = result.toSnapshot();

    expect(snapshot.createdAt.getTime()).toBeGreaterThanOrEqual(before);

    expect(snapshot.createdAt.getTime()).toBeLessThanOrEqual(after);

    expect(snapshot.updatedAt).toEqual(snapshot.createdAt);
  });
});

describe('GetProductionDraftUseCase', () => {
  it('returns an existing draft', async () => {
    const context = setup();

    expect(await context.get.execute(productionId)).toBe(context.draft);

    expect(
      context.repository.findByProductionId
    ).toHaveBeenCalledExactlyOnceWith(productionId);
  });

  it('returns null for a nonexistent draft', async () => {
    const context = setup();

    context.repository.findByProductionId.mockResolvedValueOnce(null);

    expect(await context.get.execute(productionId)).toBeNull();
  });

  it('allows reading drafts without checking project write permissions', async () => {
    const context = setup();

    context.getProject.execute.mockResolvedValueOnce(
      Project.rehydrate({
        ...context.project.toSnapshot(),
        status: 'ARCHIVED'
      })
    );

    expect(await context.get.execute(productionId)).toBe(context.draft);

    expect(context.getProject.execute).not.toHaveBeenCalled();

    expect(context.repository.insert).not.toHaveBeenCalled();

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('rejects invalid production identifiers', async () => {
    const context = setup();

    await expect(context.get.execute('invalid-id')).rejects.toThrow();

    expect(context.repository.findByProductionId).not.toHaveBeenCalled();
  });

  it('propagates repository failures', async () => {
    const context = setup();
    const error = new Error('Database unavailable');

    context.repository.findByProductionId.mockRejectedValueOnce(error);

    await expect(context.get.execute(productionId)).rejects.toBe(error);
  });
});

describe('UpdateProductionDraftUseCase', () => {
  it.each(compositions)(
    'updates a $contentType draft in $mode mode',
    async (composition) => {
      const context = setup(composition);

      const updatedComposition = createUpdatedComposition(composition);

      const result = await context.update.execute(productionId, {
        composition: updatedComposition,
        expectedRevision: 1
      });

      expect(result.toSnapshot()).toEqual({
        productionId,
        composition: updatedComposition,
        revision: 2,
        createdAt: initialDate,
        updatedAt: updateDate
      });

      expect(
        context.repository.updateIfRevision
      ).toHaveBeenCalledExactlyOnceWith(result, 1);

      expect(context.draft.revision).toBe(1);
    }
  );

  it('rejects nonexistent drafts', async () => {
    const context = setup();

    context.repository.findByProductionId.mockResolvedValueOnce(null);

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 1
      })
    ).rejects.toBeInstanceOf(ProductionDraftNotFoundError);

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('rejects invalid revisions before querying', async () => {
    const context = setup();

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 0
      })
    ).rejects.toThrow();

    expect(context.productionRepository.findById).not.toHaveBeenCalled();

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('rejects stale revisions before persistence', async () => {
    const context = setup();

    const newerDraft = context.draft.update(
      {
        composition: createUpdatedComposition(),
        expectedRevision: 1
      },
      updateDate
    );

    context.repository.findByProductionId.mockResolvedValueOnce(newerDraft);

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 1
      })
    ).rejects.toBeInstanceOf(ProductionDraftRevisionConflictError);

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('rejects revisions changed concurrently during persistence', async () => {
    const context = setup();

    context.repository.updateIfRevision.mockResolvedValueOnce(false);

    await expect(
      context.update.execute(productionId, {
        composition: createUpdatedComposition(),
        expectedRevision: 1
      })
    ).rejects.toBeInstanceOf(ProductionDraftRevisionConflictError);

    expect(context.repository.updateIfRevision).toHaveBeenCalledTimes(1);
  });

  it('rejects updates beyond the maximum revision', async () => {
    const context = setup();

    context.repository.findByProductionId.mockResolvedValueOnce(
      ProductionDraft.rehydrate({
        ...context.draft.toSnapshot(),
        revision: 2147483647
      })
    );

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 2147483647
      })
    ).rejects.toBeInstanceOf(ProductionDraftRevisionExhaustedError);

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('allows stories to change their composition mode', async () => {
    const context = setup(staticStory);

    const result = await context.update.execute(productionId, {
      composition: animatedStory,
      expectedRevision: 1
    });

    expect(result.toSnapshot().composition).toEqual(animatedStory);

    expect(result.revision).toBe(2);

    expect(context.repository.updateIfRevision).toHaveBeenCalledExactlyOnceWith(
      result,
      1
    );
  });

  it('propagates draft lookup failures', async () => {
    const context = setup();
    const error = new Error('Database unavailable');

    context.repository.findByProductionId.mockRejectedValueOnce(error);

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 1
      })
    ).rejects.toBe(error);

    expect(context.repository.updateIfRevision).not.toHaveBeenCalled();
  });

  it('propagates persistence failures', async () => {
    const context = setup();
    const error = new Error('Database unavailable');

    context.repository.updateIfRevision.mockRejectedValueOnce(error);

    await expect(
      context.update.execute(productionId, {
        composition: reel,
        expectedRevision: 1
      })
    ).rejects.toBe(error);
  });
});
