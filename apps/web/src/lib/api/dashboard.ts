import {
  dashboardResponseSchema,
  type DashboardModuleId,
  type DashboardResponse
} from '@kinetik/contracts';
import { apiClient } from './client';

export async function getDashboardModule(
  module: DashboardModuleId,
  projectId: string | undefined,
  limit: number,
  offset: number,
  signal?: AbortSignal
): Promise<DashboardResponse> {
  const { data } = await apiClient.get<unknown>('/dashboard/' + module, {
    params: { projectId, limit, offset },
    signal
  });
  const response = dashboardResponseSchema.parse(data);
  if (response.module !== module)
    throw new Error('Unexpected dashboard module');
  if (
    projectId &&
    response.module !== 'summary' &&
    response.items.some(
      (item) => item.projectId.toLowerCase() !== projectId.toLowerCase()
    )
  )
    throw new Error('Unexpected dashboard project');
  return response;
}
