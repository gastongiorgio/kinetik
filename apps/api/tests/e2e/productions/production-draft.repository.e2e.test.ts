import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { example } from '../../fixtures/productions/render-example.js';
import {
  configuredRenderEngine,
  renderResultKeys
} from '../../../src/productions/infrastructure/local-render-engine.js';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { LocalMediaFileStorage } from '../../../src/resources/infrastructure/storage/local-media-file-storage.js';
import { LocalRenderInputs } from '../../../src/productions/infrastructure/local-render-inputs.js';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import {
  RENDER_ENGINE,
  type RenderEngine,
  RenderJobs
} from '../../../src/productions/application/render-jobs.js';
import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import type {
  CompositionDocument,
  StaticCompositionDocument,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { DataSource } from 'typeorm';

import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { AppModule } from '../../../src/app.module.js';
import { RenderJobStore } from '../../../src/productions/infrastructure/persistence/render-job.store.js';
import { HeavyOperationSlot } from '../../../src/productions/application/heavy-operation-slot.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { TypeOrmMediaAssetRepository } from '../../../src/resources/infrastructure/persistence/typeorm-media-asset.repository.js';

import { ProductionDraft } from '../../../src/productions/domain/production-draft.js';

import { Production } from '../../../src/productions/domain/production.js';

import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';

import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { TypeOrmProductionDraftRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production-draft.repository.js';

import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';

import { Project } from '../../../src/projects/domain/project.js';

import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';

describe('TypeOrmProductionDraftRepository (e2e)', () => {
  let app: INestApplication<App>;
  let realEngine: RenderEngine | undefined;
  const engine: RenderEngine = {
    available: true,
    async stopped(id) {
      if (realEngine) return realEngine.stopped(id);
      return true;
    },
    async run(attempt) {
      if (realEngine) return realEngine.run(attempt);
      const { signal, progress } = attempt;
      await progress(42);
      if (!signal.aborted)
        await new Promise<void>((resolve) =>
          signal.addEventListener('abort', () => resolve(), { once: true })
        );
      return 'failed';
    }
  };
  let dataSource: DataSource;

  let repository: TypeOrmProductionDraftRepository;
  let productionRepository: TypeOrmProductionRepository;
  let projectRepository: TypeOrmProjectRepository;

  let verifiedTestDatabase = false;

  const createdProductionIds = new Set<string>();
  const createdProjectIds = new Set<string>();
  const createdAssets = new Set<string>();

  const initialDate = new Date('2026-12-08T10:00:00.000Z');
  const updateDate = new Date('2026-12-08T10:15:00.000Z');

  const reel: TemporalCompositionDocument = {
    schemaVersion: 1,
    contentType: 'REEL',
    mode: 'TEMPORAL',
    canvas: {
      width: 1080,
      height: 1920,
      backgroundColor: '#FFFFFF'
    },
    safeArea: {
      enabled: false,
      margins: {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0
      }
    },
    timing: {
      fps: 30
    },
    resources: [],
    scenes: [
      {
        id: randomUUID(),
        name: 'Escena inicial',
        durationMs: 5000,
        layers: []
      }
    ],
    tracks: [],
    output: {
      format: 'MP4'
    }
  };

  const carousel: StaticCompositionDocument = {
    schemaVersion: 1,
    contentType: 'CAROUSEL',
    mode: 'STATIC',
    canvas: {
      ...reel.canvas,
      height: 1350
    },
    safeArea: reel.safeArea,
    resources: [],
    pages: [
      {
        id: randomUUID(),
        name: 'Página inicial',
        layers: []
      }
    ],
    output: {
      format: 'PNG'
    }
  };

  const staticStory: StaticCompositionDocument = {
    ...carousel,
    contentType: 'STORY'
  };

  const animatedStory: TemporalCompositionDocument = {
    ...reel,
    contentType: 'STORY'
  };

  async function createProduction(
    composition: CompositionDocument = reel
  ): Promise<Production> {
    const projectId = randomUUID();
    const productionId = randomUUID();

    createdProjectIds.add(projectId);
    createdProductionIds.add(productionId);

    const project = Project.create(
      { name: 'Proyecto de borradores' },
      projectId,
      initialDate
    );

    await projectRepository.insert(project);

    const production = Production.create(
      {
        projectId,
        name: 'Producción de prueba',
        contentType: composition.contentType
      },
      productionId,
      initialDate
    );

    await productionRepository.insert(production);

    return production;
  }

  async function createDraft(
    composition: CompositionDocument = reel
  ): Promise<ProductionDraft> {
    const production = await createProduction(composition);

    return ProductionDraft.create({ composition }, production.id, initialDate);
  }

  function updateDraft(
    draft: ProductionDraft,
    backgroundColor: string
  ): ProductionDraft {
    const snapshot = draft.toSnapshot();

    return draft.update(
      {
        composition: {
          ...snapshot.composition,
          canvas: {
            ...snapshot.composition.canvas,
            backgroundColor
          }
        },
        expectedRevision: snapshot.revision
      },
      updateDate
    );
  }

  async function insertRawDraft(
    productionId: string,
    composition: unknown = reel,
    revision = 1,
    createdAt = initialDate,
    updatedAt = initialDate
  ): Promise<void> {
    await dataSource.query(
      `INSERT INTO production_drafts (
        production_id,
        composition,
        revision,
        created_at,
        updated_at
      )
      VALUES ($1, $2::jsonb, $3, $4, $5)`,
      [
        productionId,
        JSON.stringify(composition),
        revision,
        createdAt,
        updatedAt
      ]
    );
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule]
    })
      .overrideProvider(RENDER_ENGINE)
      .useValue(engine)
      .compile();

    app = moduleFixture.createNestApplication();

    await app.init();

    dataSource = app.get(DataSource);

    expect(
      await dataSource.query(
        'SELECT current_database() AS database, current_user AS username'
      )
    ).toEqual([
      {
        database: 'kinetik_test',
        username: 'kinetik_test'
      }
    ]);

    verifiedTestDatabase = true;

    repository = new TypeOrmProductionDraftRepository(
      dataSource.getRepository(ProductionDraftEntity)
    );

    productionRepository = new TypeOrmProductionRepository(
      dataSource.getRepository(ProductionEntity)
    );

    projectRepository = new TypeOrmProjectRepository(
      dataSource.getRepository(ProjectEntity)
    );
  });

  afterEach(async () => {
    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    if (createdProductionIds.size > 0) {
      const params = [[...createdProductionIds]];
      const jobs: { id: string }[] = await dataSource.query(
        'SELECT j.id FROM production_jobs j JOIN production_versions v ON v.id=j.version_id WHERE v.production_id=ANY($1::uuid[])',
        params
      );
      for (const { id } of jobs) {
        await dataSource.query(
          'DELETE FROM render_file_reservations WHERE job_id=$1',
          [id]
        );
        await dataSource.query('DELETE FROM production_jobs WHERE id=$1', [id]);
        app.get(HeavyOperationSlot).release(id);
      }
      await dataSource.query(
        'DELETE FROM production_versions WHERE production_id=ANY($1::uuid[])',
        params
      );
      await dataSource
        .getRepository(ProductionDraftEntity)
        .delete([...createdProductionIds]);

      await dataSource
        .getRepository(ProductionEntity)
        .delete([...createdProductionIds]);

      createdProductionIds.clear();
    }
    for (const id of createdAssets) {
      await dataSource.query('DELETE FROM asset_files WHERE asset_id=$1', [id]);
      await dataSource.query('DELETE FROM media_assets WHERE id=$1', [id]);
    }
    createdAssets.clear();

    if (createdProjectIds.size > 0) {
      await dataSource
        .getRepository(ProjectEntity)
        .delete([...createdProjectIds]);

      createdProjectIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  it('lists exact render attempts, reviews and exports verified files with byte ranges', async () => {
    const draft = await createDraft();
    await repository.insert(draft);
    const store = app.get(RenderJobStore);
    const storage = app.get(LocalMediaFileStorage);
    const http = request(app.getHttpServer());
    const url = '/productions/' + draft.productionId + '/render-jobs';
    const bytes = Buffer.from('fixture de bytes del MP4 verificado');
    const checksum = createHash('sha256').update(bytes).digest('hex');
    async function complete(target = draft) {
      const pending = await store.reserve(target.productionId, 1);
      const running = await store.save(pending, {
        ...pending,
        status: 'RUNNING',
        startedAt: pending.createdAt,
        finishedAt: null,
        cancellationRequestedAt: null,
        errorCode: null,
        progress: 0
      });
      const version = (await store.version(pending.versionId))!;
      const keys = renderResultKeys(target.productionId, pending.id);
      const manifest = Buffer.from(
        JSON.stringify({
          jobId: pending.id,
          versionId: pending.versionId,
          compositionHash: version.hash,
          format: 'MP4',
          sizeBytes: bytes.length,
          checksum,
          frameCount: 150,
          durationMs: 5000,
          canvas: reel.canvas,
          fps: 30
        })
      );
      for (const [key, content] of [
        [keys.video, bytes],
        [keys.manifest, manifest]
      ] as const) {
        const staged = await storage.stage(
          Readable.from([content]),
          content.length
        );
        await storage.publish(staged.id, key);
        await storage.discard(staged.id);
      }
      await store.save(running, {
        ...running,
        status: 'COMPLETED',
        progress: 100,
        startedAt: pending.createdAt,
        finishedAt: pending.createdAt,
        cancellationRequestedAt: null,
        errorCode: null
      });
      return { id: pending.id, keys };
    }
    expect((await http.get(url).expect(200)).body).toEqual([]);
    await http.get('/productions/' + randomUUID() + '/render-jobs').expect(404);
    const first = await complete();
    const second = await complete();
    const base = '/jobs/' + first.id;
    const history = (await http.get(url).expect(200)).body;
    expect(history).toHaveLength(2);
    expect(history).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          job: expect.objectContaining({ id: first.id }),
          versionNumber: 1,
          generationNumber: 1,
          draftRevision: 1,
          result: expect.objectContaining({ checksum }),
          review: null
        }),
        expect.objectContaining({
          job: expect.objectContaining({ id: second.id }),
          versionNumber: 1,
          generationNumber: 2,
          review: null
        })
      ])
    );
    await http.get(base + '/export').expect(409);
    await http
      .get(base + '/result')
      .expect(200)
      .expect('Content-Type', /video\/mp4/)
      .expect('Content-Length', String(bytes.length));
    await http
      .get(base + '/result')
      .set('Range', 'bytes=0-3')
      .expect(206)
      .expect('Content-Range', `bytes 0-3/${bytes.length}`);
    await http
      .get(base + '/result')
      .set('Range', 'bytes=9999-')
      .expect(416)
      .expect('Content-Range', `bytes */${bytes.length}`);
    await http
      .put(base + '/review')
      .send({ status: 'APPROVED', versionId: randomUUID() })
      .expect(400);
    expect(
      (
        await http
          .put(base + '/review')
          .send({ status: 'REJECTED', notes: 'Cambiar texto' })
          .expect(200)
      ).body.review
    ).toMatchObject({ status: 'REJECTED', notes: 'Cambiar texto' });
    await http.get(base + '/export').expect(409);
    expect(
      (
        await http
          .put(base + '/review')
          .send({ status: 'APPROVED' })
          .expect(200)
      ).body.review
    ).toMatchObject({ status: 'APPROVED', notes: null });
    const exported = await http
      .get(base + '/export')
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
        res.on('error', done);
      })
      .expect(200)
      .expect(
        'Content-Disposition',
        `attachment; filename="kinetik-${first.id}.mp4"`
      );
    expect(exported.body).toEqual(bytes);
    const persisted = (await http.get(url).expect(200)).body;
    expect(
      persisted.find((r: { job: { id: string } }) => r.job.id === first.id)
        .review.status
    ).toBe('APPROVED');
    expect(
      persisted.find((r: { job: { id: string } }) => r.job.id === second.id)
        .review
    ).toBeNull();
    // Alteración del mismo tamaño: el SHA-256 bloquea aprobación y exportación.
    await writeFile(
      await storage.getManagedPath(first.keys.video),
      Buffer.alloc(bytes.length, 42)
    );
    await http.get(base + '/export').expect(410);
    await http
      .put(base + '/review')
      .send({ status: 'APPROVED' })
      .expect(410);
    await storage.remove(first.keys.video);
    await http.get(base + '/result').expect(410);
    const unavailable = (await http.get(url).expect(200)).body;
    expect(
      unavailable.find((r: { job: { id: string } }) => r.job.id === first.id)
        .result
    ).toBeNull();
    expect(
      unavailable.find((r: { job: { id: string } }) => r.job.id === second.id)
        .result.checksum
    ).toBe(checksum);

    const otherDraft = await createDraft();
    await repository.insert(otherDraft);
    const other = await complete(otherDraft);
    expect(
      (
        await http
          .get('/productions/' + otherDraft.productionId + '/render-jobs')
          .expect(200)
      ).body
    ).toMatchObject([{ versionNumber: 1, generationNumber: 1 }]);

    const secondUrl = '/jobs/' + second.id;
    await http.delete(base + '/result').expect(409);
    await http.delete(secondUrl + '/result').expect(409);
    await http.delete('/jobs/' + randomUUID() + '/result').expect(404);
    await http
      .put(secondUrl + '/review')
      .send({ status: 'REJECTED' })
      .expect(200);

    const originalRemove = storage.remove.bind(storage);
    const remove = vi.spyOn(storage, 'remove');
    remove
      .mockImplementationOnce(async (key) => {
        // Call the original implementation for the video before simulating a
        // manifest failure, below.
        await originalRemove(key);
      })
      .mockRejectedValueOnce(new Error('Simulated manifest removal failure'));
    try {
      await http.delete(secondUrl + '/result').expect(500);
    } finally {
      remove.mockRestore();
    }
    await expect(storage.getManagedPath(second.keys.video)).rejects.toThrow();
    expect(await storage.getManagedPath(second.keys.manifest)).toBeTruthy();
    expect((await http.get(url).expect(200)).body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          job: expect.objectContaining({ id: second.id }),
          deletionPending: true,
          result: null
        })
      ])
    );
    await http.get(secondUrl + '/result').expect(409);
    await http.get(secondUrl + '/export').expect(409);
    await http
      .put(secondUrl + '/review')
      .send({ status: 'APPROVED' })
      .expect(409);
    expect(await store.saveReview(second.id, { status: 'APPROVED' })).toBe(
      false
    );
    await http.delete(secondUrl + '/result').expect(204);
    await http.delete(secondUrl + '/result').expect(204);
    await expect(
      storage.getManagedPath(second.keys.manifest)
    ).rejects.toThrow();
    expect((await http.get(url).expect(200)).body).toMatchObject([
      { job: { id: first.id }, generationNumber: 1 }
    ]);
    await http.get(secondUrl + '/result').expect(404);
    await http
      .put(secondUrl + '/review')
      .send({ status: 'APPROVED' })
      .expect(404);
    const [tombstone] = await dataSource.query(
      'SELECT generation_number,deleted_at FROM production_jobs WHERE id=$1',
      [second.id]
    );
    expect(tombstone.generation_number).toBe(2);
    expect(tombstone.deleted_at).not.toBeNull();
    expect(
      await readFile(await storage.getManagedPath(other.keys.video))
    ).toEqual(bytes);
    expect(await storage.getManagedPath(other.keys.manifest)).toBeTruthy();
    const dashboard = (await http.get('/dashboard/jobs?limit=50').expect(200))
      .body.items;
    expect(dashboard).not.toEqual(
      expect.arrayContaining([expect.objectContaining({ jobId: second.id })])
    );
    expect(dashboard).toEqual(
      expect.arrayContaining([expect.objectContaining({ jobId: other.id })])
    );

    const notCompleted = await store.reserve(draft.productionId, 1);
    await http.delete('/jobs/' + notCompleted.id + '/result').expect(409);
    expect((await http.get(url).expect(200)).body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          job: expect.objectContaining({ id: notCompleted.id }),
          generationNumber: 3
        })
      ])
    );
    await http.get('/jobs/' + notCompleted.id + '/result').expect(409);
    await http
      .put('/jobs/' + notCompleted.id + '/review')
      .send({ status: 'APPROVED' })
      .expect(409);
    await http.get('/jobs/' + randomUUID() + '/result').expect(404);
    await expect(
      dataSource.query(
        "UPDATE production_jobs SET review_status='APPROVED', reviewed_at=clock_timestamp() WHERE id=$1",
        [notCompleted.id]
      )
    ).rejects.toThrow();
  });
  it.runIf(process.env.KINETIK_REAL_RENDER_TEST === '1')(
    'renders a Full HD job through HTTP, verifies stored bytes and cancels a second attempt',
    async () => {
      const directory = await mkdtemp(join(tmpdir(), 'kinetik-render-e2e-'));
      const storage = app.get(LocalMediaFileStorage);
      const input = example(directory);
      const config = {
        FFMPEG_PATH: process.env.FFMPEG_PATH,
        FFPROBE_PATH: process.env.FFPROBE_PATH,
        RENDER_HYPERFRAMES_CLI: process.env.RENDER_HYPERFRAMES_CLI,
        RENDER_FONT_ROOT: process.env.RENDER_FONT_ROOT
      };
      realEngine = configuredRenderEngine(
        config,
        app.get(LocalRenderInputs),
        storage,
        (message) => console.warn(message)
      );
      try {
        expect(realEngine.available).toBe(true);
        const ffmpeg = config.FFMPEG_PATH!;
        const make = (args: string[], filename: string) =>
          promisify(execFile)(
            ffmpeg,
            ['-nostdin', '-v', 'error', '-n', ...args, filename],
            { cwd: directory, windowsHide: true }
          );
        const media = new TypeOrmMediaAssetRepository(dataSource);
        for (const resource of input.composition.resources) {
          const asset = input.assets.get(resource.id)!;
          const metadata = asset.metadata;
          if (metadata.mediaType === 'IMAGE')
            await make(
              [
                '-f',
                'lavfi',
                '-i',
                'color=c=0x143c65:s=360x640',
                '-frames:v',
                '1'
              ],
              asset.filename
            );
          if (metadata.mediaType === 'VIDEO')
            await make(
              [
                '-f',
                'lavfi',
                '-i',
                'testsrc2=s=360x640:r=30:d=3',
                '-f',
                'lavfi',
                '-i',
                'anullsrc=r=48000:cl=stereo:d=3',
                '-c:v',
                'libx264',
                '-c:a',
                'aac'
              ],
              asset.filename
            );
          if (metadata.mediaType === 'AUDIO')
            await make(
              [
                '-f',
                'lavfi',
                '-i',
                'sine=frequency=440:duration=3:sample_rate=48000',
                '-af',
                'volume=0.15'
              ],
              asset.filename
            );
          const bytes = await readFile(join(directory, asset.filename));
          const staged = await storage.stage(
            Readable.from([bytes]),
            bytes.length
          );
          const assetId = randomUUID(),
            fileId = resource.assetFileId!;
          createdAssets.add(assetId);
          await storage.publish(staged.id, 'library/' + fileId);
          await storage.discard(staged.id);
          resource.checksum = staged.checksum;
          await media.insert(
            MediaAsset.create(
              {
                name: 'Render fixture',
                scope: { type: 'GLOBAL' },
                description: null,
                licenseInfo: null
              },
              { assetId, fileId },
              {
                originalFileName: asset.filename,
                sizeBytes: bytes.length,
                checksum: staged.checksum,
                metadata
              },
              initialDate
            )
          );
        }
        const { composition } = input;
        composition.canvas.width = 1080;
        composition.canvas.height = 1920;
        function scale(transform: {
          x: number;
          y: number;
          width: number;
          height: number;
        }) {
          transform.x *= 3;
          transform.y *= 3;
          transform.width *= 3;
          transform.height *= 3;
        }
        for (const scene of composition.scenes) {
          for (const { element } of scene.layers) {
            scale(element.transform);
            if (element.type === 'TEXT') element.properties.fontSize *= 3;
          }
        }
        for (const track of composition.tracks) {
          if (track.type === 'SUBTITLE') {
            scale(track.style.transform);
            track.style.textStyle.fontSize *= 3;
          }
        }
        // Reproduces the exact single-line geometry that was clipped in the editor's first MP4.
        if (process.platform === 'win32') {
          const original = composition.scenes[0].layers.find(
            (layer) => layer.element.type === 'TEXT'
          );
          if (!original || original.element.type !== 'TEXT')
            throw new Error('Missing text fixture');
          composition.scenes[0].layers.push({
            ...original,
            element: {
              ...original.element,
              id: randomUUID(),
              transform: {
                x: 273.6079717342876,
                y: 832.4784347102752,
                width: 429,
                height: 78,
                rotation: 0
              },
              properties: {
                ...original.element.properties,
                widthMode: 'AUTO',
                fontFamily: 'Arial',
                fontSize: 64.8,
                fontWeight: 400,
                fontStyle: 'NORMAL',
                text: 'Escribí tu texto'
              }
            }
          });
        }
        const draft = await createDraft(composition);
        await repository.insert(draft);
        const http = request(app.getHttpServer());
        const url = '/productions/' + draft.productionId + '/generate';
        const start = async () =>
          (await http.post(url).send({ expectedRevision: 1 }).expect(202)).body
            .id as string;
        const id = await start();
        async function waitForJob(
          jobId: string,
          status: string,
          timeout: number,
          progress?: number
        ) {
          const deadline = Date.now() + timeout;
          while (Date.now() < deadline) {
            const response = await http.get('/jobs/' + jobId).expect(200);
            const job = response.body;
            if (
              job.status === status &&
              (progress === undefined || job.progress === progress)
            )
              return;
            if (job.finishedAt)
              throw new Error('Unexpected job state: ' + JSON.stringify(job));
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
          throw new Error('Job timeout: ' + jobId + ' waiting for ' + status);
        }
        await waitForJob(id, 'COMPLETED', 240000);
        const keys = renderResultKeys(draft.productionId, id);
        const file = await storage.getManagedPath(keys.video);
        const bytes = await readFile(file);
        const manifest = JSON.parse(
          await readFile(await storage.getManagedPath(keys.manifest), 'utf8')
        );
        expect(manifest).toMatchObject({
          jobId: id,
          sizeBytes: bytes.length,
          checksum: createHash('sha256').update(bytes).digest('hex'),
          canvas: { width: 1080, height: 1920 },
          fps: 30,
          frameCount: 60
        });
        if (process.platform === 'win32') {
          // Inspect the actual encoded frame over the flat blue fixture background.
          // Clipped text spans the top/bottom edges and is much narrower than the full line.
          const width = 430;
          const height = 78;
          await make(
            [
              '-ss',
              '0.5',
              '-i',
              file,
              '-vf',
              'crop=430:78:274:832,format=gray',
              '-frames:v',
              '1',
              '-f',
              'rawvideo'
            ],
            'tight-text.gray'
          );
          const pixels = await readFile(join(directory, 'tight-text.gray'));
          expect(pixels.length).toBe(width * height);
          let left = width,
            right = -1,
            top = height,
            bottom = -1;
          for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
              if (pixels[y * width + x] < 220) continue;
              left = Math.min(left, x);
              right = Math.max(right, x);
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
            }
          }
          expect(right - left).toBeGreaterThan(390);
          expect(top).toBeGreaterThan(2);
          expect(bottom).toBeLessThan(height - 3);
          console.log('Texto Arial completo en el MP4, sin recorte vertical.');
        }
        // Guardar únicamente la salida sintética en un destino de prueba explícito.
        const copy = process.env.KINETIK_REAL_RENDER_OUTPUT;
        if (copy) await writeFile(copy, bytes, { flag: 'wx' });
        console.log(
          'MP4 Full HD verificado por HTTP: ' +
            id +
            ' (' +
            bytes.length +
            ' bytes)'
        );
        await http
          .get('/jobs/' + id + '/result')
          .set('Range', 'bytes=0-99')
          .expect(206);
        await http
          .put('/jobs/' + id + '/review')
          .send({ status: 'APPROVED' })
          .expect(200);
        await http
          .get('/jobs/' + id + '/export')
          .set('Range', 'bytes=0-99')
          .expect(206);
        const next = await start();
        await waitForJob(next, 'RUNNING', 20000, 10);
        await http.post('/jobs/' + next + '/cancel').expect(202);
        await waitForJob(next, 'CANCELLED', 30000);
        await expect(
          storage.getManagedPath(
            renderResultKeys(draft.productionId, next).video
          )
        ).rejects.toMatchObject({ code: 'NOT_FOUND' });
        expect(await readFile(file)).toEqual(bytes);
        console.log('Cancelación confirmada y resultado anterior conservado.');
      } finally {
        realEngine = undefined;
        await rm(directory, { recursive: true, force: true });
      }
    },
    300000
  );
  it('exposes durable job status, revision checks and cancellation over HTTP', async () => {
    const http = request(app.getHttpServer());
    const draft = await createDraft();
    await repository.insert(draft);
    const path = '/productions/' + draft.productionId + '/generate';
    await http
      .post(path)
      .send({ expectedRevision: 1, composition: reel })
      .expect(400);
    await http.post(path).send({ expectedRevision: 2 }).expect(409);
    await http.get('/jobs/' + randomUUID()).expect(404);
    await http.get('/jobs/invalid').expect(400);
    const response = await http
      .post(path)
      .send({ expectedRevision: 1 })
      .expect(202);
    expect(response.body).toMatchObject({
      status: 'PENDING',
      productionId: draft.productionId
    });
    const jobPath = '/jobs/' + response.body.id;
    await vi.waitFor(async () =>
      expect((await http.get(jobPath).expect(200)).body).toMatchObject({
        status: 'RUNNING',
        progress: 42
      })
    );
    await http.post(path).send({ expectedRevision: 1 }).expect(409);
    await http.post(jobPath + '/cancel').expect(202);
    await vi.waitFor(async () =>
      expect((await http.get(jobPath).expect(200)).body.status).toBe(
        'CANCELLED'
      )
    );
    expect((await http.post(jobPath + '/cancel').expect(202)).body.status).toBe(
      'CANCELLED'
    );
  });
  it('interrupts an unstarted attempt after restart and frees its slot', async () => {
    const draft = await createDraft();
    await repository.insert(draft);
    const job = await app.get(RenderJobStore).reserve(draft.productionId, 1);
    const slot = new HeavyOperationSlot();
    const store = new RenderJobStore(dataSource, slot);
    await store.onModuleInit();
    await new RenderJobs(store, engine, vi.fn()).onApplicationBootstrap();
    expect(await store.find(job.id)).toMatchObject({
      status: 'INTERRUPTED',
      errorCode: 'API_RESTARTED'
    });
    expect(slot.acquire('narration')).toBe(true);
    // The previous instance is simulated in the same test application.
    app.get(HeavyOperationSlot).release(job.id);
  });
  it('reports scoped dashboard records and counts from persisted production states', async () => {
    const draft = await createDraft();
    await repository.insert(draft);
    const store = app.get(RenderJobStore);
    const [production]: { projectId: string }[] = await dataSource.query(
      'SELECT project_id AS "projectId" FROM productions WHERE id=$1',
      [draft.productionId]
    );
    const projectId = production!.projectId;
    const other = await createProduction();
    const scope = { projectId };
    const dashboard = (module: string, filters = scope) =>
      request(app.getHttpServer())
        .get('/dashboard/' + module)
        .query(filters)
        .expect(200);

    const summary = (await dashboard('summary')).body;
    expect(summary).toEqual({
      module: 'summary',
      activeProjects: 1,
      productions: 1,
      activeJobs: 0,
      approvedResults: 0
    });
    expect((await dashboard('projects')).body).toMatchObject({
      items: [{ projectId, productions: 1 }],
      hasMore: false
    });
    expect((await dashboard('drafts')).body).toMatchObject({
      items: [{ productionId: draft.productionId, status: 'DRAFT' }]
    });
    expect(
      (await dashboard('drafts', { projectId: other.toSnapshot().projectId }))
        .body
    ).toMatchObject({
      items: [{ productionId: other.id, status: 'NOT_STARTED' }]
    });
    expect((await dashboard('jobs')).body.items).toEqual([]);

    const job = await store.reserve(draft.productionId, 1);
    expect((await dashboard('summary')).body.activeJobs).toBe(1);
    const running = await store.save(job, {
      ...job,
      status: 'RUNNING',
      startedAt: job.createdAt,
      progress: 42,
      finishedAt: null,
      cancellationRequestedAt: null,
      errorCode: null
    });
    expect((await dashboard('jobs')).body).toMatchObject({
      items: [
        { jobId: job.id, status: 'RUNNING', progress: 42, reviewStatus: null }
      ]
    });
    expect((await dashboard('drafts')).body).toMatchObject({
      items: [{ productionId: draft.productionId, status: 'RUNNING' }]
    });
    await store.save(running, {
      ...running,
      status: 'COMPLETED',
      progress: 100,
      startedAt: job.createdAt,
      finishedAt: job.createdAt,
      cancellationRequestedAt: null,
      errorCode: null
    });
    expect((await dashboard('drafts')).body).toMatchObject({
      items: [{ status: 'REVIEW_PENDING' }]
    });
    expect((await dashboard('jobs')).body).toMatchObject({
      items: [
        {
          jobId: job.id,
          versionNumber: 1,
          generationNumber: 1,
          status: 'COMPLETED',
          reviewStatus: null
        }
      ]
    });
    expect(await store.saveReview(job.id, { status: 'APPROVED' })).toBe(true);
    expect((await dashboard('summary')).body).toMatchObject({
      activeJobs: 0,
      approvedResults: 1
    });
    expect((await dashboard('drafts')).body.items).toEqual([]);
    expect((await dashboard('jobs')).body).toMatchObject({
      items: [{ jobId: job.id, status: 'COMPLETED', reviewStatus: 'APPROVED' }]
    });
    expect(await store.saveReview(job.id, { status: 'REJECTED' })).toBe(true);
    expect((await dashboard('jobs')).body).toMatchObject({
      items: [{ jobId: job.id, status: 'COMPLETED', reviewStatus: 'REJECTED' }],
      hasMore: false
    });
    expect((await dashboard('summary')).body.approvedResults).toBe(0);
    expect(await store.saveReview(job.id, { status: 'APPROVED' })).toBe(true);
    const next = await store.reserve(draft.productionId, 1);
    const firstPage = await request(app.getHttpServer())
      .get('/dashboard/jobs')
      .query({ ...scope, limit: '1' })
      .expect(200);
    expect(firstPage.body).toMatchObject({
      items: [{ jobId: next.id, status: 'PENDING', reviewStatus: null }],
      hasMore: true
    });
    const secondPage = await request(app.getHttpServer())
      .get('/dashboard/jobs')
      .query({ ...scope, limit: '1', offset: '1' })
      .expect(200);
    expect(secondPage.body).toMatchObject({
      items: [{ jobId: job.id, status: 'COMPLETED', reviewStatus: 'APPROVED' }],
      hasMore: false
    });
    expect(
      (await dashboard('summary', { projectId: randomUUID() })).body
    ).toEqual({
      module: 'summary',
      activeProjects: 0,
      productions: 0,
      activeJobs: 0,
      approvedResults: 0
    });
  });

  it('rejects unknown dashboard modules and invalid filters', async () => {
    for (const path of [
      '/dashboard/calendar',
      '/dashboard/jobs?projectId=invalid',
      '/dashboard/jobs?limit=100',
      '/dashboard/jobs?offset=-1',
      '/dashboard/jobs?extra=1',
      '/dashboard/results'
    ]) {
      await request(app.getHttpServer()).get(path).expect(400);
    }
  });

  it('reserves one job, checks revisions, preserves versions and prevents terminal rewrites', async () => {
    const store = app.get(RenderJobStore);
    const draft = await createDraft();
    const id = draft.productionId;
    await repository.insert(draft);
    await expect(store.reserve(id, 2)).rejects.toMatchObject({
      code: 'STALE_REVISION'
    });
    const [first, other] = await Promise.allSettled([
      store.reserve(id, 1),
      store.reserve(id, 1)
    ]);
    expect(other).toMatchObject({
      status: 'rejected',
      reason: { code: 'BUSY' }
    });
    if (first.status !== 'fulfilled') throw first.reason;
    const job = first.value;
    const secondDraft = await createDraft();
    await repository.insert(secondDraft);
    const otherStore = new RenderJobStore(dataSource, new HeavyOperationSlot());
    await expect(
      otherStore.reserve(secondDraft.productionId, 1)
    ).rejects.toMatchObject({ code: 'BUSY' });
    expect(
      await dataSource.query(
        'SELECT id FROM production_versions WHERE production_id=$1',
        [secondDraft.productionId]
      )
    ).toEqual([]);
    expect(await store.find(job.id)).toEqual(job);
    expect(await store.version(job.versionId)).toMatchObject({
      composition: reel,
      versionNumber: 1,
      draftRevision: 1
    });
    await expect(
      dataSource.query(
        'UPDATE production_versions SET draft_revision=2 WHERE id=$1',
        [job.versionId]
      )
    ).rejects.toThrow(/immutable/);
    const recovered = new HeavyOperationSlot();
    await new RenderJobStore(dataSource, recovered).onModuleInit();
    expect(recovered.acquire('narration')).toBe(false);
    const cancel = {
      ...job,
      status: 'CANCELLED' as const,
      cancellationRequestedAt: job.createdAt,
      finishedAt: job.createdAt,
      errorCode: null
    };
    const stopped = await store.save(job, cancel);
    await expect(store.save(stopped, stopped)).rejects.toMatchObject({
      code: 'JOB_CONFLICT'
    });
    const retry = await store.reserve(id, 1);
    expect(retry.id).not.toBe(job.id);
    expect(retry.versionId).toBe(job.versionId);
    await store.save(retry, {
      ...cancel,
      id: retry.id,
      createdAt: retry.createdAt,
      finishedAt: retry.createdAt,
      cancellationRequestedAt: retry.createdAt
    });
    await repository.updateIfRevision(
      draft.update(
        {
          composition: {
            ...reel,
            canvas: { ...reel.canvas, backgroundColor: '#123456' }
          },
          expectedRevision: 1
        },
        updateDate
      ),
      1
    );
    const changed = await store.reserve(id, 2);
    expect(await store.version(changed.versionId)).toMatchObject({
      versionNumber: 2,
      draftRevision: 2
    });
    expect((await store.version(job.versionId))?.composition).toEqual(reel);
  });

  it('protects active files against deletion and rejects pending deletion on the next attempt', async () => {
    const store = app.get(RenderJobStore);
    const media = new TypeOrmMediaAssetRepository(dataSource);
    const assetId = randomUUID(),
      fileId = randomUUID(),
      resourceId = randomUUID();
    createdAssets.add(assetId);
    const storage = app.get(LocalMediaFileStorage);
    const bytes = Buffer.from('fixture de integridad');
    const staged = await storage.stage(Readable.from([bytes]), 1024);
    const checksum = staged.checksum;
    await storage.publish(staged.id, 'library/' + fileId);
    const asset = MediaAsset.create(
      {
        name: 'Audio',
        scope: { type: 'GLOBAL' },
        description: null,
        licenseInfo: null
      },
      { assetId, fileId },
      {
        originalFileName: 'audio.mp3',
        sizeBytes: bytes.length,
        checksum,
        metadata: {
          mediaType: 'AUDIO',
          format: 'MP3',
          durationMs: 30000,
          audioCodec: 'mp3',
          sampleRate: 44100,
          channels: 2
        }
      },
      initialDate
    );
    await media.insert(asset);
    const draft = await createDraft({
      ...reel,
      resources: [
        {
          id: resourceId,
          assetFileId: fileId,
          mediaType: 'AUDIO',
          durationMs: 30000,
          name: 'Audio',
          checksum
        }
      ],
      tracks: [
        {
          id: randomUUID(),
          name: 'Voz',
          enabled: true,
          type: 'AUDIO',
          purpose: 'NARRATION',
          items: [
            {
              id: randomUUID(),
              resourceId,
              startMs: 0,
              sourceStartMs: 0,
              durationMs: 1000,
              gain: 1
            }
          ]
        }
      ]
    });
    await repository.insert(draft);
    const job = await store.reserve(draft.productionId, 1);
    const pending = asset.markDeletionPending(updateDate);
    expect(await media.updateAvailability(pending, 'AVAILABLE')).toBe(false);
    const running = await store.save(job, {
      ...job,
      status: 'RUNNING',
      startedAt: job.createdAt,
      finishedAt: null,
      progress: 30
    });
    const inputs = app.get(LocalRenderInputs);
    const version = await store.version(running.versionId);
    if (!version) throw new Error('Missing version');
    const attempt = {
      version,
      jobId: running.id,
      signal: new AbortController().signal
    };
    const prepared = await inputs.prepare(attempt);
    try {
      expect(prepared.frameCount).toBe(150);
      expect(prepared.assets.get(resourceId)?.filename).toBe(fileId + '.mp3');
      const original = await storage.getManagedPath('library/' + fileId);
      await writeFile(original, Buffer.alloc(bytes.length));
      expect(await readFile(join(prepared.directory, fileId + '.mp3'))).toEqual(
        bytes
      );
      await expect(inputs.prepare(attempt)).rejects.toMatchObject({
        code: 'INVALID_FILE'
      });
    } finally {
      await prepared.dispose();
    }
    const stopping = await store.save(running, {
      ...running,
      status: 'RUNNING',
      startedAt: job.createdAt,
      finishedAt: null,
      cancellationRequestedAt: job.createdAt,
      errorCode: 'STOP_UNCONFIRMED'
    });
    expect(await media.updateAvailability(pending, 'AVAILABLE')).toBe(false);
    await store.save(stopping, {
      ...stopping,
      status: 'CANCELLED',
      cancellationRequestedAt: job.createdAt,
      finishedAt: job.createdAt,
      errorCode: null
    });
    expect(await media.updateAvailability(pending, 'AVAILABLE')).toBe(true);
    await expect(store.reserve(draft.productionId, 1)).rejects.toMatchObject({
      code: 'INVALID_RESOURCE'
    });
    expect(await store.find(job.id)).toMatchObject({ status: 'CANCELLED' });
  });

  it.each([reel, carousel, staticStory, animatedStory])(
    'persists and retrieves $contentType in $mode mode',
    async (composition) => {
      const draft = await createDraft(composition);

      expect(await repository.insert(draft)).toBe(true);

      const result = await repository.findByProductionId(draft.productionId);

      expect(result?.toSnapshot()).toEqual(draft.toSnapshot());
    }
  );

  it('returns null for a nonexistent draft', async () => {
    expect(await repository.findByProductionId(randomUUID())).toBeNull();
  });

  it('returns null when the production has no draft', async () => {
    const production = await createProduction();

    expect(await repository.findByProductionId(production.id)).toBeNull();
  });

  it('rejects duplicate drafts without replacing data', async () => {
    const draft = await createDraft();

    const duplicate = ProductionDraft.create(
      {
        composition: {
          ...reel,
          canvas: {
            ...reel.canvas,
            backgroundColor: '#000000'
          }
        }
      },
      draft.productionId,
      updateDate
    );

    expect(await repository.insert(draft)).toBe(true);
    expect(await repository.insert(duplicate)).toBe(false);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });

  it('allows only one concurrent insert for a production', async () => {
    const first = await createDraft();

    const second = ProductionDraft.create(
      {
        composition: {
          ...reel,
          canvas: {
            ...reel.canvas,
            backgroundColor: '#000000'
          }
        }
      },
      first.productionId,
      initialDate
    );

    const results = await Promise.all([
      repository.insert(first),
      repository.insert(second)
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);

    const winner = results[0] ? first : second;

    const stored = await repository.findByProductionId(first.productionId);

    expect(stored?.toSnapshot()).toEqual(winner.toSnapshot());
  });

  it('rejects inserting a draft with a revision other than one', async () => {
    const draft = await createDraft();
    const updated = updateDraft(draft, '#000000');

    await expect(repository.insert(updated)).rejects.toThrow(
      'A new production draft must start at revision one'
    );

    expect(await repository.findByProductionId(draft.productionId)).toBeNull();
  });

  it('rejects drafts associated with nonexistent productions', async () => {
    const draft = ProductionDraft.create(
      { composition: reel },
      randomUUID(),
      initialDate
    );

    await expect(repository.insert(draft)).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });
  });

  it('updates a draft when the expected revision matches', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const updated = updateDraft(draft, '#000000');

    expect(await repository.updateIfRevision(updated, 1)).toBe(true);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(updated.toSnapshot());

    expect(stored?.revision).toBe(2);
  });

  it('rejects stale revisions without replacing the saved composition', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(draft, '#FF0000');

    expect(await repository.updateIfRevision(first, 1)).toBe(true);

    expect(await repository.updateIfRevision(second, 1)).toBe(false);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(first.toSnapshot());
  });

  it('allows only one concurrent update of the same revision', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(draft, '#FF0000');

    const results = await Promise.all([
      repository.updateIfRevision(first, 1),
      repository.updateIfRevision(second, 1)
    ]);

    expect(results.filter(Boolean)).toHaveLength(1);

    const winner = results[0] ? first : second;

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.revision).toBe(2);

    expect(stored?.toSnapshot()).toEqual(winner.toSnapshot());
  });

  it('supports consecutive updates with matching revisions', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const first = updateDraft(draft, '#000000');
    const second = updateDraft(first, '#FF0000');

    expect(await repository.updateIfRevision(first, 1)).toBe(true);

    expect(await repository.updateIfRevision(second, 2)).toBe(true);

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.revision).toBe(3);

    expect(stored?.toSnapshot()).toEqual(second.toSnapshot());
  });

  it('returns false when updating a nonexistent draft', async () => {
    const draft = await createDraft();
    const updated = updateDraft(draft, '#000000');

    expect(await repository.updateIfRevision(updated, 1)).toBe(false);
  });

  it('rejects an inconsistent next revision', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const updated = updateDraft(draft, '#000000');

    await expect(repository.updateIfRevision(updated, 2)).rejects.toThrow(
      'The updated draft revision must follow the expected revision'
    );

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });

  it('rejects deletion of productions with an associated draft', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    await expect(
      dataSource.getRepository(ProductionEntity).delete(draft.productionId)
    ).rejects.toMatchObject({
      driverError: {
        code: '23503'
      }
    });

    expect(
      await repository.findByProductionId(draft.productionId)
    ).not.toBeNull();
  });

  it.each([0, -1])(
    'rejects revision %s at database level',
    async (revision) => {
      const production = await createProduction();

      await expect(
        insertRawDraft(production.id, reel, revision)
      ).rejects.toMatchObject({
        driverError: {
          code: '23514'
        }
      });
    }
  );

  it.each([null, [], 'invalid', 42])(
    'rejects non-object compositions at database level %#',
    async (composition) => {
      const production = await createProduction();

      await expect(
        insertRawDraft(production.id, composition)
      ).rejects.toMatchObject({
        driverError: {
          code: '23514'
        }
      });
    }
  );

  it('rejects inconsistent dates at database level', async () => {
    const production = await createProduction();

    await expect(
      insertRawDraft(production.id, reel, 1, updateDate, initialDate)
    ).rejects.toMatchObject({
      driverError: {
        code: '23514'
      }
    });
  });

  it('rejects structurally invalid persisted documents when rehydrating', async () => {
    const production = await createProduction();

    await insertRawDraft(production.id, {});

    await expect(
      repository.findByProductionId(production.id)
    ).rejects.toThrow();
  });

  it('preserves drafts when their project becomes archived', async () => {
    const draft = await createDraft();

    await repository.insert(draft);

    const production = await productionRepository.findById(draft.productionId);

    if (!production) {
      throw new Error('Test production was not found');
    }

    await dataSource.getRepository(ProjectEntity).update(
      {
        id: production.toSnapshot().projectId
      },
      {
        status: 'ARCHIVED',
        updatedAt: updateDate
      }
    );

    const stored = await repository.findByProductionId(draft.productionId);

    expect(stored?.toSnapshot()).toEqual(draft.toSnapshot());
  });
});
