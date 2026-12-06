import { z } from 'zod';
import { apiClient } from './client';

const healthResponseSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('up')
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export async function getHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await apiClient.get<unknown>('/health', { signal });

  return healthResponseSchema.parse(response.data);
}
