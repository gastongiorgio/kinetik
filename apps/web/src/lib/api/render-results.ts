import {
  generateProductionSchema,
  productionRenderEntrySchema,
  productionRenderHistorySchema,
  renderJobSchema,
  renderReviewInputSchema,
  type RenderReviewInput
} from '@kinetik/contracts';
import { z } from 'zod';
import { apiClient } from './client';

function productionPath(id: string) {
  return '/productions/' + z.uuid().parse(id);
}
function jobPath(id: string) {
  return '/jobs/' + z.uuid().parse(id);
}
function verifyId(actual: string, expected: string) {
  if (actual.toLowerCase() !== expected.toLowerCase())
    throw new Error('Unexpected render identifier');
}

export async function getRenderHistory(
  productionId: string,
  signal?: AbortSignal
) {
  const { data } = await apiClient.get<unknown>(
    productionPath(productionId) + '/render-jobs',
    { signal }
  );
  const entries = productionRenderHistorySchema.parse(data);
  for (const entry of entries) verifyId(entry.job.productionId, productionId);
  return entries;
}

export async function generateVideo(productionId: string, revision: number) {
  const { data } = await apiClient.post<unknown>(
    productionPath(productionId) + '/generate',
    generateProductionSchema.parse({ expectedRevision: revision })
  );
  const job = renderJobSchema.parse(data);
  verifyId(job.productionId, productionId);
  return job;
}

export async function cancelVideo(productionId: string, jobId: string) {
  const { data } = await apiClient.post<unknown>(jobPath(jobId) + '/cancel');
  const job = renderJobSchema.parse(data);
  verifyId(job.productionId, productionId);
  verifyId(job.id, jobId);
  return job;
}

export async function reviewVideo(
  productionId: string,
  jobId: string,
  input: RenderReviewInput
) {
  const request = renderReviewInputSchema.parse(input);
  const { data } = await apiClient.put<unknown>(
    jobPath(jobId) + '/review',
    request,
    { timeout: 120_000 }
  );
  const entry = productionRenderEntrySchema.parse(data);
  verifyId(entry.job.productionId, productionId);
  verifyId(entry.job.id, jobId);
  if (entry.review?.status !== request.status)
    throw new Error('Unexpected render review');
  return entry;
}

export async function deleteVideo(jobId: string): Promise<void> {
  const response = await apiClient.delete(jobPath(jobId) + '/result', {
    timeout: 120_000
  });
  if (response.status !== 204) throw new Error('Unexpected deletion response');
}

export function renderVideoUrl(jobId: string) {
  return '/api' + jobPath(jobId) + '/result';
}

// Verify access before handing the transfer to the browser, without loading the MP4 into JS memory.
export async function prepareVideoDownload(jobId: string) {
  const path = jobPath(jobId) + '/export';
  const response = await apiClient.head(path, { timeout: 120_000 });
  if (!String(response.headers['content-type']).startsWith('video/mp4'))
    throw new Error('Unexpected download content');
  return '/api' + path;
}
