import { open, type FileHandle } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  productionRenderEntrySchema,
  renderResultManifestSchema,
  type RenderResultManifest,
  type RenderReviewInput
} from '@kinetik/contracts';
import type { LocalMediaFileStorage } from '../../resources/infrastructure/storage/local-media-file-storage.js';
import { renderResultKeys } from '../infrastructure/local-render-engine.js';
import type {
  RenderJobStore,
  RenderResultRecord
} from '../infrastructure/persistence/render-job.store.js';

export class RenderResultError extends Error {
  constructor(
    readonly code:
      | 'NOT_FOUND'
      | 'NOT_COMPLETED'
      | 'UNAVAILABLE'
      | 'NOT_APPROVED'
      | 'NOT_REJECTED'
      | 'DELETION_PENDING'
      | 'DELETE_FAILED'
  ) {
    super(code);
  }
}

export class RenderResults {
  constructor(
    private readonly store: Pick<
      RenderJobStore,
      | 'listResults'
      | 'findResult'
      | 'saveReview'
      | 'beginResultDeletion'
      | 'finishResultDeletion'
    >,
    private readonly storage: Pick<
      LocalMediaFileStorage,
      'getManagedPath' | 'remove'
    >
  ) {}

  private async record(id: string) {
    const record = await this.store.findResult(id);
    if (!record) throw new RenderResultError('NOT_FOUND');
    if (record.deletionPending) throw new RenderResultError('DELETION_PENDING');
    if (record.job.status !== 'COMPLETED')
      throw new RenderResultError('NOT_COMPLETED');
    return record;
  }

  private async openResult(
    record: RenderResultRecord
  ): Promise<{ manifest: RenderResultManifest; handle: FileHandle }> {
    const keys = renderResultKeys(record.job.productionId, record.job.id);
    let handle: FileHandle | undefined;
    try {
      const manifestHandle = await open(
        await this.storage.getManagedPath(keys.manifest),
        'r'
      );
      let manifest: RenderResultManifest;
      try {
        const stat = await manifestHandle.stat();
        if (!stat.isFile() || stat.size > 16384)
          throw new Error('Invalid manifest');
        manifest = renderResultManifestSchema.parse(
          JSON.parse(await manifestHandle.readFile('utf8'))
        );
      } finally {
        await manifestHandle.close();
      }
      if (
        manifest.jobId !== record.job.id ||
        manifest.versionId !== record.job.versionId ||
        manifest.compositionHash !== record.compositionHash
      )
        throw new Error('Invalid result identity');
      handle = await open(await this.storage.getManagedPath(keys.video), 'r');
      const stat = await handle.stat();
      if (!stat.isFile() || stat.size !== manifest.sizeBytes)
        throw new Error('Invalid result size');
      return { manifest, handle };
    } catch {
      await handle?.close();
      throw new RenderResultError('UNAVAILABLE');
    }
  }

  private async entry(record: RenderResultRecord) {
    let result: RenderResultManifest | null = null;
    if (record.job.status === 'COMPLETED' && !record.deletionPending) {
      try {
        const opened = await this.openResult(record);
        await opened.handle.close();
        result = opened.manifest;
      } catch (error) {
        if (!(error instanceof RenderResultError)) throw error;
      }
    }
    return productionRenderEntrySchema.parse({
      job: record.job,
      versionNumber: record.versionNumber,
      generationNumber: record.generationNumber,
      draftRevision: record.draftRevision,
      result,
      review: record.review,
      deletionPending: record.deletionPending
    });
  }

  async list(productionId: string) {
    const records = await this.store.listResults(productionId);
    if (!records) throw new RenderResultError('NOT_FOUND');
    const result = [];
    // Limitar los archivos abiertos simultáneamente.
    for (const record of records) result.push(await this.entry(record));
    return result;
  }

  private async checkChecksum(
    handle: FileHandle,
    manifest: RenderResultManifest
  ) {
    const hash = createHash('sha256');
    try {
      for await (const chunk of handle.createReadStream({
        start: 0,
        autoClose: false
      }))
        hash.update(chunk as Buffer);
      if (hash.digest('hex') !== manifest.checksum)
        throw new Error('File changed');
    } catch {
      throw new RenderResultError('UNAVAILABLE');
    }
  }

  async review(id: string, input: RenderReviewInput) {
    const record = await this.record(id);
    if (input.status === 'APPROVED') {
      const opened = await this.openResult(record);
      try {
        await this.checkChecksum(opened.handle, opened.manifest);
      } finally {
        await opened.handle.close();
      }
    }
    if (!(await this.store.saveReview(id, input))) {
      await this.record(id);
      throw new RenderResultError('NOT_COMPLETED');
    }
    return this.entry(await this.record(id));
  }

  async deleteRejected(id: string): Promise<void> {
    const target = await this.store.beginResultDeletion(id);
    if (!target) {
      if (!(await this.store.findResult(id)))
        throw new RenderResultError('NOT_FOUND');
      throw new RenderResultError('NOT_REJECTED');
    }
    if (target.deleted) return;
    const keys = renderResultKeys(target.productionId, id);
    try {
      // remove is idempotent and only accepts managed regular files.
      await this.storage.remove(keys.video);
      await this.storage.remove(keys.manifest);
      if (!(await this.store.finishResultDeletion(id)))
        throw new Error('Deletion not confirmed');
    } catch {
      // A partial failure leaves a durable intent, so the same request can resume.
      throw new RenderResultError('DELETE_FAILED');
    }
  }

  async content(id: string, download: boolean) {
    const record = await this.record(id);
    if (download && record.review?.status !== 'APPROVED')
      throw new RenderResultError('NOT_APPROVED');
    const opened = await this.openResult(record);
    try {
      if (download) await this.checkChecksum(opened.handle, opened.manifest);
      return opened;
    } catch (error) {
      await opened.handle.close();
      throw error;
    }
  }
}
