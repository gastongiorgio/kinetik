import { describe, expect, it } from 'vitest';

import {
  Project,
  type ProjectSnapshot
} from '../../../src/projects/domain/project.js';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const initialDate = '2026-12-07T12:00:00.000Z';

function createSnapshot(): ProjectSnapshot {
  return {
    id: projectId,
    name: 'Proyecto de prueba',
    description: null,
    niche: null,
    status: 'ACTIVE',
    createdAt: new Date(initialDate),
    updatedAt: new Date(initialDate)
  };
}

describe('Project', () => {
  describe('create', () => {
    it('creates an active project with default optional fields', () => {
      const project = Project.create(
        { name: 'Proyecto de prueba' },
        projectId,
        new Date(initialDate)
      );

      expect(project.id).toBe(projectId);
      expect(project.toSnapshot()).toEqual(createSnapshot());
    });

    it('normalizes project text fields', () => {
      const project = Project.create(
        {
          name: ' Proyecto de prueba ',
          description: ' Descripción ',
          niche: ' Educación '
        },
        projectId,
        new Date(initialDate)
      );

      expect(project.toSnapshot()).toMatchObject({
        name: 'Proyecto de prueba',
        description: 'Descripción',
        niche: 'Educación'
      });
    });

    it('rejects blank project names', () => {
      expect(() =>
        Project.create({ name: '   ' }, projectId, new Date(initialDate))
      ).toThrow();
    });

    it('rejects client-provided server-managed fields', () => {
      const input = {
        name: 'Proyecto de prueba',
        status: 'ARCHIVED'
      };

      expect(() =>
        Project.create(input, projectId, new Date(initialDate))
      ).toThrow();
    });

    it('rejects invalid project identifiers', () => {
      expect(() =>
        Project.create(
          { name: 'Proyecto de prueba' },
          'invalid-id',
          new Date(initialDate)
        )
      ).toThrow();
    });
  });

  describe('rehydrate', () => {
    it('preserves existing project data', () => {
      const snapshot: ProjectSnapshot = {
        ...createSnapshot(),
        status: 'ARCHIVED',
        updatedAt: new Date('2026-12-08T12:00:00.000Z')
      };

      const project = Project.rehydrate(snapshot);

      expect(project.toSnapshot()).toEqual(snapshot);
    });

    it('rejects invalid dates', () => {
      const snapshot = {
        ...createSnapshot(),
        createdAt: new Date('invalid-date')
      };

      expect(() => Project.rehydrate(snapshot)).toThrow();
    });

    it('rejects updates preceding project creation', () => {
      const snapshot = {
        ...createSnapshot(),
        updatedAt: new Date('2026-12-06T12:00:00.000Z')
      };

      expect(() => Project.rehydrate(snapshot)).toThrow(
        'Project update date cannot precede its creation date'
      );
    });

    it('protects project dates from changes to input data', () => {
      const snapshot = createSnapshot();
      const project = Project.rehydrate(snapshot);

      snapshot.createdAt.setUTCFullYear(2030);
      snapshot.updatedAt.setUTCFullYear(2030);

      expect(project.toSnapshot().createdAt.toISOString()).toBe(initialDate);

      expect(project.toSnapshot().updatedAt.toISOString()).toBe(initialDate);
    });
  });

  describe('toSnapshot', () => {
    it('returns an independent representation of project data', () => {
      const project = Project.rehydrate(createSnapshot());

      const snapshot = project.toSnapshot();

      snapshot.name = 'Nombre modificado';
      snapshot.createdAt.setUTCFullYear(2030);
      snapshot.updatedAt.setUTCFullYear(2030);

      expect(project.toSnapshot()).toEqual(createSnapshot());
    });
  });
});
