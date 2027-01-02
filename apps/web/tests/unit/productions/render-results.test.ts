import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';
import {
  cancelVideo,
  deleteVideo,
  generateVideo,
  getRenderHistory,
  prepareVideoDownload,
  renderVideoUrl,
  reviewVideo
} from '@/lib/api/render-results';

const id = (n: number) =>
  '550e8400-e29b-41d4-a716-' + String(n).padStart(12, '0');
const productionId = id(1),
  jobId = id(2),
  versionId = id(3);
const now = '2026-12-29T12:00:00.000Z';
const path = '/jobs/' + jobId;
const job = {
  id: jobId,
  productionId,
  versionId,
  status: 'COMPLETED',
  progress: 100,
  createdAt: now,
  startedAt: now,
  finishedAt: now,
  cancellationRequestedAt: null,
  errorCode: null
};
const entry = {
  job,
  versionNumber: 2,
  generationNumber: 2,
  deletionPending: false,
  draftRevision: 4,
  result: {
    jobId,
    versionId,
    format: 'MP4',
    compositionHash: 'a'.repeat(64),
    checksum: 'b'.repeat(64),
    sizeBytes: 100,
    frameCount: 60,
    durationMs: 2000,
    fps: 30,
    canvas: { width: 1080, height: 1920, backgroundColor: '#000000' }
  },
  review: null
};
afterEach(() => {
  vi.restoreAllMocks();
});

describe('Render results HTTP', () => {
  it('loads only this production history and supports abort', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [entry] });
    const signal = new AbortController().signal;
    expect(await getRenderHistory(productionId, signal)).toEqual([entry]);
    expect(get).toHaveBeenCalledWith(
      '/productions/' + productionId + '/render-jobs',
      { signal }
    );
    get.mockResolvedValue({
      data: [{ ...entry, job: { ...job, productionId: id(4) } }]
    });
    await expect(getRenderHistory(productionId)).rejects.toThrow();
  });
  it('starts only the saved revision and verifies production identity', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: job });
    expect(await generateVideo(productionId, 4)).toEqual(job);
    expect(post).toHaveBeenCalledWith(
      '/productions/' + productionId + '/generate',
      { expectedRevision: 4 }
    );
    await expect(generateVideo(productionId, 0)).rejects.toThrow();
    expect(post).toHaveBeenCalledTimes(1);
    await expect(generateVideo(id(4), 4)).rejects.toThrow();
  });
  it('deletes only the selected result and requires a 204 response', async () => {
    const remove = vi
      .spyOn(apiClient, 'delete')
      .mockResolvedValue({ status: 204 });
    await deleteVideo(jobId);
    expect(remove).toHaveBeenCalledExactlyOnceWith(path + '/result', {
      timeout: 120_000
    });
    await expect(deleteVideo('invalid')).rejects.toThrow();
    expect(remove).toHaveBeenCalledTimes(1);
    remove.mockResolvedValue({ status: 200 });
    await expect(deleteVideo(jobId)).rejects.toThrow();
  });
  it('cancels only the requested job', async () => {
    const post = vi.spyOn(apiClient, 'post').mockResolvedValue({ data: job });
    expect(await cancelVideo(productionId, jobId)).toEqual(job);
    expect(post).toHaveBeenCalledWith(path + '/cancel');
    await expect(cancelVideo(productionId, id(4))).rejects.toThrow();
  });
  it('requires the server to confirm the selected result and review', async () => {
    const accepted = {
      ...entry,
      review: { status: 'APPROVED', notes: null, reviewedAt: now }
    };
    const put = vi
      .spyOn(apiClient, 'put')
      .mockResolvedValue({ data: accepted });
    expect(
      await reviewVideo(productionId, jobId, { status: 'APPROVED' })
    ).toEqual(accepted);
    expect(put).toHaveBeenCalledWith(
      path + '/review',
      { status: 'APPROVED' },
      { timeout: 120_000 }
    );
    await expect(
      reviewVideo(productionId, jobId, { status: 'REJECTED' })
    ).rejects.toThrow();
  });
  it('uses same-origin media and checks download availability', async () => {
    const head = vi
      .spyOn(apiClient, 'head')
      .mockResolvedValue({ headers: { 'content-type': 'video/mp4' } });
    expect(renderVideoUrl(jobId)).toBe('/api' + path + '/result');
    expect(await prepareVideoDownload(jobId)).toBe('/api' + path + '/export');
    expect(head).toHaveBeenCalledWith(path + '/export', { timeout: 120_000 });
    head.mockResolvedValue({ headers: { 'content-type': 'application/json' } });
    await expect(prepareVideoDownload(jobId)).rejects.toThrow();
    expect(() => renderVideoUrl('../unsafe')).toThrow();
  });
});
