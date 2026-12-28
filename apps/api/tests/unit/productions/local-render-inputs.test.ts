import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile, readFile, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import {
  compositionDocumentSchema,
  type TemporalCompositionDocument
} from '@kinetik/contracts';
import { LocalRenderInputs } from '../../../src/productions/infrastructure/local-render-inputs.js';

const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function fixture(enabled = true) {
  const file = randomUUID(),
    resource = randomUUID(),
    checksum = digest('abc');
  const doc: TemporalCompositionDocument = {
    schemaVersion: 1,
    contentType: 'REEL',
    mode: 'TEMPORAL',
    canvas: { width: 1080, height: 1920, backgroundColor: '#FFFFFF' },
    safeArea: {
      enabled: false,
      margins: { top: 0, left: 0, right: 0, bottom: 0 }
    },
    timing: { fps: 30 },
    scenes: [1001, 1001].map((durationMs) => ({
      id: randomUUID(),
      name: 'Escena',
      durationMs,
      layers: []
    })),
    output: { format: 'MP4' },
    resources: [
      {
        id: resource,
        assetFileId: file,
        name: 'Voz',
        mediaType: 'AUDIO',
        checksum,
        durationMs: 3000
      }
    ],
    tracks: [
      {
        id: randomUUID(),
        name: 'Voz',
        type: 'AUDIO',
        purpose: 'NARRATION',
        enabled,
        items: [
          {
            id: randomUUID(),
            resourceId: resource,
            startMs: 0,
            sourceStartMs: 0,
            durationMs: 1000,
            gain: 1
          }
        ]
      }
    ]
  };
  const composition = compositionDocumentSchema.parse(doc);
  const hash = digest(JSON.stringify(composition));
  const version = {
    id: randomUUID(),
    productionId: randomUUID(),
    versionNumber: 1,
    draftRevision: 1,
    createdAt: new Date().toISOString(),
    composition,
    hash
  };
  const row = {
    id: file,
    key: 'library/' + file,
    size: '3',
    checksum,
    hash,
    metadata: {
      format: 'MP3',
      mediaType: 'AUDIO',
      audioCodec: 'mp3',
      durationMs: 3000,
      channels: 1,
      sampleRate: 44100
    }
  };
  const query = vi.fn().mockResolvedValue([row]);
  const getManagedPath = vi.fn();
  const controller = new AbortController();
  return {
    file,
    resource,
    row,
    query,
    getManagedPath,
    controller,
    attempt: { jobId: randomUUID(), signal: controller.signal, version },
    inputs: new LocalRenderInputs({ query }, { getManagedPath })
  };
}
describe('LocalRenderInputs', () => {
  it('uses the full timeline and skips disabled resources', async () => {
    const f = fixture(false);
    f.query.mockResolvedValue([{ hash: f.row.hash, id: null }]);
    const ready = await f.inputs.prepare(f.attempt);
    try {
      expect(ready.durationMs).toBe(2002);
      expect(ready.frameCount).toBe(61);
      expect(ready.assets.size).toBe(0);
      expect(f.getManagedPath).not.toHaveBeenCalled();
    } finally {
      await ready.dispose();
    }
    await expect(stat(ready.directory)).rejects.toMatchObject({
      code: 'ENOENT'
    });
  });
  it('rejects changed snapshots before reading any file', async () => {
    const f = fixture();
    f.attempt.version.composition.canvas.width = 720;
    await expect(f.inputs.prepare(f.attempt)).rejects.toMatchObject({
      code: 'INVALID_VERSION'
    });
    expect(f.query).not.toHaveBeenCalled();
  });
  it('respects cancellation before querying storage', async () => {
    const f = fixture();
    f.controller.abort();
    await expect(f.inputs.prepare(f.attempt)).rejects.toMatchObject({
      name: 'AbortError'
    });
    expect(f.query).not.toHaveBeenCalled();
  });
  it.each(['job', 'reservation', 'checksum'])(
    'rejects a mismatched %s',
    async (kind) => {
      const f = fixture();
      f.query.mockResolvedValue(
        kind === 'job'
          ? []
          : [
              {
                ...f.row,
                ...(kind === 'checksum'
                  ? { checksum: digest('xyz') }
                  : { id: randomUUID() })
              }
            ]
      );
      await expect(f.inputs.prepare(f.attempt)).rejects.toMatchObject({
        code: 'INVALID_RESERVATION'
      });
      expect(f.getManagedPath).not.toHaveBeenCalled();
    }
  );
  it.each(['abc', 'xyz', 'ab', 'abcd'])(
    'verifies the staged bytes of %s',
    async (data) => {
      const f = fixture();
      const dir = await mkdtemp(join(tmpdir(), 'kinetik-source-'));
      try {
        const path = join(dir, 'input');
        await writeFile(path, data);
        f.getManagedPath.mockResolvedValue(path);
        if (data !== 'abc') {
          await expect(f.inputs.prepare(f.attempt)).rejects.toMatchObject({
            code: 'INVALID_FILE'
          });
          return;
        }
        const ready = await f.inputs.prepare(f.attempt);
        try {
          await writeFile(path, 'xyz');
          expect(
            await readFile(join(ready.directory, f.file + '.mp3'), 'utf8')
          ).toBe('abc');
          expect(ready.assets.get(f.resource)?.filename).toBe(f.file + '.mp3');
        } finally {
          await ready.dispose();
        }
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  );
});
