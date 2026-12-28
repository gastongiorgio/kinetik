import type { RenderJob, ProductionVersion } from '@kinetik/contracts';

export interface JobStorage {
  readonly restoredId: string | null;
  reserve(id: string, revision: number): Promise<RenderJob>;
  find(id: string): Promise<RenderJob | null>;
  version(id: string): Promise<ProductionVersion | null>;
  save(expected: RenderJob, next: RenderJob): Promise<RenderJob>;
}

export type RenderAttempt = {
  jobId: string;
  version: ProductionVersion;
  signal: AbortSignal;
  progress: (value: number) => Promise<void>;
};

// A verified result certifies a complete output for this attempt and process tree exit.
export interface RenderEngine {
  readonly available: boolean;
  run(attempt: RenderAttempt): Promise<'verified' | 'failed' | 'uncertain'>;
  stopped(jobId: string): Promise<boolean>;
}
export const RENDER_ENGINE = Symbol('RENDER_ENGINE');
export const unavailableEngine: RenderEngine = {
  available: false,
  async run() {
    throw new Error('RENDER_UNAVAILABLE');
  },
  async stopped() {
    return false;
  }
};
export class RenderUnavailable extends Error {}
export class JobMissing extends Error {}

function timestamp(job: RenderJob) {
  return new Date(
    Math.max(
      Date.now(),
      Date.parse(job.cancellationRequestedAt ?? job.startedAt ?? job.createdAt)
    )
  ).toISOString();
}

export class RenderJobs {
  private tail = Promise.resolve();
  private active?: { id: string; controller: AbortController };
  constructor(
    private readonly store: JobStorage,
    private readonly engine: RenderEngine,
    private readonly reportFailure: (id: string) => void
  ) {}

  // Serialize state changes, never the engine itself.
  private serialize<T>(write: () => Promise<T>): Promise<T> {
    const result = this.tail.then(write);
    this.tail = result.then(
      () => {},
      () => {}
    );
    return result;
  }

  async get(id: string) {
    const job = await this.store.find(id);
    if (!job) throw new JobMissing();
    return job;
  }

  async generate(productionId: string, revision: number) {
    if (!this.engine.available) throw new RenderUnavailable();
    const job = await this.store.reserve(productionId, revision);
    setImmediate(() => {
      void this.execute(job.id).catch(() => this.reportFailure(job.id));
    });
    return job;
  }

  private async stopped(id: string) {
    try {
      return (await this.engine.stopped(id)) === true;
    } catch {
      return false;
    }
  }

  async onApplicationBootstrap() {
    const id = this.store.restoredId;
    if (!id) return;
    const job = await this.get(id);
    if (job.finishedAt) return;
    if (
      job.status === 'PENDING' ||
      (job.status === 'RUNNING' && (await this.stopped(id)))
    ) {
      await this.store.save(job, {
        ...job,
        status: 'INTERRUPTED',
        finishedAt: timestamp(job),
        errorCode: 'API_RESTARTED'
      });
    } else if (job.status === 'RUNNING') {
      await this.store.save(job, { ...job, errorCode: 'STOP_UNCONFIRMED' });
    }
  }

  cancel(id: string) {
    return this.serialize(async () => {
      const job = await this.get(id);
      if (job.status === 'PENDING') {
        const now = timestamp(job);
        return this.store.save(job, {
          ...job,
          status: 'CANCELLED',
          finishedAt: now,
          cancellationRequestedAt: now
        });
      }
      if (job.status !== 'RUNNING') return job;
      const requested = job.cancellationRequestedAt
        ? job
        : await this.store.save(job, {
            ...job,
            cancellationRequestedAt: timestamp(job)
          });
      if (requested.status !== 'RUNNING') return requested;
      if (this.active?.id === job.id) {
        if (!this.active.controller.signal.aborted) {
          const timer = setTimeout(() => {
            void this.serialize(async () => {
              if (this.active?.id !== job.id) return;
              const current = await this.get(job.id);
              if (
                current.status === 'RUNNING' &&
                current.cancellationRequestedAt
              )
                await this.store.save(current, {
                  ...current,
                  errorCode: 'STOP_UNCONFIRMED'
                });
            }).catch(() => this.reportFailure(job.id));
          }, 5000);
          timer.unref();
        }
        this.active.controller.abort();
        return requested;
      }
      if (await this.stopped(job.id)) {
        return this.store.save(requested, {
          ...requested,
          status: 'INTERRUPTED',
          errorCode: 'PROCESS_INTERRUPTED',
          finishedAt: timestamp(requested)
        });
      }
      return this.store.save(requested, {
        ...requested,
        errorCode: 'STOP_UNCONFIRMED'
      });
    });
  }

  private async execute(id: string) {
    const controller = new AbortController();
    const started = await this.serialize(async () => {
      const job = await this.get(id);
      if (job.status !== 'PENDING') return null;
      const running = await this.store.save(job, {
        ...job,
        status: 'RUNNING',
        startedAt: timestamp(job),
        progress: null
      });
      this.active = { id, controller };
      return running;
    });
    if (!started) return;
    let outcome: Awaited<ReturnType<RenderEngine['run']>> = 'failed';
    let launched = false;
    try {
      const version = await this.store.version(started.versionId);
      if (
        version &&
        version.id === started.versionId &&
        version.productionId === started.productionId &&
        !controller.signal.aborted
      ) {
        launched = true;
        outcome = await this.engine.run({
          jobId: id,
          version,
          signal: controller.signal,
          progress: (value) =>
            this.serialize(async () => {
              const job = await this.get(id);
              if (
                job.status !== 'RUNNING' ||
                job.cancellationRequestedAt ||
                job.errorCode ||
                !Number.isInteger(value) ||
                value < 0 ||
                value > 99 ||
                value <= (job.progress ?? -1)
              )
                return;
              await this.store.save(job, { ...job, progress: value });
            })
        });
      }
    } catch {
      outcome = launched ? 'uncertain' : 'failed';
    }
    const confirmed =
      outcome === 'verified' ||
      outcome === 'failed' ||
      (await this.stopped(id));
    await this.serialize(async () => {
      try {
        const job = await this.get(id);
        if (job.status !== 'RUNNING') return;
        if (!confirmed) {
          await this.store.save(job, { ...job, errorCode: 'STOP_UNCONFIRMED' });
          return;
        }
        const finishedAt = timestamp(job);
        if (job.cancellationRequestedAt) {
          await this.store.save(job, {
            ...job,
            status: 'CANCELLED',
            finishedAt,
            cancellationRequestedAt: job.cancellationRequestedAt,
            errorCode: null
          });
        } else if (outcome === 'verified') {
          await this.store.save(job, {
            ...job,
            status: 'COMPLETED',
            progress: 100,
            finishedAt,
            cancellationRequestedAt: null,
            errorCode: null
          });
        } else {
          await this.store.save(job, {
            ...job,
            status: 'FAILED',
            finishedAt,
            errorCode: launched ? 'RENDER_FAILED' : 'VERSION_UNAVAILABLE'
          });
        }
      } finally {
        if (this.active?.id === id) this.active = undefined;
      }
    });
  }
}
