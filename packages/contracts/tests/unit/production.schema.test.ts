import { describe, expect, it } from 'vitest';

import {
  contentTypeSchema,
  createProductionSchema,
  productionListSchema,
  productionQuerySchema,
  productionSchema,
  updateProductionSchema
} from '../../src/index.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const validInput = {
  projectId,
  name: 'Producción de prueba',
  contentType: 'REEL'
};

const validProduction = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  ...validInput,
  createdAt: '2026-12-08T12:00:00.000Z',
  updatedAt: '2026-12-08T12:00:00.000Z'
};

describe('contentTypeSchema', () => {
  it.each(['REEL', 'STORY', 'CAROUSEL'])(
    'accepts the %s content type',
    (contentType) => {
      expect(contentTypeSchema.parse(contentType)).toBe(contentType);
    }
  );

  it.each(['VIDEO', 'IMAGE', 'UNKNOWN', 'reel', ''])(
    'rejects the unsupported content type %s',
    (contentType) => {
      expect(contentTypeSchema.safeParse(contentType).success).toBe(false);
    }
  );
});

describe('createProductionSchema', () => {
  it.each(['REEL', 'STORY', 'CAROUSEL'])(
    'accepts a production of type %s',
    (contentType) => {
      const input = {
        ...validInput,
        contentType
      };

      expect(createProductionSchema.parse(input)).toEqual(input);
    }
  );

  it('trims the production name', () => {
    expect(
      createProductionSchema.parse({
        ...validInput,
        name: ' Producción de prueba '
      })
    ).toEqual(validInput);
  });

  it('accepts a name at the maximum length', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        name: 'a'.repeat(120)
      }).success
    ).toBe(true);
  });

  it('rejects missing names', () => {
    expect(
      createProductionSchema.safeParse({
        projectId,
        contentType: 'REEL'
      }).success
    ).toBe(false);
  });

  it('rejects blank names', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        name: '   '
      }).success
    ).toBe(false);
  });

  it('rejects names exceeding the maximum length', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        name: 'a'.repeat(121)
      }).success
    ).toBe(false);
  });

  it('rejects missing project identifiers', () => {
    expect(
      createProductionSchema.safeParse({
        name: validInput.name,
        contentType: validInput.contentType
      }).success
    ).toBe(false);
  });

  it('rejects invalid project identifiers', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        projectId: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects missing content types', () => {
    expect(
      createProductionSchema.safeParse({
        projectId,
        name: validInput.name
      }).success
    ).toBe(false);
  });

  it('rejects unsupported content types', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        contentType: 'UNKNOWN'
      }).success
    ).toBe(false);
  });

  it('rejects server-managed properties', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        id: validProduction.id
      }).success
    ).toBe(false);
  });

  it('rejects unknown properties', () => {
    expect(
      createProductionSchema.safeParse({
        ...validInput,
        composition: {}
      }).success
    ).toBe(false);
  });
});

describe('updateProductionSchema', () => {
  it('accepts a production name', () => {
    expect(
      updateProductionSchema.parse({
        name: 'Nuevo nombre'
      })
    ).toEqual({
      name: 'Nuevo nombre'
    });
  });

  it('trims the production name', () => {
    expect(
      updateProductionSchema.parse({
        name: ' Nuevo nombre '
      })
    ).toEqual({
      name: 'Nuevo nombre'
    });
  });

  it('rejects empty update requests', () => {
    expect(updateProductionSchema.safeParse({}).success).toBe(false);
  });

  it('rejects blank names', () => {
    expect(
      updateProductionSchema.safeParse({
        name: '   '
      }).success
    ).toBe(false);
  });

  it('rejects names exceeding the maximum length', () => {
    expect(
      updateProductionSchema.safeParse({
        name: 'a'.repeat(121)
      }).success
    ).toBe(false);
  });

  it('rejects changes to the associated project', () => {
    expect(
      updateProductionSchema.safeParse({
        name: 'Nuevo nombre',
        projectId
      }).success
    ).toBe(false);
  });

  it('rejects changes to the content type', () => {
    expect(
      updateProductionSchema.safeParse({
        name: 'Nuevo nombre',
        contentType: 'STORY'
      }).success
    ).toBe(false);
  });

  it('rejects server-managed properties', () => {
    expect(
      updateProductionSchema.safeParse({
        name: 'Nuevo nombre',
        updatedAt: validProduction.updatedAt
      }).success
    ).toBe(false);
  });
});

describe('productionSchema', () => {
  it.each(['REEL', 'STORY', 'CAROUSEL'])(
    'accepts a valid %s production',
    (contentType) => {
      const production = {
        ...validProduction,
        contentType
      };

      expect(productionSchema.parse(production)).toEqual(production);
    }
  );

  it('rejects invalid production identifiers', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        id: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects invalid project identifiers', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        projectId: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects unsupported content types', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        contentType: 'UNKNOWN'
      }).success
    ).toBe(false);
  });

  it('rejects invalid creation timestamps', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        createdAt: 'invalid-date'
      }).success
    ).toBe(false);
  });

  it('rejects invalid update timestamps', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        updatedAt: 'invalid-date'
      }).success
    ).toBe(false);
  });

  it('rejects incomplete production representations', () => {
    expect(productionSchema.safeParse(validInput).success).toBe(false);
  });

  it('rejects unknown properties', () => {
    expect(
      productionSchema.safeParse({
        ...validProduction,
        status: 'COMPLETED'
      }).success
    ).toBe(false);
  });
});

describe('productionListSchema', () => {
  it('accepts an empty production list', () => {
    expect(productionListSchema.parse([])).toEqual([]);
  });

  it('accepts a list containing different content types', () => {
    const productions = [
      validProduction,
      {
        ...validProduction,
        id: '550e8400-e29b-41d4-a716-446655440002',
        contentType: 'STORY'
      },
      {
        ...validProduction,
        id: '550e8400-e29b-41d4-a716-446655440003',
        contentType: 'CAROUSEL'
      }
    ];

    expect(productionListSchema.parse(productions)).toEqual(productions);
  });

  it('rejects lists containing invalid productions', () => {
    expect(
      productionListSchema.safeParse([
        validProduction,
        { name: 'Producción incompleta' }
      ]).success
    ).toBe(false);
  });
});

describe('productionQuerySchema', () => {
  it('accepts an empty query', () => {
    expect(productionQuerySchema.parse({})).toEqual({});
  });

  it('accepts filtering by project', () => {
    expect(
      productionQuerySchema.parse({
        projectId
      })
    ).toEqual({
      projectId
    });
  });

  it('rejects invalid project identifiers', () => {
    expect(
      productionQuerySchema.safeParse({
        projectId: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects empty project identifiers', () => {
    expect(
      productionQuerySchema.safeParse({
        projectId: ''
      }).success
    ).toBe(false);
  });

  it('rejects unsupported query parameters', () => {
    expect(
      productionQuerySchema.safeParse({
        contentType: 'REEL'
      }).success
    ).toBe(false);
  });
});
