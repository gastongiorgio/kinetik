import { describe, expect, it } from 'vitest';

import {
  createProductionDraftSchema,
  generateProductionSchema,
  productionVersionSchema,
  renderJobStatusSchema,
  renderJobSchema,
  canTransitionRenderJob,
  productionDraftRevisionSchema,
  productionDraftSchema,
  updateProductionDraftSchema,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '../../src/index.js';

const productionId = '550e8400-e29b-41d4-a716-446655440001';
const elementId = '550e8400-e29b-41d4-a716-446655440002';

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
      id: elementId,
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

describe('production render contracts', () => {
  const createdAt = '2026-12-28T12:00:00.000Z';
  const startedAt = '2026-12-28T12:00:01.000Z';
  const finishedAt = '2026-12-28T12:00:02.000Z';
  const version = {
    id: elementId,
    productionId,
    versionNumber: 1,
    draftRevision: 8,
    composition: reel,
    hash: 'a'.repeat(64),
    createdAt
  };
  const pending = {
    id: '550e8400-e29b-41d4-a716-446655440003',
    versionId: version.id,
    productionId,
    status: 'PENDING',
    createdAt,
    startedAt: null,
    finishedAt: null,
    progress: 0,
    cancellationRequestedAt: null,
    errorCode: null
  };
  const running = { ...pending, status: 'RUNNING', startedAt, progress: 42 };
  it('accepts only the requested saved revision', () => {
    expect(generateProductionSchema.parse({ expectedRevision: 8 })).toEqual({
      expectedRevision: 8
    });
    for (const input of [
      {},
      { expectedRevision: 0 },
      { expectedRevision: 8, composition: reel }
    ]) {
      expect(generateProductionSchema.safeParse(input).success).toBe(false);
    }
  });
  it('validates the full document separately from its version number', () => {
    const parsed = productionVersionSchema.parse(version);
    expect(parsed).toEqual(version);
    expect(parsed.composition.canvas).not.toBe(reel.canvas);
    for (const patch of [
      { versionNumber: 0 },
      { draftRevision: -1 },
      { hash: 'bad' },
      { composition: {} }
    ]) {
      expect(
        productionVersionSchema.safeParse({ ...version, ...patch }).success
      ).toBe(false);
    }
  });
  it('matches the documented transition graph and never reopens a terminal job', () => {
    for (const from of renderJobStatusSchema.options) {
      for (const to of renderJobStatusSchema.options) {
        const allowed =
          from === 'PENDING'
            ? ['RUNNING', 'CANCELLED', 'INTERRUPTED']
            : from === 'RUNNING'
              ? ['FAILED', 'COMPLETED', 'CANCELLED', 'INTERRUPTED']
              : [];
        expect(canTransitionRenderJob(from, to)).toBe(allowed.includes(to));
      }
    }
  });
  it('distinguishes pending cancellation, unconfirmed shutdown and terminal outcomes', () => {
    for (const job of [
      pending,
      running,
      { ...running, progress: null },
      {
        ...pending,
        status: 'CANCELLED',
        cancellationRequestedAt: createdAt,
        finishedAt
      },
      {
        ...running,
        cancellationRequestedAt: startedAt,
        errorCode: 'STOP_UNCONFIRMED'
      },
      {
        ...running,
        status: 'CANCELLED',
        cancellationRequestedAt: startedAt,
        finishedAt
      },
      { ...running, status: 'COMPLETED', progress: 100, finishedAt },
      { ...running, status: 'FAILED', errorCode: 'ENGINE_FAILURE', finishedAt },
      { ...pending, status: 'INTERRUPTED', errorCode: 'RESTART', finishedAt },
      { ...running, status: 'INTERRUPTED', errorCode: 'RESTART', finishedAt }
    ])
      expect(renderJobSchema.parse(job)).toEqual(job);
  });
  it('rejects impossible progress, outcomes, dates and private error details', () => {
    for (const job of [
      { ...pending, progress: 1 },
      { ...running, progress: -1 },
      { ...running, progress: 100 },
      { ...running, finishedAt },
      { ...running, startedAt, cancellationRequestedAt: createdAt },
      { ...running, status: 'CANCELLED', finishedAt },
      { ...running, status: 'COMPLETED', finishedAt },
      { ...running, status: 'FAILED', finishedAt },
      { ...running, status: 'FAILED', finishedAt, errorCode: '/private/file' },
      {
        ...running,
        status: 'INTERRUPTED',
        finishedAt: createdAt,
        errorCode: 'RESTART'
      },
      { ...running, status: 'CANCELLING' },
      { ...running, internalPath: 'private' }
    ])
      expect(renderJobSchema.safeParse(job).success).toBe(false);
  });
});

const carousel: StaticCompositionDocument = {
  schemaVersion: 1,
  contentType: 'CAROUSEL',
  mode: 'STATIC',
  canvas: {
    width: 1080,
    height: 1350,
    backgroundColor: '#FFFFFF'
  },
  safeArea: reel.safeArea,
  resources: [],
  pages: [
    {
      id: elementId,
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

const validDraft = {
  productionId,
  composition: reel,
  revision: 1,
  createdAt: '2026-12-08T12:00:00.000Z',
  updatedAt: '2026-12-08T12:00:00.000Z'
};

describe('productionDraftRevisionSchema', () => {
  it.each([1, 2, 100, 2147483647])('accepts revision %s', (revision) => {
    expect(productionDraftRevisionSchema.parse(revision)).toBe(revision);
  });

  it.each([0, -1, 1.5, 2147483648, '1', null, undefined, NaN, Infinity])(
    'rejects invalid revision %s',
    (revision) => {
      expect(productionDraftRevisionSchema.safeParse(revision).success).toBe(
        false
      );
    }
  );
});

describe('createProductionDraftSchema', () => {
  it.each(compositions)('accepts $contentType in $mode mode', (composition) => {
    expect(createProductionDraftSchema.parse({ composition })).toEqual({
      composition
    });
  });

  it('rejects missing compositions', () => {
    expect(createProductionDraftSchema.safeParse({}).success).toBe(false);
  });

  it.each([
    null,
    {},
    { ...reel, schemaVersion: 2 },
    { ...reel, scenes: [] },
    { ...carousel, pages: [] }
  ])('rejects invalid compositions %#', (composition) => {
    expect(
      createProductionDraftSchema.safeParse({
        composition
      }).success
    ).toBe(false);
  });

  it.each([
    { productionId },
    { revision: 1 },
    { expectedRevision: 1 },
    { createdAt: validDraft.createdAt },
    { updatedAt: validDraft.updatedAt },
    { unknown: true }
  ])('rejects additional properties %#', (properties) => {
    expect(
      createProductionDraftSchema.safeParse({
        composition: reel,
        ...properties
      }).success
    ).toBe(false);
  });
});

describe('updateProductionDraftSchema', () => {
  it.each(compositions)('accepts $contentType in $mode mode', (composition) => {
    const input = {
      composition,
      expectedRevision: 2
    };

    expect(updateProductionDraftSchema.parse(input)).toEqual(input);
  });

  it('rejects missing expected revisions', () => {
    expect(
      updateProductionDraftSchema.safeParse({
        composition: reel
      }).success
    ).toBe(false);
  });

  it('rejects missing compositions', () => {
    expect(
      updateProductionDraftSchema.safeParse({
        expectedRevision: 1
      }).success
    ).toBe(false);
  });

  it.each([0, -1, 1.5, '1', 2147483648])(
    'rejects invalid expected revision %s',
    (expectedRevision) => {
      expect(
        updateProductionDraftSchema.safeParse({
          composition: reel,
          expectedRevision
        }).success
      ).toBe(false);
    }
  );

  it('rejects invalid composition documents', () => {
    expect(
      updateProductionDraftSchema.safeParse({
        composition: {
          ...reel,
          scenes: []
        },
        expectedRevision: 1
      }).success
    ).toBe(false);
  });

  it.each([
    { productionId },
    { revision: 2 },
    { createdAt: validDraft.createdAt },
    { updatedAt: validDraft.updatedAt },
    { unknown: true }
  ])('rejects additional properties %#', (properties) => {
    expect(
      updateProductionDraftSchema.safeParse({
        composition: reel,
        expectedRevision: 1,
        ...properties
      }).success
    ).toBe(false);
  });
});

describe('productionDraftSchema', () => {
  it.each(compositions)('accepts $contentType in $mode mode', (composition) => {
    const draft = {
      ...validDraft,
      composition
    };

    expect(productionDraftSchema.parse(draft)).toEqual(draft);
  });

  it('preserves the draft through JSON serialization', () => {
    const restored: unknown = JSON.parse(JSON.stringify(validDraft));

    expect(productionDraftSchema.parse(restored)).toEqual(validDraft);
  });

  it.each([
    { productionId: 'invalid-id' },
    { productionId: undefined },
    { composition: undefined },
    { composition: {} },
    { revision: 0 },
    { revision: 1.5 },
    { revision: undefined },
    { createdAt: 'invalid-date' },
    { createdAt: undefined },
    { updatedAt: 'invalid-date' },
    { updatedAt: undefined },
    { expectedRevision: 1 },
    { unknown: true }
  ])('rejects invalid draft representations %#', (properties) => {
    expect(
      productionDraftSchema.safeParse({
        ...validDraft,
        ...properties
      }).success
    ).toBe(false);
  });
});
