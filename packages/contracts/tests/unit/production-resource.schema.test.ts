import { describe, expect, it } from 'vitest';

import {
  addProductionResourcesSchema,
  productionResourceSelectionSchema
} from '../../src/resources/production-resource.schema.js';

const firstId = '550e8400-e29b-41d4-a716-446655440001';
const secondId = '550e8400-e29b-41d4-a716-446655440002';

describe('addProductionResourcesSchema', () => {
  it('accepts a single resource', () => {
    expect(
      addProductionResourcesSchema.parse({
        assetIds: [firstId]
      })
    ).toEqual({
      assetIds: [firstId]
    });
  });

  it('accepts multiple resources', () => {
    expect(
      addProductionResourcesSchema.parse({
        assetIds: [firstId, secondId]
      })
    ).toEqual({
      assetIds: [firstId, secondId]
    });
  });

  it('accepts repeated identifiers for idempotent operations', () => {
    expect(
      addProductionResourcesSchema.safeParse({
        assetIds: [firstId, firstId]
      }).success
    ).toBe(true);
  });

  it.each([
    {},
    { assetIds: [] },
    { assetIds: null },
    { assetIds: firstId },
    { assetIds: ['invalid'] },
    { assetIds: [firstId, 'invalid'] },
    { assetIds: [firstId], unexpected: true },
    { assetIds: [123] }
  ])('rejects invalid input %#', (input) => {
    expect(addProductionResourcesSchema.safeParse(input).success).toBe(false);
  });
});

describe('productionResourceSelectionSchema', () => {
  it('accepts an empty selection', () => {
    expect(
      productionResourceSelectionSchema.parse({
        assetIds: []
      })
    ).toEqual({
      assetIds: []
    });
  });

  it('accepts selected resource identifiers', () => {
    expect(
      productionResourceSelectionSchema.parse({
        assetIds: [firstId, secondId]
      })
    ).toEqual({
      assetIds: [firstId, secondId]
    });
  });

  it.each([
    {},
    { assetIds: null },
    { assetIds: firstId },
    { assetIds: ['invalid'] },
    { assetIds: [], unexpected: true }
  ])('rejects invalid selection %#', (input) => {
    expect(productionResourceSelectionSchema.safeParse(input).success).toBe(
      false
    );
  });
});
