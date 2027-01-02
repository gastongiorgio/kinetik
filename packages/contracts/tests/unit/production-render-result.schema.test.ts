import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import {
  productionRenderEntrySchema,
  renderReviewInputSchema,
  renderResultManifestSchema
} from '../../src/index.js';

const now = '2026-12-29T12:00:00.000Z';
const jobId = randomUUID(),
  versionId = randomUUID();
const manifest = {
  jobId,
  versionId,
  compositionHash: 'a'.repeat(64),
  format: 'MP4',
  sizeBytes: 100,
  checksum: 'b'.repeat(64),
  frameCount: 60,
  durationMs: 2000,
  canvas: { width: 1080, height: 1920, backgroundColor: '#000000' },
  fps: 30
};
const completed = {
  id: jobId,
  versionId,
  productionId: randomUUID(),
  status: 'COMPLETED',
  progress: 100,
  createdAt: now,
  startedAt: now,
  finishedAt: now,
  cancellationRequestedAt: null,
  errorCode: null
};
const entry = {
  job: completed,
  versionNumber: 1,
  generationNumber: 2,
  deletionPending: false,
  draftRevision: 1,
  result: manifest,
  review: null
};
describe('render result contracts', () => {
  it('requires a positive generation number independent from the version', () => {
    expect(productionRenderEntrySchema.parse(entry).generationNumber).toBe(2);
    for (const generationNumber of [undefined, 0, -1, 1.5, 2147483648]) {
      expect(
        productionRenderEntrySchema.safeParse({ ...entry, generationNumber })
          .success
      ).toBe(false);
    }
  });
  it('accepts a completed result and explicit review', () => {
    expect(productionRenderEntrySchema.parse(entry).result?.jobId).toBe(jobId);
    expect(
      productionRenderEntrySchema.safeParse({
        ...entry,
        review: { status: 'APPROVED', notes: null, reviewedAt: now }
      }).success
    ).toBe(true);
  });
  it('allows pending deletion only for rejected results without a playable file', () => {
    const pending = {
      ...entry,
      deletionPending: true,
      result: null,
      review: { status: 'REJECTED', notes: null, reviewedAt: now }
    };
    expect(productionRenderEntrySchema.safeParse(pending).success).toBe(true);
    expect(
      productionRenderEntrySchema.safeParse({ ...pending, result: manifest })
        .success
    ).toBe(false);
    expect(
      productionRenderEntrySchema.safeParse({ ...pending, review: null })
        .success
    ).toBe(false);
  });
  it('keeps completed entries with missing files visible', () => {
    expect(
      productionRenderEntrySchema.safeParse({ ...entry, result: null }).success
    ).toBe(true);
  });
  it('rejects a result for another job or version and non-completed jobs', () => {
    expect(
      productionRenderEntrySchema.safeParse({
        ...entry,
        result: { ...manifest, versionId: randomUUID() }
      }).success
    ).toBe(false);
    expect(
      productionRenderEntrySchema.safeParse({
        ...entry,
        job: {
          ...completed,
          status: 'PENDING',
          progress: 0,
          startedAt: null,
          finishedAt: null
        }
      }).success
    ).toBe(false);
  });
  it('validates checksums, sizes and explicit decisions', () => {
    expect(
      renderResultManifestSchema.safeParse({ ...manifest, checksum: 'broken' })
        .success
    ).toBe(false);
    expect(
      renderResultManifestSchema.safeParse({ ...manifest, sizeBytes: 0 })
        .success
    ).toBe(false);
    expect(
      renderReviewInputSchema.safeParse({ status: 'APPROVED', jobId }).success
    ).toBe(false);
    expect(
      renderReviewInputSchema.safeParse({ status: 'UNKNOWN' }).success
    ).toBe(false);
    expect(
      renderReviewInputSchema.safeParse({
        status: 'REJECTED',
        notes: 'x'.repeat(1001)
      }).success
    ).toBe(false);
  });
});
