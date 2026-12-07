import { describe, expect, it } from 'vitest';

import {
  createProjectSchema,
  projectListSchema,
  projectSchema
} from '../../src/index.js';

const validProject = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto de prueba',
  description: null,
  niche: null,
  status: 'ACTIVE',
  createdAt: '2026-12-07T12:00:00.000Z',
  updatedAt: '2026-12-07T12:00:00.000Z'
};

describe('createProjectSchema', () => {
  it('accepts a project with only a name', () => {
    expect(
      createProjectSchema.parse({
        name: 'Proyecto de prueba'
      })
    ).toEqual({
      name: 'Proyecto de prueba'
    });
  });

  it('trims project text fields', () => {
    expect(
      createProjectSchema.parse({
        name: ' Proyecto de prueba ',
        description: ' Descripción ',
        niche: ' Educación '
      })
    ).toEqual({
      name: 'Proyecto de prueba',
      description: 'Descripción',
      niche: 'Educación'
    });
  });

  it('accepts nullable optional fields', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'Proyecto de prueba',
        description: null,
        niche: null
      }).success
    ).toBe(true);
  });

  it('rejects missing names', () => {
    expect(createProjectSchema.safeParse({}).success).toBe(false);
  });

  it('rejects blank names', () => {
    expect(
      createProjectSchema.safeParse({
        name: '   '
      }).success
    ).toBe(false);
  });

  it('rejects names exceeding the maximum length', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'a'.repeat(121)
      }).success
    ).toBe(false);
  });

  it('rejects descriptions exceeding the maximum length', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'Proyecto',
        description: 'a'.repeat(2001)
      }).success
    ).toBe(false);
  });

  it('rejects niches exceeding the maximum length', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'Proyecto',
        niche: 'a'.repeat(121)
      }).success
    ).toBe(false);
  });

  it('rejects server-managed properties', () => {
    expect(
      createProjectSchema.safeParse({
        name: 'Proyecto',
        status: 'ARCHIVED'
      }).success
    ).toBe(false);
  });
});

describe('projectSchema', () => {
  it('accepts a valid project', () => {
    expect(projectSchema.parse(validProject)).toEqual(validProject);
  });

  it('accepts an archived project', () => {
    expect(
      projectSchema.safeParse({
        ...validProject,
        status: 'ARCHIVED'
      }).success
    ).toBe(true);
  });

  it('rejects invalid identifiers', () => {
    expect(
      projectSchema.safeParse({
        ...validProject,
        id: 'invalid-id'
      }).success
    ).toBe(false);
  });

  it('rejects unsupported statuses', () => {
    expect(
      projectSchema.safeParse({
        ...validProject,
        status: 'UNKNOWN'
      }).success
    ).toBe(false);
  });

  it('rejects invalid timestamps', () => {
    expect(
      projectSchema.safeParse({
        ...validProject,
        createdAt: 'invalid-date'
      }).success
    ).toBe(false);
  });
});

describe('projectListSchema', () => {
  it('accepts an empty project list', () => {
    expect(projectListSchema.parse([])).toEqual([]);
  });

  it('accepts a list of valid projects', () => {
    expect(projectListSchema.parse([validProject])).toEqual([validProject]);
  });

  it('rejects lists containing invalid projects', () => {
    expect(
      projectListSchema.safeParse([
        validProject,
        { name: 'Proyecto incompleto' }
      ]).success
    ).toBe(false);
  });
});
