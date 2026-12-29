import { Inject, Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  dashboardResponseSchema,
  type DashboardModuleId,
  type DashboardQuery,
  type DashboardResponse
} from '@kinetik/contracts';

const productionFields = `p.id AS "productionId", p.name AS "productionName",
  x.id AS "projectId", x.name AS "projectName", p.content_type AS "contentType"`;
const jobFields = `${productionFields}, j.id AS "jobId",
  v.version_number AS "versionNumber", j.created_at AS "createdAt"`;
const jobJoin = `FROM production_jobs j
  JOIN production_versions v ON v.id=j.version_id
  JOIN productions p ON p.id=v.production_id
  JOIN projects x ON x.id=p.project_id`;
const scope = '($1::uuid IS NULL OR x.id=$1)';

const lists = {
  drafts: `SELECT ${productionFields}, GREATEST(p.updated_at,d.updated_at) AS "updatedAt",
    CASE WHEN d.production_id IS NULL THEN 'NOT_STARTED'
      WHEN latest.status IS NULL THEN 'DRAFT'
      WHEN latest.status='COMPLETED' THEN
        CASE WHEN latest.review_status='REJECTED' THEN 'REJECTED' ELSE 'REVIEW_PENDING' END
      ELSE latest.status END AS status
    FROM productions p JOIN projects x ON x.id=p.project_id
    LEFT JOIN production_drafts d ON d.production_id=p.id
    LEFT JOIN LATERAL (
      SELECT j.status,j.review_status
      FROM production_versions v JOIN production_jobs j ON j.version_id=v.id
      WHERE v.production_id=p.id AND v.draft_revision=d.revision
      ORDER BY j.created_at DESC,j.id DESC LIMIT 1
    ) latest ON true
    WHERE ${scope} AND x.status='ACTIVE'
      AND latest.review_status IS DISTINCT FROM 'APPROVED'
    ORDER BY "updatedAt" DESC,p.id DESC LIMIT $2 OFFSET $3`,
  jobs: `SELECT ${jobFields}, j.status,j.progress
    ${jobJoin} WHERE ${scope}
    ORDER BY (j.status IN ('PENDING','RUNNING')) DESC,j.created_at DESC,j.id DESC
    LIMIT $2 OFFSET $3`,
  projects: `SELECT x.id AS "projectId",x.name AS "projectName",
    COUNT(p.id)::int AS productions,x.updated_at AS "updatedAt"
    FROM projects x LEFT JOIN productions p ON p.project_id=x.id
    WHERE ${scope} AND x.status='ACTIVE'
    GROUP BY x.id ORDER BY x.updated_at DESC,x.id DESC LIMIT $2 OFFSET $3`,
  results: `SELECT ${jobFields}, j.finished_at AS "finishedAt",
    j.review_status AS "reviewStatus"
    ${jobJoin} WHERE ${scope} AND j.status='COMPLETED'
    ORDER BY j.finished_at DESC,j.id DESC LIMIT $2 OFFSET $3`
};

function serializeDates(row: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value instanceof Date ? value.toISOString() : value
    ])
  );
}

@Injectable()
export class DashboardReadRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {}

  async read(
    module: DashboardModuleId,
    query: DashboardQuery
  ): Promise<DashboardResponse> {
    const projectId = query.projectId ?? null;
    if (module === 'summary') {
      const [row]: Record<string, unknown>[] = await this.db.query(
        `SELECT
          (SELECT COUNT(*)::int FROM projects x WHERE ${scope}
            AND x.status='ACTIVE') AS "activeProjects",
          (SELECT COUNT(*)::int FROM productions p JOIN projects x
            ON x.id=p.project_id WHERE ${scope}) AS productions,
          COUNT(*) FILTER (WHERE j.status IN ('PENDING','RUNNING'))::int AS "activeJobs",
          COUNT(*) FILTER (WHERE j.status='COMPLETED'
            AND j.review_status='APPROVED')::int AS "approvedResults"
          ${jobJoin} WHERE ${scope}`,
        [projectId]
      );
      return dashboardResponseSchema.parse({ module, ...row });
    }

    const rows: Record<string, unknown>[] = await this.db.query(lists[module], [
      projectId,
      query.limit + 1,
      query.offset
    ]);
    return dashboardResponseSchema.parse({
      module,
      items: rows.slice(0, query.limit).map(serializeDates),
      hasMore: rows.length > query.limit
    });
  }
}
