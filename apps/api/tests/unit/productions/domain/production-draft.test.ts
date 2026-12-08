import { describe, expect, it } from 'vitest';

import type {
  StaticCompositionDocument,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import {
  ProductionDraft,
  type ProductionDraftSnapshot
} from '../../../../src/productions/domain/production-draft.js';

import {
  ProductionDraftContentTypeMismatchError,
  ProductionDraftRevisionConflictError,
  ProductionDraftRevisionExhaustedError
} from '../../../../src/productions/domain/production-draft.errors.js';

const productionId = '550e8400-e29b-41d4-a716-446655440001';
const sceneId = '550e8400-e29b-41d4-a716-446655440002';

const creationDate = new Date('2026-12-08T10:00:00.000Z');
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

function createValidDraft(): ProductionDraft {
  return ProductionDraft.create(
    {
      composition: reel
    },
    productionId,
    creationDate
  );
}

function createValidSnapshot(): ProductionDraftSnapshot {
  return {
    productionId,
    composition: structuredClone(reel),
    revision: 1,
    createdAt: new Date(creationDate),
    updatedAt: new Date(creationDate)
  };
}

function createUpdatedComposition(): TemporalCompositionDocument {
  return {
    ...structuredClone(reel),
    canvas: {
      ...reel.canvas,
      backgroundColor: '#000000'
    }
  };
}

describe('ProductionDraft.create', () => {
  it.each([reel, carousel, staticStory, animatedStory])(
    'creates a $contentType draft in $mode mode',
    (composition) => {
      const draft = ProductionDraft.create(
        { composition },
        productionId,
        creationDate
      );

      expect(draft.toSnapshot()).toEqual({
        productionId,
        composition,
        revision: 1,
        createdAt: creationDate,
        updatedAt: creationDate
      });
    }
  );

  it('exposes the associated production identifier', () => {
    expect(createValidDraft().productionId).toBe(productionId);
  });

  it('starts at revision one', () => {
    expect(createValidDraft().revision).toBe(1);
  });

  it('rejects invalid production identifiers', () => {
    expect(() =>
      ProductionDraft.create({ composition: reel }, 'invalid-id', creationDate)
    ).toThrow();
  });

  it('rejects invalid compositions', () => {
    expect(() =>
      ProductionDraft.create(
        {
          composition: {
            ...reel,
            scenes: []
          }
        },
        productionId,
        creationDate
      )
    ).toThrow();
  });

  it('rejects invalid creation dates', () => {
    expect(() =>
      ProductionDraft.create(
        { composition: reel },
        productionId,
        new Date('invalid-date')
      )
    ).toThrow();
  });

  it('does not retain references to the supplied composition', () => {
    const composition = structuredClone(reel);

    const draft = ProductionDraft.create(
      { composition },
      productionId,
      creationDate
    );

    composition.canvas.width = 720;
    composition.scenes[0].name = 'Modified externally';

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('does not retain references to the supplied date', () => {
    const now = new Date(creationDate);

    const draft = ProductionDraft.create(
      { composition: reel },
      productionId,
      now
    );

    now.setUTCFullYear(2030);

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });
});

describe('ProductionDraft.rehydrate', () => {
  it('restores a valid draft snapshot', () => {
    const snapshot = createValidSnapshot();

    expect(ProductionDraft.rehydrate(snapshot).toSnapshot()).toEqual(snapshot);
  });

  it('preserves the persisted revision', () => {
    const draft = ProductionDraft.rehydrate({
      ...createValidSnapshot(),
      revision: 15,
      updatedAt: updateDate
    });

    expect(draft.revision).toBe(15);
  });

  it.each([0, -1, 1.5, 2147483648])(
    'rejects invalid revision %s',
    (revision) => {
      expect(() =>
        ProductionDraft.rehydrate({
          ...createValidSnapshot(),
          revision
        })
      ).toThrow();
    }
  );

  it('rejects invalid production identifiers', () => {
    expect(() =>
      ProductionDraft.rehydrate({
        ...createValidSnapshot(),
        productionId: 'invalid-id'
      })
    ).toThrow();
  });

  it('rejects invalid compositions', () => {
    expect(() =>
      ProductionDraft.rehydrate({
        ...createValidSnapshot(),
        composition: {
          ...reel,
          scenes: []
        }
      })
    ).toThrow();
  });

  it('rejects invalid creation dates', () => {
    expect(() =>
      ProductionDraft.rehydrate({
        ...createValidSnapshot(),
        createdAt: new Date('invalid-date')
      })
    ).toThrow();
  });

  it('rejects invalid update dates', () => {
    expect(() =>
      ProductionDraft.rehydrate({
        ...createValidSnapshot(),
        updatedAt: new Date('invalid-date')
      })
    ).toThrow();
  });

  it('rejects update dates preceding the creation date', () => {
    expect(() =>
      ProductionDraft.rehydrate({
        ...createValidSnapshot(),
        createdAt: updateDate,
        updatedAt: creationDate
      })
    ).toThrow('Production draft update date cannot precede its creation date');
  });

  it('does not retain references to the supplied snapshot', () => {
    const snapshot = createValidSnapshot();
    const draft = ProductionDraft.rehydrate(snapshot);

    snapshot.composition.canvas.width = 720;
    snapshot.revision = 99;
    snapshot.createdAt.setUTCFullYear(2030);
    snapshot.updatedAt.setUTCFullYear(2030);

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });
});

describe('ProductionDraft.update', () => {
  it('updates the composition and increments the revision', () => {
    const composition = createUpdatedComposition();

    const draft = createValidDraft().update(
      {
        composition,
        expectedRevision: 1
      },
      updateDate
    );

    expect(draft.toSnapshot()).toEqual({
      ...createValidSnapshot(),
      composition,
      revision: 2,
      updatedAt: updateDate
    });
  });

  it('preserves the original draft', () => {
    const draft = createValidDraft();

    const updated = draft.update(
      {
        composition: createUpdatedComposition(),
        expectedRevision: 1
      },
      updateDate
    );

    expect(updated).not.toBe(draft);
    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('increments revisions across consecutive updates', () => {
    const draft = createValidDraft()
      .update(
        {
          composition: createUpdatedComposition(),
          expectedRevision: 1
        },
        updateDate
      )
      .update(
        {
          composition: reel,
          expectedRevision: 2
        },
        updateDate
      );

    expect(draft.revision).toBe(3);
  });

  it('increments the revision even when the composition is unchanged', () => {
    const draft = createValidDraft().update(
      {
        composition: reel,
        expectedRevision: 1
      },
      updateDate
    );

    expect(draft.revision).toBe(2);
  });

  it('rejects stale revisions', () => {
    const draft = createValidDraft().update(
      {
        composition: createUpdatedComposition(),
        expectedRevision: 1
      },
      updateDate
    );

    expect(() =>
      draft.update(
        {
          composition: reel,
          expectedRevision: 1
        },
        updateDate
      )
    ).toThrow(ProductionDraftRevisionConflictError);
  });

  it('rejects revisions greater than the current revision', () => {
    expect(() =>
      createValidDraft().update(
        {
          composition: reel,
          expectedRevision: 2
        },
        updateDate
      )
    ).toThrow(ProductionDraftRevisionConflictError);
  });

  it('rejects invalid expected revisions', () => {
    expect(() =>
      createValidDraft().update(
        {
          composition: reel,
          expectedRevision: 0
        },
        updateDate
      )
    ).toThrow();
  });

  it('rejects changes to the content type', () => {
    expect(() =>
      createValidDraft().update(
        {
          composition: carousel,
          expectedRevision: 1
        },
        updateDate
      )
    ).toThrow(ProductionDraftContentTypeMismatchError);
  });

  it('allows stories to change their composition mode', () => {
    const draft = ProductionDraft.create(
      { composition: staticStory },
      productionId,
      creationDate
    );

    const updated = draft.update(
      {
        composition: animatedStory,
        expectedRevision: 1
      },
      updateDate
    );

    expect(updated.toSnapshot().composition).toEqual(animatedStory);
    expect(updated.revision).toBe(2);
  });

  it('rejects invalid composition documents', () => {
    expect(() =>
      createValidDraft().update(
        {
          composition: {
            ...reel,
            scenes: []
          },
          expectedRevision: 1
        },
        updateDate
      )
    ).toThrow();
  });

  it('rejects invalid update dates', () => {
    expect(() =>
      createValidDraft().update(
        {
          composition: reel,
          expectedRevision: 1
        },
        new Date('invalid-date')
      )
    ).toThrow('Production draft update date must be valid');
  });

  it('rejects dates preceding the previous update date', () => {
    const draft = createValidDraft().update(
      {
        composition: reel,
        expectedRevision: 1
      },
      updateDate
    );

    expect(() =>
      draft.update(
        {
          composition: reel,
          expectedRevision: 2
        },
        creationDate
      )
    ).toThrow(
      'Production draft update date cannot precede its previous update date'
    );
  });

  it('accepts an update at the same timestamp', () => {
    const draft = createValidDraft().update(
      {
        composition: reel,
        expectedRevision: 1
      },
      creationDate
    );

    expect(draft.revision).toBe(2);
    expect(draft.toSnapshot().updatedAt).toEqual(creationDate);
  });

  it('allows an update reaching the maximum revision', () => {
    const draft = ProductionDraft.rehydrate({
      ...createValidSnapshot(),
      revision: 2147483646
    });

    const updated = draft.update(
      {
        composition: reel,
        expectedRevision: 2147483646
      },
      updateDate
    );

    expect(updated.revision).toBe(2147483647);
  });

  it('rejects updates exceeding the maximum revision', () => {
    const draft = ProductionDraft.rehydrate({
      ...createValidSnapshot(),
      revision: 2147483647
    });

    expect(() =>
      draft.update(
        {
          composition: reel,
          expectedRevision: 2147483647
        },
        updateDate
      )
    ).toThrow(ProductionDraftRevisionExhaustedError);
  });

  it('does not retain references to supplied update values', () => {
    const composition = createUpdatedComposition();
    const now = new Date(updateDate);

    const draft = createValidDraft().update(
      {
        composition,
        expectedRevision: 1
      },
      now
    );

    composition.canvas.backgroundColor = '#FF0000';
    now.setUTCFullYear(2030);

    expect(draft.toSnapshot().composition).toEqual(createUpdatedComposition());

    expect(draft.toSnapshot().updatedAt).toEqual(updateDate);
  });
});

describe('ProductionDraft.toSnapshot', () => {
  it('returns an independent composition', () => {
    const draft = createValidDraft();
    const snapshot = draft.toSnapshot();

    snapshot.composition.canvas.width = 720;
    snapshot.composition.resources.push({
      id: sceneId,
      assetFileId: null,
      name: 'External image',
      mediaType: 'IMAGE',
      checksum: 'ab'.repeat(32)
    });

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('returns independent date objects', () => {
    const draft = createValidDraft();
    const snapshot = draft.toSnapshot();

    snapshot.createdAt.setUTCFullYear(2030);
    snapshot.updatedAt.setUTCFullYear(2030);

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('returns independent snapshot metadata', () => {
    const draft = createValidDraft();
    const snapshot = draft.toSnapshot();

    snapshot.productionId = sceneId;
    snapshot.revision = 99;

    expect(draft.toSnapshot()).toEqual(createValidSnapshot());
  });
});
