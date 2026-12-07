import { z } from 'zod';

export const projectStatusSchema = z.enum(['ACTIVE', 'ARCHIVED']);

const projectNameSchema = z.string().trim().min(1).max(120);

const projectDescriptionSchema = z.string().trim().min(1).max(2000).nullable();

const projectNicheSchema = z.string().trim().min(1).max(120).nullable();

export const createProjectSchema = z.strictObject({
  name: projectNameSchema,
  description: projectDescriptionSchema.optional(),
  niche: projectNicheSchema.optional()
});

export const projectSchema = z.strictObject({
  id: z.uuid(),
  name: projectNameSchema,
  description: projectDescriptionSchema,
  niche: projectNicheSchema,
  status: projectStatusSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime()
});

export const projectListSchema = z.array(projectSchema);

export type ProjectStatus = z.infer<typeof projectStatusSchema>;

export type CreateProjectInput = z.infer<typeof createProjectSchema>;

export type Project = z.infer<typeof projectSchema>;

export type ProjectList = z.infer<typeof projectListSchema>;
