import { describe, expect, it } from 'vitest';
import {
  dashboardModuleSchema,
  dashboardQuerySchema,
  dashboardResponseSchema
} from '../../src/dashboard/dashboard.schema.js';

describe('Dashboard contracts', () => {
  it('defaults to a small page and validates project scope and pagination', () => {
    expect(dashboardQuerySchema.parse({})).toEqual({ limit: 3, offset: 0 });
    expect(
      dashboardQuerySchema.parse({
        projectId: '550e8400-e29b-41d4-a716-446655440000',
        limit: '50',
        offset: '3'
      })
    ).toMatchObject({ limit: 50, offset: 3 });
    for (const query of [
      { limit: '51' },
      { limit: '0' },
      { limit: ['3'] },
      { offset: '-1' },
      { projectId: 'unknown' },
      { extra: 'unexpected' }
    ]) {
      expect(dashboardQuerySchema.safeParse(query).success).toBe(false);
    }
    expect(dashboardModuleSchema.safeParse('calendar').success).toBe(false);
  });

  it('requires real nonnegative integer counts', () => {
    const summary = {
      module: 'summary',
      activeProjects: 0,
      productions: 0,
      activeJobs: 0,
      approvedResults: 0
    };
    expect(dashboardResponseSchema.parse(summary)).toEqual(summary);
    expect(
      dashboardResponseSchema.safeParse({ ...summary, activeJobs: -1 }).success
    ).toBe(false);
    expect(
      dashboardResponseSchema.safeParse({ ...summary, productions: null })
        .success
    ).toBe(false);
  });

  it('represents empty pages without fabricated data', () => {
    for (const module of ['drafts', 'jobs', 'projects', 'results']) {
      const response = { module, items: [], hasMore: false };
      expect(dashboardResponseSchema.parse(response)).toEqual(response);
      expect(
        dashboardResponseSchema.safeParse({ module, items: [] }).success
      ).toBe(false);
    }
  });
});
