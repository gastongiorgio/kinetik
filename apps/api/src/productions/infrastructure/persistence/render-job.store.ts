import { renderResources } from '../../application/render-resources.js';
import { createHash, randomUUID } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import {
  canTransitionRenderJob,
  compositionDocumentSchema,
  productionVersionSchema,
  productionDraftRevisionSchema,
  renderJobSchema,
  renderReviewSchema,
  type RenderReview,
  type RenderReviewInput,
  type CompositionDocument,
  type RenderJob,
  type ProductionVersion
} from '@kinetik/contracts';
import type { HeavyOperationSlot } from '../../application/heavy-operation-slot.js';

export class RenderReservationError extends Error {
  constructor(
    readonly code:
      | 'BUSY'
      | 'DRAFT_NOT_FOUND'
      | 'STALE_REVISION'
      | 'ARCHIVED'
      | 'INVALID_RESOURCE'
      | 'JOB_CONFLICT'
  ) {
    super(code);
  }
}

async function lockFiles(
  manager: EntityManager,
  doc: CompositionDocument,
  projectId: string,
  productionId: string
) {
  const resources = renderResources(doc);
  const ids = new Set<string>();
  for (const resource of resources) {
    if (!resource.assetFileId)
      throw new RenderReservationError('INVALID_RESOURCE');
    ids.add(resource.assetFileId.toLowerCase());
  }
  if (!ids.size) return [];
  const files: {
    id: string;
    checksum: string;
    kind: string;
    duration: number | null;
  }[] = await manager.query(
    `SELECT f.id, f.checksum, f.metadata->>'mediaType' AS kind,
            (f.metadata->>'durationMs')::bigint AS duration
       FROM asset_files f JOIN media_assets a ON a.id=f.asset_id
      WHERE f.id=ANY($1::uuid[]) AND f.availability='AVAILABLE'
        AND (a.scope_type='GLOBAL' OR (a.project_id=$2 AND
          (a.scope_type='PROJECT' OR a.production_id=$3)))
      ORDER BY f.id FOR UPDATE OF f`,
    [[...ids], projectId, productionId]
  );
  const byId = new Map(files.map((file) => [file.id, file]));
  for (const resource of resources) {
    const file = byId.get(resource.assetFileId!.toLowerCase());
    if (
      !file ||
      file.kind !== resource.mediaType ||
      file.checksum.toLowerCase() !== resource.checksum.toLowerCase() ||
      ('durationMs' in resource &&
        resource.durationMs !== null &&
        Number(file.duration) !== resource.durationMs)
    )
      throw new RenderReservationError('INVALID_RESOURCE');
  }
  return [...ids];
}

const jobColumns = `j.id, v.production_id AS "productionId", j.version_id AS "versionId",
  j.status, j.progress, j.created_at AS "createdAt", j.started_at AS "startedAt",
  j.finished_at AS "finishedAt", j.cancellation_requested_at AS "cancellationRequestedAt",
  j.error_code AS "errorCode"`;
const jobJoin =
  ' FROM production_jobs j JOIN production_versions v ON v.id=j.version_id';
const jobQuery = 'SELECT ' + jobColumns + jobJoin + ' WHERE j.id=$1';
const resultQuery =
  'SELECT ' +
  jobColumns +
  `, v.version_number AS "versionNumber", j.generation_number AS "generationNumber",
  v.draft_revision AS "draftRevision", v.hash AS "compositionHash",
  j.review_status AS "reviewStatus", j.review_notes AS "reviewNotes", j.reviewed_at AS "reviewedAt",
  (j.deletion_requested_at IS NOT NULL) AS "deletionPending"` +
  jobJoin;

export type RenderResultRecord = {
  job: RenderJob;
  versionNumber: number;
  generationNumber: number;
  draftRevision: number;
  compositionHash: string;
  review: RenderReview | null;
  deletionPending: boolean;
};
function parseResult(row: Record<string, unknown>): RenderResultRecord {
  const {
    versionNumber,
    generationNumber,
    draftRevision,
    compositionHash,
    reviewStatus,
    reviewNotes,
    reviewedAt,
    deletionPending,
    ...job
  } = row;
  return {
    job: parseJob(job),
    versionNumber: Number(versionNumber),
    generationNumber: Number(generationNumber),
    draftRevision: Number(draftRevision),
    compositionHash: String(compositionHash),
    deletionPending: deletionPending === true,
    review:
      reviewStatus === null
        ? null
        : renderReviewSchema.parse({
            status: reviewStatus,
            notes: reviewNotes,
            reviewedAt: (reviewedAt as Date).toISOString()
          })
  };
}

function parseJob(row: Record<string, unknown>): RenderJob {
  return renderJobSchema.parse(JSON.parse(JSON.stringify(row)));
}

export class RenderJobStore {
  constructor(
    private readonly db: DataSource,
    private readonly slot: HeavyOperationSlot
  ) {}

  restoredId: string | null = null;
  async onModuleInit() {
    const [active]: { id: string }[] = await this.db.query(
      "SELECT id FROM production_jobs WHERE status IN ('PENDING','RUNNING')"
    );
    if (active && !this.slot.acquire(active.id))
      throw new RenderReservationError('BUSY');
    this.restoredId = active?.id ?? null;
  }

  async reserve(productionId: string, expectedRevision: number) {
    productionDraftRevisionSchema.parse(expectedRevision);
    const id = randomUUID();
    if (!this.slot.acquire(id)) throw new RenderReservationError('BUSY');
    try {
      return await this.db.transaction(async (manager) => {
        const [draft]: {
          composition: unknown;
          revision: number;
          project: string;
          status: string;
          kind: string;
          production: string;
        }[] = await manager.query(
          `SELECT d.composition,d.revision,p.id AS production,p.project_id AS project,p.content_type AS kind,x.status
             FROM production_drafts d JOIN productions p ON p.id=d.production_id
             JOIN projects x ON x.id=p.project_id WHERE p.id=$1
             FOR UPDATE OF d FOR SHARE OF p,x`,
          [productionId]
        );
        if (!draft) throw new RenderReservationError('DRAFT_NOT_FOUND');
        if (draft.status !== 'ACTIVE')
          throw new RenderReservationError('ARCHIVED');
        if (draft.revision !== expectedRevision)
          throw new RenderReservationError('STALE_REVISION');
        const composition = compositionDocumentSchema.parse(draft.composition);
        if (composition.contentType !== draft.kind)
          throw new RenderReservationError('STALE_REVISION');
        const files = await lockFiles(
          manager,
          composition,
          draft.project,
          draft.production
        );
        const serialized = JSON.stringify(composition);
        const hash = createHash('sha256').update(serialized).digest('hex');
        const [existing]: { id: string }[] = await manager.query(
          'SELECT id FROM production_versions WHERE production_id=$1 AND draft_revision=$2 AND hash=$3',
          [productionId, expectedRevision, hash]
        );
        const versionId = existing?.id ?? randomUUID();
        if (!existing)
          await manager.query(
            `INSERT INTO production_versions(id,production_id,version_number,draft_revision,composition,hash)
           SELECT $1,$2,COALESCE(MAX(version_number),0)+1,$3,$4::jsonb,$5
           FROM production_versions WHERE production_id=$2`,
            [versionId, productionId, expectedRevision, serialized, hash]
          );
        // The draft row is locked for this transaction; count all attempts,
        // including any hidden history, without reusing a generation number.
        const inserted: unknown[] = await manager.query(
          `INSERT INTO production_jobs (id,version_id,generation_number)
           SELECT $1,$2,COALESCE(MAX(j.generation_number),0)+1
           FROM production_jobs j JOIN production_versions v ON v.id=j.version_id
           WHERE v.production_id=$3
           ON CONFLICT DO NOTHING RETURNING id`,
          [id, versionId, productionId]
        );
        if (!inserted.length) throw new RenderReservationError('BUSY');
        if (files.length)
          await manager.query(
            'INSERT INTO render_file_reservations(job_id,file_id) SELECT $1,unnest($2::uuid[])',
            [id, files]
          );
        return parseJob((await manager.query(jobQuery, [id]))[0]);
      });
    } catch (error) {
      this.slot.release(id);
      throw error;
    }
  }

  async version(id: string): Promise<ProductionVersion | null> {
    const [row] = await this.db.query(
      `SELECT id,production_id AS "productionId",version_number AS "versionNumber",
       draft_revision AS "draftRevision",composition,hash,created_at AS "createdAt"
       FROM production_versions WHERE id=$1`,
      [id]
    );
    return row
      ? productionVersionSchema.parse({
          ...row,
          createdAt: row.createdAt.toISOString()
        })
      : null;
  }

  async find(id: string): Promise<RenderJob | null> {
    const [row] = await this.db.query(jobQuery + ' AND j.deleted_at IS NULL', [
      id
    ]);
    return row ? parseJob(row) : null;
  }

  async listResults(
    productionId: string
  ): Promise<RenderResultRecord[] | null> {
    const exists: unknown[] = await this.db.query(
      'SELECT id FROM productions WHERE id=$1',
      [productionId]
    );
    if (!exists.length) return null;
    const rows: Record<string, unknown>[] = await this.db.query(
      resultQuery +
        ' WHERE v.production_id=$1 AND j.deleted_at IS NULL ORDER BY j.created_at DESC,j.id DESC',
      [productionId]
    );
    return rows.map(parseResult);
  }

  async findResult(jobId: string): Promise<RenderResultRecord | null> {
    const [row]: Record<string, unknown>[] = await this.db.query(
      resultQuery + ' WHERE j.id=$1 AND j.deleted_at IS NULL',
      [jobId]
    );
    return row ? parseResult(row) : null;
  }

  async saveReview(jobId: string, review: RenderReviewInput): Promise<boolean> {
    const updated: unknown[] = await this.db.query(
      `WITH changed AS (
         UPDATE production_jobs SET review_status=$2, review_notes=$3,
         reviewed_at=GREATEST(clock_timestamp(),finished_at)
         WHERE id=$1 AND status='COMPLETED' AND deletion_requested_at IS NULL RETURNING id
       ) SELECT id FROM changed`,
      [jobId, review.status, review.notes ?? null]
    );
    return updated.length === 1;
  }

  // Persist the deletion intent before touching the filesystem. Concurrent review
  // updates cannot succeed once this transition has committed.
  async beginResultDeletion(
    jobId: string
  ): Promise<{ productionId: string; deleted: boolean } | null> {
    const [row]: { productionId: string; deleted: boolean }[] =
      await this.db.query(
        `WITH changed AS (
         UPDATE production_jobs SET deletion_requested_at=COALESCE(deletion_requested_at,
           GREATEST(clock_timestamp(),reviewed_at))
         WHERE id=$1 AND status='COMPLETED' AND review_status='REJECTED'
         RETURNING version_id,deleted_at
       )
       SELECT v.production_id AS "productionId", (c.deleted_at IS NOT NULL) AS deleted
       FROM changed c JOIN production_versions v ON v.id=c.version_id`,
        [jobId]
      );
    return row ?? null;
  }

  async finishResultDeletion(jobId: string): Promise<boolean> {
    const rows: unknown[] = await this.db.query(
      `WITH changed AS (
        UPDATE production_jobs SET deleted_at=COALESCE(deleted_at,
          GREATEST(clock_timestamp(),deletion_requested_at))
        WHERE id=$1 AND deletion_requested_at IS NOT NULL RETURNING id
       ) SELECT id FROM changed`,
      [jobId]
    );
    return rows.length === 1;
  }

  // Internal only. A terminal transition requires the coordinator to confirm process exit.
  async save(expected: RenderJob, value: RenderJob): Promise<RenderJob> {
    const next = renderJobSchema.parse(value);
    const terminal = next.finishedAt !== null;
    await this.db.transaction(async (manager) => {
      const [row] = await manager.query(jobQuery + ' FOR UPDATE OF j', [
        next.id
      ]);
      if (!row) throw new RenderReservationError('JOB_CONFLICT');
      const current = parseJob(row);
      if (
        JSON.stringify(current) !==
          JSON.stringify(renderJobSchema.parse(expected)) ||
        current.productionId !== next.productionId ||
        current.versionId !== next.versionId ||
        current.createdAt !== next.createdAt ||
        (current.startedAt !== null && next.startedAt !== current.startedAt) ||
        (current.status === 'PENDING' && terminal && next.startedAt !== null) ||
        (current.cancellationRequestedAt !== null &&
          current.cancellationRequestedAt !== next.cancellationRequestedAt) ||
        (current.progress !== null &&
          next.progress !== null &&
          next.progress < current.progress) ||
        (!(current.status === 'RUNNING' && next.status === 'RUNNING') &&
          !canTransitionRenderJob(current.status, next.status))
      )
        throw new RenderReservationError('JOB_CONFLICT');
      await manager.query(
        `UPDATE production_jobs SET status=$2,progress=$3,started_at=$4,finished_at=$5,
         cancellation_requested_at=$6,error_code=$7 WHERE id=$1`,
        [
          next.id,
          next.status,
          next.progress,
          next.startedAt,
          next.finishedAt,
          next.cancellationRequestedAt,
          next.errorCode
        ]
      );
      if (terminal)
        await manager.query(
          'DELETE FROM render_file_reservations WHERE job_id=$1',
          [next.id]
        );
    });
    if (terminal) this.slot.release(next.id);
    return next;
  }
}
