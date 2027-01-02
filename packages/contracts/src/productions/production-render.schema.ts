import { z } from 'zod';
import { compositionCanvasSchema } from '../compositions/composition-foundation.schema.js';
import { compositionDocumentSchema } from '../compositions/composition-document.schema.js';
import { compositionResourceChecksumSchema } from '../compositions/composition-resources.schema.js';
import { productionDraftRevisionSchema } from './production-draft.schema.js';

// The server loads the saved revision. Clients cannot supply a replacement snapshot.
export const generateProductionSchema = z.strictObject({
  expectedRevision: productionDraftRevisionSchema
});

export const productionVersionSchema = z.strictObject({
  id: z.uuid(),
  productionId: z.uuid(),
  versionNumber: z.number().int().positive().max(2147483647),
  draftRevision: productionDraftRevisionSchema,
  composition: compositionDocumentSchema,
  hash: compositionResourceChecksumSchema,
  createdAt: z.iso.datetime()
});

export const renderJobStatusSchema = z.enum([
  'PENDING',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'INTERRUPTED'
]);
export type RenderJobStatus = z.infer<typeof renderJobStatusSchema>;

const transitions: Record<RenderJobStatus, readonly RenderJobStatus[]> = {
  PENDING: ['RUNNING', 'CANCELLED', 'INTERRUPTED'],
  RUNNING: ['COMPLETED', 'FAILED', 'CANCELLED', 'INTERRUPTED'],
  COMPLETED: [],
  FAILED: [],
  CANCELLED: [],
  INTERRUPTED: []
};

export function canTransitionRenderJob(
  from: RenderJobStatus,
  to: RenderJobStatus
): boolean {
  return transitions[from].includes(to);
}

const timestamp = z.iso.datetime({ precision: 3 });
const errorCode = z.string().regex(/^[A-Z][A-Z0-9_]{0,79}$/);
const progress = z.number().int().min(0).max(99).nullable();
const common = {
  id: z.uuid(),
  productionId: z.uuid(),
  versionId: z.uuid(),
  createdAt: timestamp
};

export const renderJobSchema = z
  .discriminatedUnion('status', [
    z.strictObject({
      ...common,
      status: z.literal('PENDING'),
      progress: z.literal(0),
      startedAt: z.null(),
      finishedAt: z.null(),
      cancellationRequestedAt: z.null(),
      errorCode: z.null()
    }),
    z.strictObject({
      ...common,
      status: z.literal('RUNNING'),
      progress,
      startedAt: timestamp,
      finishedAt: z.null(),
      cancellationRequestedAt: timestamp.nullable(),
      errorCode: errorCode.nullable()
    }),
    z.strictObject({
      ...common,
      status: z.literal('COMPLETED'),
      progress: z.literal(100),
      startedAt: timestamp,
      finishedAt: timestamp,
      cancellationRequestedAt: z.null(),
      errorCode: z.null()
    }),
    z.strictObject({
      ...common,
      status: z.literal('FAILED'),
      progress,
      startedAt: timestamp,
      finishedAt: timestamp,
      cancellationRequestedAt: timestamp.nullable(),
      errorCode
    }),
    z.strictObject({
      ...common,
      status: z.literal('CANCELLED'),
      progress,
      startedAt: timestamp.nullable(),
      finishedAt: timestamp,
      cancellationRequestedAt: timestamp,
      errorCode: z.null()
    }),
    z.strictObject({
      ...common,
      status: z.literal('INTERRUPTED'),
      progress,
      startedAt: timestamp.nullable(),
      finishedAt: timestamp,
      cancellationRequestedAt: timestamp.nullable(),
      errorCode
    })
  ])
  .superRefine((job, ctx) => {
    let previous = Date.parse(job.createdAt);
    for (const key of [
      'startedAt',
      'cancellationRequestedAt',
      'finishedAt'
    ] as const) {
      const value = job[key];
      if (value === null) continue;
      const time = Date.parse(value);
      if (time < previous)
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Invalid render job chronology.'
        });
      previous = time;
    }
    if (job.startedAt === null && job.progress !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['progress'],
        message: 'Unstarted jobs must have zero progress.'
      });
    }
  });

export type GenerateProductionInput = z.infer<typeof generateProductionSchema>;
export type ProductionVersion = z.infer<typeof productionVersionSchema>;
export type RenderJob = z.infer<typeof renderJobSchema>;

export const renderResultManifestSchema = z.strictObject({
  jobId: z.uuid(),
  versionId: z.uuid(),
  compositionHash: compositionResourceChecksumSchema,
  format: z.literal('MP4'),
  sizeBytes: z.number().int().positive(),
  checksum: compositionResourceChecksumSchema,
  frameCount: z.number().int().positive(),
  durationMs: z.number().int().positive(),
  canvas: compositionCanvasSchema,
  fps: z.number().int().positive()
});

export const renderReviewInputSchema = z.strictObject({
  status: z.enum(['APPROVED', 'REJECTED']),
  notes: z.string().trim().max(1000).optional()
});
export const renderReviewSchema = z.strictObject({
  status: renderReviewInputSchema.shape.status,
  notes: z.string().max(1000).nullable(),
  reviewedAt: timestamp
});

export const productionRenderEntrySchema = z
  .strictObject({
    job: renderJobSchema,
    versionNumber: z.number().int().positive(),
    generationNumber: z.number().int().positive().max(2147483647),
    draftRevision: productionDraftRevisionSchema,
    result: renderResultManifestSchema.nullable(),
    review: renderReviewSchema.nullable(),
    deletionPending: z.boolean()
  })
  .superRefine((entry, ctx) => {
    if (
      entry.deletionPending &&
      (entry.job.status !== 'COMPLETED' ||
        entry.review?.status !== 'REJECTED' ||
        entry.result !== null)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['deletionPending'],
        message: 'Only rejected results can await deletion.'
      });
    if (entry.job.status !== 'COMPLETED' && (entry.result || entry.review))
      ctx.addIssue({
        code: 'custom',
        path: ['job', 'status'],
        message: 'Only completed jobs can have results and reviews.'
      });
    if (
      entry.result &&
      (entry.result.jobId !== entry.job.id ||
        entry.result.versionId !== entry.job.versionId)
    )
      ctx.addIssue({
        code: 'custom',
        path: ['result'],
        message: 'Render result does not belong to the job.'
      });
  });

export const productionRenderHistorySchema = z.array(
  productionRenderEntrySchema
);
export type RenderResultManifest = z.infer<typeof renderResultManifestSchema>;
export type RenderReviewInput = z.infer<typeof renderReviewInputSchema>;
export type RenderReview = z.infer<typeof renderReviewSchema>;
export type ProductionRenderEntry = z.infer<typeof productionRenderEntrySchema>;
