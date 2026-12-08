import { describe, expect, it } from 'vitest';

import {
  createProductionDraftSchema,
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
