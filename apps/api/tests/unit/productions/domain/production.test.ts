import { describe, expect, it } from 'vitest';

import type { CreateProductionInput } from '@kinetik/contracts';

import {
  Production,
  type ProductionSnapshot
} from '../../../../src/productions/domain/production.js';

const productionId = '550e8400-e29b-41d4-a716-446655440001';
const projectId = '550e8400-e29b-41d4-a716-446655440000';

const creationDate = new Date('2026-12-08T10:00:00.000Z');
const updateDate = new Date('2026-12-08T10:15:00.000Z');

const validInput: CreateProductionInput = {
  projectId,
  name: 'Producción de prueba',
  contentType: 'REEL'
};

function createValidProduction(): Production {
  return Production.create(validInput, productionId, creationDate);
}

function createValidSnapshot(): ProductionSnapshot {
  return {
    id: productionId,
    ...validInput,
    createdAt: new Date(creationDate),
    updatedAt: new Date(creationDate)
  };
}

describe('Production.create', () => {
  it.each(['REEL', 'STORY', 'CAROUSEL'] as const)(
    'creates a production of type %s',
    (contentType) => {
      const production = Production.create(
        {
          ...validInput,
          contentType
        },
        productionId,
        creationDate
      );

      expect(production.toSnapshot()).toEqual({
        id: productionId,
        projectId,
        name: validInput.name,
        contentType,
        createdAt: creationDate,
        updatedAt: creationDate
      });
    }
  );

  it('exposes the production identifier', () => {
    expect(createValidProduction().id).toBe(productionId);
  });

  it('trims the production name', () => {
    const production = Production.create(
      {
        ...validInput,
        name: ' Producción de prueba '
      },
      productionId,
      creationDate
    );

    expect(production.toSnapshot().name).toBe(validInput.name);
  });

  it('rejects blank names', () => {
    expect(() =>
      Production.create(
        {
          ...validInput,
          name: '   '
        },
        productionId,
        creationDate
      )
    ).toThrow();
  });

  it('rejects names exceeding the maximum length', () => {
    expect(() =>
      Production.create(
        {
          ...validInput,
          name: 'a'.repeat(121)
        },
        productionId,
        creationDate
      )
    ).toThrow();
  });

  it('rejects invalid production identifiers', () => {
    expect(() =>
      Production.create(validInput, 'invalid-id', creationDate)
    ).toThrow();
  });

  it('rejects invalid project identifiers', () => {
    expect(() =>
      Production.create(
        {
          ...validInput,
          projectId: 'invalid-id'
        },
        productionId,
        creationDate
      )
    ).toThrow();
  });

  it('rejects invalid creation dates', () => {
    expect(() =>
      Production.create(validInput, productionId, new Date('invalid-date'))
    ).toThrow();
  });

  it('does not retain references to supplied dates', () => {
    const now = new Date(creationDate);

    const production = Production.create(validInput, productionId, now);

    now.setUTCFullYear(2030);

    expect(production.toSnapshot().createdAt).toEqual(creationDate);
    expect(production.toSnapshot().updatedAt).toEqual(creationDate);
  });
});

describe('Production.rehydrate', () => {
  it('restores a valid production snapshot', () => {
    const snapshot = createValidSnapshot();

    expect(Production.rehydrate(snapshot).toSnapshot()).toEqual(snapshot);
  });

  it('accepts an update date after the creation date', () => {
    const snapshot = {
      ...createValidSnapshot(),
      updatedAt: updateDate
    };

    expect(Production.rehydrate(snapshot).toSnapshot()).toEqual(snapshot);
  });

  it('rejects update dates preceding the creation date', () => {
    expect(() =>
      Production.rehydrate({
        ...createValidSnapshot(),
        updatedAt: new Date('2026-12-08T09:59:59.000Z')
      })
    ).toThrow('Production update date cannot precede its creation date');
  });

  it('rejects invalid production identifiers', () => {
    expect(() =>
      Production.rehydrate({
        ...createValidSnapshot(),
        id: 'invalid-id'
      })
    ).toThrow();
  });

  it('rejects invalid project identifiers', () => {
    expect(() =>
      Production.rehydrate({
        ...createValidSnapshot(),
        projectId: 'invalid-id'
      })
    ).toThrow();
  });

  it('rejects invalid creation dates', () => {
    expect(() =>
      Production.rehydrate({
        ...createValidSnapshot(),
        createdAt: new Date('invalid-date')
      })
    ).toThrow();
  });

  it('rejects invalid update dates', () => {
    expect(() =>
      Production.rehydrate({
        ...createValidSnapshot(),
        updatedAt: new Date('invalid-date')
      })
    ).toThrow();
  });

  it('does not retain references to the supplied snapshot', () => {
    const snapshot = createValidSnapshot();
    const production = Production.rehydrate(snapshot);

    snapshot.name = 'Modified externally';
    snapshot.createdAt.setUTCFullYear(2030);
    snapshot.updatedAt.setUTCFullYear(2030);

    expect(production.toSnapshot()).toEqual(createValidSnapshot());
  });
});

describe('Production.rename', () => {
  it('returns a production with the new name and update date', () => {
    const production = createValidProduction();

    const renamed = production.rename(
      {
        name: 'Nuevo nombre'
      },
      updateDate
    );

    expect(renamed.toSnapshot()).toEqual({
      ...createValidSnapshot(),
      name: 'Nuevo nombre',
      updatedAt: updateDate
    });
  });

  it('preserves the original production', () => {
    const production = createValidProduction();

    const renamed = production.rename(
      {
        name: 'Nuevo nombre'
      },
      updateDate
    );

    expect(renamed).not.toBe(production);
    expect(production.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('trims the new name', () => {
    const renamed = createValidProduction().rename(
      {
        name: ' Nuevo nombre '
      },
      updateDate
    );

    expect(renamed.toSnapshot().name).toBe('Nuevo nombre');
  });

  it('returns the original instance when the name is unchanged', () => {
    const production = createValidProduction();

    const renamed = production.rename(
      {
        name: ` ${validInput.name} `
      },
      updateDate
    );

    expect(renamed).toBe(production);
    expect(renamed.toSnapshot().updatedAt).toEqual(creationDate);
  });

  it('rejects blank names', () => {
    expect(() =>
      createValidProduction().rename(
        {
          name: '   '
        },
        updateDate
      )
    ).toThrow();
  });

  it('rejects names exceeding the maximum length', () => {
    expect(() =>
      createValidProduction().rename(
        {
          name: 'a'.repeat(121)
        },
        updateDate
      )
    ).toThrow();
  });

  it('rejects invalid update dates', () => {
    expect(() =>
      createValidProduction().rename(
        {
          name: 'Nuevo nombre'
        },
        new Date('invalid-date')
      )
    ).toThrow('Production update date must be valid');
  });

  it('rejects dates preceding the previous update date', () => {
    const production = createValidProduction().rename(
      {
        name: 'Primer cambio'
      },
      updateDate
    );

    expect(() =>
      production.rename(
        {
          name: 'Segundo cambio'
        },
        creationDate
      )
    ).toThrow('Production update date cannot precede its previous update date');
  });

  it('accepts an update at the same timestamp', () => {
    const production = createValidProduction().rename(
      {
        name: 'Nuevo nombre'
      },
      creationDate
    );

    expect(production.toSnapshot().name).toBe('Nuevo nombre');
    expect(production.toSnapshot().updatedAt).toEqual(creationDate);
  });

  it('does not retain references to the supplied update date', () => {
    const now = new Date(updateDate);

    const production = createValidProduction().rename(
      {
        name: 'Nuevo nombre'
      },
      now
    );

    now.setUTCFullYear(2030);

    expect(production.toSnapshot().updatedAt).toEqual(updateDate);
  });
});

describe('Production.toSnapshot', () => {
  it('returns an independent snapshot', () => {
    const production = createValidProduction();
    const snapshot = production.toSnapshot();

    snapshot.name = 'Modified externally';
    snapshot.projectId = productionId;
    snapshot.contentType = 'STORY';

    expect(production.toSnapshot()).toEqual(createValidSnapshot());
  });

  it('returns independent date objects', () => {
    const production = createValidProduction();
    const snapshot = production.toSnapshot();

    snapshot.createdAt.setUTCFullYear(2030);
    snapshot.updatedAt.setUTCFullYear(2030);

    expect(production.toSnapshot()).toEqual(createValidSnapshot());
  });
});
