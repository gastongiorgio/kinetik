import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { example } from '../../fixtures/productions/render-example.js';
import { LocalMediaFileStorage } from '../../../src/resources/infrastructure/storage/local-media-file-storage.js';
import {
  LocalRenderEngine,
  configuredRenderEngine,
  renderResultKeys
} from '../../../src/productions/infrastructure/local-render-engine.js';
import { ProcessTerminationError } from '../../../src/shared/infrastructure/process/process-termination-error.js';
import type { RenderAttempt } from '../../../src/productions/application/render-jobs.js';

async function withFixture(
  run: (f: Awaited<ReturnType<typeof fixture>>) => Promise<void>
) {
  const f = await fixture();
  try {
    await run(f);
  } finally {
    await rm(f.directory, { recursive: true, force: true });
  }
}
async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'kinetik-engine-test-'));
  const prepared = example(directory);
  const dispose = vi.fn(async () => {});
  prepared.dispose = dispose;
  const inputs = { prepare: vi.fn(async () => prepared) };
  const output = join(directory, 'result.mp4');
  // El adaptador de render se simula; la publicación usa el almacenamiento real.
  await writeFile(output, 'verified fixture');
  const render = vi.fn(async () => output);
  const storage = new LocalMediaFileStorage(join(directory, 'storage'));
  const publish = vi.spyOn(storage, 'publish');
  const discard = vi.spyOn(storage, 'discard');
  const controller = new AbortController();
  const attempt: RenderAttempt = {
    jobId: randomUUID(),
    signal: controller.signal,
    progress: vi.fn(async () => {}),
    version: {
      id: randomUUID(),
      productionId: randomUUID(),
      draftRevision: 1,
      versionNumber: 1,
      createdAt: new Date().toISOString(),
      composition: prepared.composition,
      hash: createHash('sha256')
        .update(JSON.stringify(prepared.composition))
        .digest('hex')
    }
  };
  const keys = renderResultKeys(attempt.version.productionId, attempt.jobId);
  const engine = new LocalRenderEngine(
    inputs,
    storage,
    {
      hyperframesCli: '',
      ffmpeg: '',
      ffprobe: '',
      fontRoot: ''
    },
    vi.fn(),
    render
  );
  return {
    directory,
    engine,
    attempt,
    storage,
    inputs,
    keys,
    render,
    dispose,
    controller,
    publish,
    discard
  };
}
describe('LocalRenderEngine', () => {
  it('publishes verified bytes and manifest, and preserves an earlier attempt', () =>
    withFixture(async (f) => {
      expect(await f.engine.run(f.attempt)).toBe('verified');
      const bytes = await readFile(
        await f.storage.getManagedPath(f.keys.video)
      );
      expect(bytes.toString()).toBe('verified fixture');
      const manifest = JSON.parse(
        await readFile(await f.storage.getManagedPath(f.keys.manifest), 'utf8')
      );
      expect(manifest).toMatchObject({
        jobId: f.attempt.jobId,
        versionId: f.attempt.version.id,
        compositionHash: f.attempt.version.hash,
        sizeBytes: bytes.length,
        checksum: createHash('sha256').update(bytes).digest('hex'),
        frameCount: 60
      });
      const another = { ...f.attempt, jobId: randomUUID() };
      expect(await f.engine.run(another)).toBe('verified');
      expect(await f.engine.run(f.attempt)).toBe('failed');
      expect(
        await readFile(await f.storage.getManagedPath(f.keys.video))
      ).toEqual(bytes);
      expect(f.dispose).toHaveBeenCalledTimes(3);
    }));
  it('removes partial publication without reporting success', () =>
    withFixture(async (f) => {
      const original = LocalMediaFileStorage.prototype.publish.bind(f.storage);
      f.publish.mockImplementation(async (id, key) => {
        if (key === f.keys.manifest) throw new Error('disk failure');
        await original(id, key);
      });
      expect(await f.engine.run(f.attempt)).toBe('failed');
      await expect(
        f.storage.getManagedPath(f.keys.video)
      ).rejects.toMatchObject({ code: 'NOT_FOUND' });
      expect(f.discard).toHaveBeenCalledTimes(2);
      expect(f.dispose).toHaveBeenCalledOnce();
      expect(await f.engine.stopped(f.attempt.jobId)).toBe(true);
    }));
  it('does not publish on cancellation', () =>
    withFixture(async (f) => {
      f.render.mockImplementationOnce(async () => {
        f.controller.abort();
        return join(f.directory, 'result.mp4');
      });
      expect(await f.engine.run(f.attempt)).toBe('failed');
      expect(f.publish).not.toHaveBeenCalled();
      expect(f.dispose).toHaveBeenCalledOnce();
    }));
  it('keeps temporary inputs when termination cannot be confirmed', () =>
    withFixture(async (f) => {
      f.render.mockRejectedValueOnce(new ProcessTerminationError(123));
      expect(await f.engine.run(f.attempt)).toBe('uncertain');
      expect(await f.engine.stopped(f.attempt.jobId)).toBe(false);
      expect(f.dispose).not.toHaveBeenCalled();
      expect(f.publish).not.toHaveBeenCalled();
    }));
  it('does not expose an engine with missing configuration', () =>
    withFixture(async (f) => {
      const engine = configuredRenderEngine(
        {
          FFMPEG_PATH: undefined,
          FFPROBE_PATH: undefined,
          RENDER_HYPERFRAMES_CLI: undefined,
          RENDER_FONT_ROOT: undefined
        },
        f.inputs,
        f.storage,
        vi.fn()
      );
      expect(engine.available).toBe(false);
      expect(await engine.stopped(f.attempt.jobId)).toBe(false);
    }));
});
