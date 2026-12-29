import { z } from 'zod';
import { projectSchema } from '../projects/project.schema.js';
import { productionSchema } from '../productions/production.schema.js';
import {
  renderJobStatusSchema,
  renderReviewSchema
} from '../productions/production-render.schema.js';

export const dashboardModuleSchema = z.enum([
  'summary',
  'drafts',
  'jobs',
  'projects',
  'results'
]);

export type DashboardModuleId = z.infer<typeof dashboardModuleSchema>;

export const dashboardQuerySchema = z.strictObject({
  projectId: projectSchema.shape.id.optional(),
  limit: z
    .string()
    .regex(/^[1-9][0-9]?$/)
    .transform(Number)
    .pipe(z.number().int().max(50))
    .optional()
    .transform((value) => value ?? 3),
  offset: z
    .string()
    .regex(/^(0|[1-9][0-9]{0,6})$/)
    .transform(Number)
    .optional()
    .transform((value) => value ?? 0)
});

export type DashboardQuery = z.output<typeof dashboardQuerySchema>;

const count = z.number().int().nonnegative();
const productionFields = {
  productionId: productionSchema.shape.id,
  productionName: productionSchema.shape.name,
  projectId: projectSchema.shape.id,
  projectName: projectSchema.shape.name,
  contentType: productionSchema.shape.contentType
};
const jobFields = {
  ...productionFields,
  jobId: z.uuid(),
  versionNumber: z.number().int().positive(),
  createdAt: z.iso.datetime()
};

export const dashboardSummarySchema = z.strictObject({
  module: z.literal('summary'),
  activeProjects: count,
  productions: count,
  activeJobs: count,
  approvedResults: count
});

export const dashboardDraftSchema = z.strictObject({
  ...productionFields,
  updatedAt: z.iso.datetime(),
  status: z.enum([
    'NOT_STARTED',
    'DRAFT',
    'PENDING',
    'RUNNING',
    'REVIEW_PENDING',
    'REJECTED',
    'FAILED',
    'CANCELLED',
    'INTERRUPTED'
  ])
});

export const dashboardJobSchema = z.strictObject({
  ...jobFields,
  status: renderJobStatusSchema,
  progress: z.number().int().min(0).max(100).nullable()
});

export const dashboardProjectSchema = z.strictObject({
  projectId: projectSchema.shape.id,
  projectName: projectSchema.shape.name,
  productions: count,
  updatedAt: z.iso.datetime()
});

// La aprobación refleja la revisión persistida, no una verificación
// nueva del archivo; la comprobación del MP4 corresponde al resultado.
export const dashboardResultSchema = z.strictObject({
  ...jobFields,
  finishedAt: z.iso.datetime(),
  reviewStatus: renderReviewSchema.shape.status.nullable()
});

export const dashboardResponseSchema = z.discriminatedUnion('module', [
  dashboardSummarySchema,
  z.strictObject({
    module: z.literal('drafts'),
    items: z.array(dashboardDraftSchema).max(50),
    hasMore: z.boolean()
  }),
  z.strictObject({
    module: z.literal('jobs'),
    items: z.array(dashboardJobSchema).max(50),
    hasMore: z.boolean()
  }),
  z.strictObject({
    module: z.literal('projects'),
    items: z.array(dashboardProjectSchema).max(50),
    hasMore: z.boolean()
  }),
  z.strictObject({
    module: z.literal('results'),
    items: z.array(dashboardResultSchema).max(50),
    hasMore: z.boolean()
  })
]);

export type DashboardResponse = z.infer<typeof dashboardResponseSchema>;
