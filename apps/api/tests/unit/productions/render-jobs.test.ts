import { randomUUID } from 'node:crypto';
import { describe, it, expect, vi } from 'vitest';
import {
  renderJobSchema,
  type RenderJob,
  type ProductionVersion
} from '@kinetik/contracts';
import {
  RenderJobs,
  RenderUnavailable,
  unavailableEngine,
  type RenderEngine,
  type JobStorage
} from '../../../src/productions/application/render-jobs.js';

function fixture(
  run: RenderEngine['run'],
  stopped: RenderEngine['stopped'] = async () => true
) {
  const pending = {
    id: randomUUID(),
    productionId: randomUUID(),
    versionId: randomUUID(),
    createdAt: new Date().toISOString(),
    status: 'PENDING',
    progress: 0,
    startedAt: null,
    finishedAt: null,
    cancellationRequestedAt: null,
    errorCode: null
  } as const;
  let current: RenderJob = pending;
  const store: JobStorage = {
    restoredId: pending.id,
    reserve: vi.fn(async () => pending),
    async find() {
      return current;
    },
    async version() {
      return {
        id: pending.versionId,
        productionId: pending.productionId
      } as ProductionVersion;
    },
    async save(expected, next) {
      expect(expected).toEqual(current);
      current = renderJobSchema.parse(next);
      return current;
    }
  };
  const report = vi.fn();
  const jobs = new RenderJobs(store, { available: true, run, stopped }, report);
  return {
    jobs,
    store,
    pending,
    read: () => current,
    report,
    start: () => jobs.generate(pending.productionId, 1)
  };
}
describe('RenderJobs', () => {
  it('refuses unavailable engines before reservation', async () => {
    const { store, pending } = fixture(async () => 'failed');
    await expect(
      new RenderJobs(store, unavailableEngine, vi.fn()).generate(
        pending.productionId,
        1
      )
    ).rejects.toThrow(RenderUnavailable);
    expect(store.reserve).not.toHaveBeenCalled();
  });
  it('cancels before launch without starting an engine', async () => {
    const run = vi.fn<RenderEngine['run']>();
    const { jobs, start, read } = fixture(run);
    const job = await start();
    await jobs.cancel(job.id);
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(run).not.toHaveBeenCalled();
    expect(read().status).toBe('CANCELLED');
  });
  it('keeps progress monotonic and reserves 100 for verified output', async () => {
    const { start, read, pending } = fixture(
      async ({ jobId, progress, version }) => {
        expect(jobId).toBe(pending.id);
        expect(version.id).toBe(pending.versionId);
        for (const n of [53, 10, 100, 99.5]) await progress(n);
        expect(read().progress).toBe(53);
        return 'verified';
      }
    );
    expect((await start()).status).toBe('PENDING');
    await vi.waitFor(() =>
      expect(read()).toMatchObject({ status: 'COMPLETED', progress: 100 })
    );
  });
  it('keeps a running job protected until exit, even after cancellation', async () => {
    let finish!: () => void;
    const waiting = new Promise<'verified'>((resolve) => {
      finish = () => resolve('verified');
    });
    let signal: AbortSignal | undefined;
    const { start, jobs, read } = fixture(async (attempt) => {
      signal = attempt.signal;
      return waiting;
    });
    const job = await start();
    await vi.waitFor(() => expect(signal).toBeDefined());
    expect((await jobs.cancel(job.id)).status).toBe('RUNNING');
    expect(signal?.aborted).toBe(true);
    finish();
    await vi.waitFor(() => expect(read().status).toBe('CANCELLED'));
  });
  it('does not expose engine exception details', async () => {
    const { start, read } = fixture(async () => {
      throw new Error('private path');
    });
    await start();
    await vi.waitFor(() =>
      expect(read()).toMatchObject({
        status: 'FAILED',
        errorCode: 'RENDER_FAILED'
      })
    );
  });
  it('preserves reservations if exit cannot be verified and allows another check', async () => {
    let stopped = false;
    const { start, read, jobs } = fixture(
      async () => 'uncertain',
      async () => stopped
    );
    const job = await start();
    await vi.waitFor(() => expect(read().errorCode).toBe('STOP_UNCONFIRMED'));
    expect((await jobs.cancel(job.id)).status).toBe('RUNNING');
    stopped = true;
    expect((await jobs.cancel(job.id)).status).toBe('INTERRUPTED');
  });
  it.each([false, true])(
    'reconciles running jobs only with evidence of exit (%s)',
    async (stopped) => {
      const run = vi.fn<RenderEngine['run']>();
      const { jobs, pending, store, read } = fixture(run, async () => stopped);
      await store.save(pending, {
        ...pending,
        status: 'RUNNING',
        startedAt: pending.createdAt
      });
      await jobs.onApplicationBootstrap();
      expect(read().status).toBe(stopped ? 'INTERRUPTED' : 'RUNNING');
      expect(read().errorCode).toBe(
        stopped ? 'API_RESTARTED' : 'STOP_UNCONFIRMED'
      );
      expect(run).not.toHaveBeenCalled();
    }
  );
});
