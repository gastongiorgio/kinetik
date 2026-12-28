import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { DataSource } from 'typeorm';
import {
  getTotalDurationMs,
  mediaFileMetadataSchema,
  productionVersionSchema,
  type MediaFileMetadata
} from '@kinetik/contracts';
import type { LocalMediaFileStorage } from '../../resources/infrastructure/storage/local-media-file-storage.js';
import type { RenderAttempt } from '../application/render-jobs.js';
import { renderResources } from '../application/render-resources.js';

type Reservation = {
  hash: string;
  id: string | null;
  key: string;
  size: string;
  checksum: string;
  metadata: unknown;
};
type PreparedAsset = { filename: string; metadata: MediaFileMetadata };
export class RenderInputError extends Error {
  constructor(
    readonly code:
      | 'INVALID_VERSION'
      | 'UNSUPPORTED_OUTPUT'
      | 'INVALID_RESERVATION'
      | 'INVALID_FILE'
  ) {
    super(code);
  }
}

async function copyVerified(
  source: string,
  target: string,
  file: Reservation,
  signal: AbortSignal
) {
  const expected = Number(file.size);
  if (!Number.isSafeInteger(expected) || expected < 1)
    throw new RenderInputError('INVALID_FILE');
  const hash = createHash('sha256');
  let bytes = 0;
  await pipeline(
    createReadStream(source),
    new Transform({
      transform(chunk: Buffer, _encoding, done) {
        bytes += chunk.length;
        if (bytes > expected) return done(new RenderInputError('INVALID_FILE'));
        hash.update(chunk);
        done(null, chunk);
      }
    }),
    createWriteStream(target, { flags: 'wx', mode: 0o600 }),
    { signal }
  );
  if (bytes !== expected || hash.digest('hex') !== file.checksum.toLowerCase())
    throw new RenderInputError('INVALID_FILE');
}

export class LocalRenderInputs {
  constructor(
    private readonly db: Pick<DataSource, 'query'>,
    private readonly storage: Pick<LocalMediaFileStorage, 'getManagedPath'>
  ) {}
  async prepare({
    jobId,
    version,
    signal
  }: Pick<RenderAttempt, 'jobId' | 'version' | 'signal'>) {
    signal.throwIfAborted();
    const snapshot = productionVersionSchema.parse(version);
    const composition = snapshot.composition;
    if (composition.mode !== 'TEMPORAL' || composition.output.format !== 'MP4')
      throw new RenderInputError('UNSUPPORTED_OUTPUT');
    const durationMs = getTotalDurationMs(composition.scenes);
    const frames =
      (BigInt(durationMs) * BigInt(composition.timing.fps) + 999n) / 1000n;
    if (frames > BigInt(Number.MAX_SAFE_INTEGER))
      throw new RenderInputError('UNSUPPORTED_OUTPUT');
    const hash = createHash('sha256')
      .update(JSON.stringify(composition))
      .digest('hex');
    if (hash !== snapshot.hash) throw new RenderInputError('INVALID_VERSION');

    // El LEFT JOIN distingue un trabajo sin archivos de una reserva inexistente.
    const rows: Reservation[] = await this.db.query(
      `SELECT v.hash, f.id, f.storage_key AS key, f.size_bytes AS size, f.checksum, f.metadata
 FROM production_jobs j JOIN production_versions v ON v.id=j.version_id
 LEFT JOIN render_file_reservations r ON r.job_id=j.id
 LEFT JOIN asset_files f ON f.id=r.file_id AND f.availability='AVAILABLE'
 WHERE j.id=$1 AND j.status='RUNNING' AND j.cancellation_requested_at IS NULL
 AND v.id=$2 AND v.production_id=$3 AND v.draft_revision=$4 AND v.version_number=$5`,
      [
        jobId,
        snapshot.id,
        snapshot.productionId,
        snapshot.draftRevision,
        snapshot.versionNumber
      ]
    );
    if (!rows.length || rows[0].hash !== hash)
      throw new RenderInputError('INVALID_RESERVATION');
    const files = new Map(rows.map((row) => [row.id, row]));
    const resources = renderResources(composition);
    if (
      resources.length === 0
        ? rows.length !== 1 || rows[0].id !== null
        : files.size !==
          new Set(resources.map((r) => r.assetFileId?.toLowerCase())).size
    )
      throw new RenderInputError('INVALID_RESERVATION');
    signal.throwIfAborted();
    const directory = await mkdtemp(join(tmpdir(), 'kinetik-render-'));
    const dispose = () =>
      rm(directory, { recursive: true, force: true, maxRetries: 3 });
    try {
      const assets = new Map<string, PreparedAsset>();
      const copies = new Map<string, PreparedAsset>();
      for (const resource of resources) {
        signal.throwIfAborted();
        const id = resource.assetFileId?.toLowerCase();
        const file = id && files.get(id);
        if (
          !id ||
          !file ||
          file.checksum.toLowerCase() !== resource.checksum.toLowerCase()
        )
          throw new RenderInputError('INVALID_RESERVATION');
        const metadata = mediaFileMetadataSchema.parse(file.metadata);
        if (
          metadata.mediaType !== resource.mediaType ||
          ('durationMs' in resource &&
            resource.durationMs !== null &&
            'durationMs' in metadata &&
            resource.durationMs !== metadata.durationMs)
        )
          throw new RenderInputError('INVALID_FILE');
        let copy = copies.get(id);
        if (!copy) {
          const filename = id + '.' + metadata.format.toLowerCase();
          const source = await this.storage.getManagedPath(file.key);
          await copyVerified(source, join(directory, filename), file, signal);
          copy = { filename, metadata };
          copies.set(id, copy);
        }
        assets.set(resource.id.toLowerCase(), copy);
      }
      signal.throwIfAborted();
      // El adaptador elimina el directorio solo después de confirmar la detención.
      return {
        directory,
        composition,
        durationMs,
        frameCount: Number(frames),
        assets,
        dispose
      };
    } catch (error) {
      await dispose();
      signal.throwIfAborted();
      if (error instanceof RenderInputError) throw error;
      throw new RenderInputError('INVALID_FILE');
    }
  }
}
