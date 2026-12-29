import { renderResultManifestSchema } from '@kinetik/contracts';
import { createReadStream, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { EnvironmentVariables } from '../../config/env.schema.js';
import type { MediaFileStorage } from '../../resources/application/ports/media-file-storage.js';
import { ProcessTerminationError } from '../../shared/infrastructure/process/process-termination-error.js';
import type {
  RenderAttempt,
  RenderEngine
} from '../application/render-jobs.js';
import { unavailableEngine } from '../application/render-jobs.js';
import type { LocalRenderInputs } from './local-render-inputs.js';
import { renderMp4, type LocalEngines } from './render-mp4.js';

export function renderResultKeys(productionId: string, jobId: string) {
  const base = `productions/${productionId.toLowerCase()}/renders/${jobId.toLowerCase()}`;
  return { video: base + '/result.mp4', manifest: base + '/manifest.json' };
}

type RenderConfiguration = Pick<
  EnvironmentVariables,
  'FFMPEG_PATH' | 'FFPROBE_PATH' | 'RENDER_HYPERFRAMES_CLI' | 'RENDER_FONT_ROOT'
>;

export function configuredRenderEngine(
  config: RenderConfiguration,
  inputs: Pick<LocalRenderInputs, 'prepare'>,
  storage: MediaFileStorage,
  warn: (message: string) => void
): RenderEngine {
  const {
    FFMPEG_PATH: ffmpeg,
    FFPROBE_PATH: ffprobe,
    RENDER_HYPERFRAMES_CLI: hyperframesCli,
    RENDER_FONT_ROOT: fontRoot
  } = config;
  if (!ffmpeg || !ffprobe || !hyperframesCli || !fontRoot)
    return unavailableEngine;
  try {
    if (
      ![ffmpeg, ffprobe, hyperframesCli].every((path) =>
        statSync(path).isFile()
      ) ||
      !statSync(fontRoot).isDirectory()
    )
      return unavailableEngine;
  } catch {
    return unavailableEngine;
  }
  return new LocalRenderEngine(
    inputs,
    storage,
    { ffmpeg, ffprobe, hyperframesCli, fontRoot },
    warn
  );
}

export class LocalRenderEngine implements RenderEngine {
  readonly available = true;
  private lastStopped: string | undefined;

  constructor(
    private readonly inputs: Pick<LocalRenderInputs, 'prepare'>,
    private readonly storage: MediaFileStorage,
    private readonly engines: LocalEngines,
    private readonly warn: (message: string) => void,
    private readonly render: typeof renderMp4 = renderMp4
  ) {}

  async stopped(id: string) {
    // Nunca inferir la terminación de un intento de una ejecución anterior de la API.
    return this.lastStopped === id;
  }

  async run(attempt: RenderAttempt): ReturnType<RenderEngine['run']> {
    this.lastStopped = undefined;
    const { jobId, version, signal } = attempt;
    const keys = renderResultKeys(version.productionId, jobId);
    let prepared: Awaited<ReturnType<LocalRenderInputs['prepare']>> | undefined;
    let uncertain = false;
    let verified = false;
    const staged: string[] = [];
    const published: string[] = [];
    const stage = async (source: Readable, limit: number) => {
      signal.throwIfAborted();
      const file = await this.storage.stage(source, limit);
      staged.push(file.id);
      signal.throwIfAborted();
      return file;
    };
    const publish = async (id: string, key: string) => {
      signal.throwIfAborted();
      await this.storage.publish(id, key);
      published.push(key);
      signal.throwIfAborted();
    };
    const cleanup = async (operation: () => Promise<void>) => {
      try {
        await operation();
      } catch {
        this.warn('Render cleanup failed for ' + jobId);
      }
    };
    try {
      prepared = await this.inputs.prepare(attempt);
      const result = await this.render(
        prepared,
        this.engines,
        signal,
        attempt.progress
      );
      signal.throwIfAborted();
      const video = await stage(
        Readable.from(
          (async function* () {
            for await (const chunk of createReadStream(result)) {
              signal.throwIfAborted();
              yield chunk;
            }
          })()
        ),
        Number.MAX_SAFE_INTEGER
      );
      const manifest = Buffer.from(
        JSON.stringify(
          renderResultManifestSchema.parse({
            jobId,
            versionId: version.id,
            compositionHash: version.hash,
            format: 'MP4',
            sizeBytes: video.sizeBytes,
            checksum: video.checksum,
            frameCount: prepared.frameCount,
            durationMs: prepared.durationMs,
            canvas: prepared.composition.canvas,
            fps: prepared.composition.timing.fps
          })
        )
      );
      const record = await stage(Readable.from([manifest]), manifest.length);
      await publish(video.id, keys.video);
      await publish(record.id, keys.manifest);
      verified = true;
      return 'verified';
    } catch (error) {
      uncertain = error instanceof ProcessTerminationError;
      this.warn(
        (uncertain
          ? 'Render termination unconfirmed for '
          : 'Render failed for ') + jobId
      );
      return uncertain ? 'uncertain' : 'failed';
    } finally {
      if (!verified) {
        for (const key of published.reverse())
          await cleanup(() => this.storage.remove(key));
      }
      for (const id of staged) await cleanup(() => this.storage.discard(id));
      if (!uncertain) {
        if (prepared) await cleanup(prepared.dispose);
        this.lastStopped = jobId;
      }
    }
  }
}
