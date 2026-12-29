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
    expect(dashboardModuleSchema.safeParse('results').success).toBe(false);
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
    for (const module of ['drafts', 'jobs', 'projects']) {
      const response = { module, items: [], hasMore: false };
      expect(dashboardResponseSchema.parse(response)).toEqual(response);
      expect(
        dashboardResponseSchema.safeParse({ module, items: [] }).success
      ).toBe(false);
    }
  });
  it('combines job and review states without approving an unfinished video', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    const job = {
      productionId: id,
      productionName: 'Reel de prueba',
      projectId: id,
      projectName: 'Proyecto',
      contentType: 'REEL',
      jobId: id,
      versionNumber: 1,
      generationNumber: 2,
      createdAt: '2026-12-29T12:00:00.000Z',
      status: 'COMPLETED',
      progress: 100,
      reviewStatus: null
    };
    const page = (item: unknown) => ({
      module: 'jobs',
      items: [item],
      hasMore: false
    });
    expect(
      dashboardResponseSchema.safeParse(page({ ...job, generationNumber: 0 }))
        .success
    ).toBe(false);
    expect(
      dashboardResponseSchema.safeParse(
        page({ ...job, generationNumber: undefined })
      ).success
    ).toBe(false);
    for (const reviewStatus of [null, 'APPROVED', 'REJECTED']) {
      expect(
        dashboardResponseSchema.safeParse(page({ ...job, reviewStatus }))
          .success
      ).toBe(true);
    }
    expect(
      dashboardResponseSchema.safeParse(
        page({
          ...job,
          status: 'RUNNING',
          progress: 42,
          reviewStatus: 'APPROVED'
        })
      ).success
    ).toBe(false);
    expect(
      dashboardResponseSchema.safeParse(
        page({ ...job, reviewStatus: undefined })
      ).success
    ).toBe(false);
  });
});
