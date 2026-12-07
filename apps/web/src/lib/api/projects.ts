import {
  createProjectSchema,
  projectListSchema,
  projectSchema,
  type CreateProjectInput,
  type Project,
  type ProjectList
} from '@kinetik/contracts';

import { apiClient } from './client';

export async function getProjects(signal?: AbortSignal): Promise<ProjectList> {
  const response = await apiClient.get<unknown>('/projects', {
    signal
  });

  return projectListSchema.parse(response.data);
}

export async function getProject(
  id: string,
  signal?: AbortSignal
): Promise<Project> {
  const validId = projectSchema.shape.id.parse(id);

  const response = await apiClient.get<unknown>(`/projects/${validId}`, {
    signal
  });

  return projectSchema.parse(response.data);
}

export async function createProject(
  input: CreateProjectInput
): Promise<Project> {
  const data = createProjectSchema.parse(input);

  const response = await apiClient.post<unknown>('/projects', data);

  return projectSchema.parse(response.data);
}
