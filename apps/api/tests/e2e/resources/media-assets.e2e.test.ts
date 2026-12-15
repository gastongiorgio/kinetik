import { createHash, randomUUID } from 'node:crypto';

import { readFile, readdir } from 'node:fs/promises';

import { join } from 'node:path';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import {
  mediaImportCapabilitiesSchema,
  mediaAssetSchema,
  mediaAssetListSchema,
  mediaAssetDeletionImpactSchema,
  projectSchema,
  productionSchema,
  type MediaAssetScope,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { DataSource, In, Like } from 'typeorm';

import sharp from 'sharp';
import request from 'supertest';

import type { App } from 'supertest/types.js';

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

import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';

import { MediaAssetEntity } from '../../../src/resources/infrastructure/persistence/media-asset.entity.js';

import { AssetFileEntity } from '../../../src/resources/infrastructure/persistence/asset-file.entity.js';

import { LocalMediaFileStorage } from '../../../src/resources/infrastructure/storage/local-media-file-storage.js';

import { MediaRuntime } from '../../../src/resources/infrastructure/storage/media-runtime.module.js';

describe('MediaAssetsController (e2e)', () => {
  let app: INestApplication<App>;

  let dataSource: DataSource;
  let runtime: MediaRuntime;
  let storage: LocalMediaFileStorage;

  let png: Buffer;

  let verifiedTestDatabase = false;

  const prefix = randomUUID();

  const projectIds = new Set<string>();
  const productionIds = new Set<string>();

  const globalScope: MediaAssetScope = {
    type: 'GLOBAL'
  };

  function uploadMetadata(
    scope: MediaAssetScope = globalScope,
    name = 'Imagen'
  ) {
    return {
      name: `${prefix} ${name}`,
      originalFileName: 'Imagen de presentación.png',
      scope,
      description: 'Recurso de prueba',
      licenseInfo: 'Licencia propia'
    };
  }

  function upload(bytes: Buffer, metadata: unknown) {
    return request(app.getHttpServer())
      .post('/assets')
      .field('metadata', JSON.stringify(metadata))
      .attach('file', bytes, 'upload.bin');
  }

  async function importAsset(
    scope: MediaAssetScope = globalScope,
    name = 'Imagen'
  ) {
    const response = await upload(png, uploadMetadata(scope, name)).expect(201);

    return mediaAssetSchema.parse(response.body);
  }

  async function createProject() {
    const response = await request(app.getHttpServer())
      .post('/projects')
      .send({
        name: `${prefix} Proyecto`
      })
      .expect(201);

    const project = projectSchema.parse(response.body);

    projectIds.add(project.id);

    return project;
  }

  async function createProduction(projectId: string) {
    const response = await request(app.getHttpServer())
      .post('/productions')
      .send({
        projectId,
        name: 'Reel de recursos multimedia',
        contentType: 'REEL'
      })
      .expect(201);

    const production = productionSchema.parse(response.body);

    productionIds.add(production.id);

    return production;
  }

  async function listResources(query: Record<string, string> = {}) {
    const response = await request(app.getHttpServer())
      .get('/assets')
      .query({
        search: prefix,
        ...query
      })
      .expect(200);

    return mediaAssetListSchema.parse(response.body);
  }

  async function getImpact(id: string) {
    const response = await request(app.getHttpServer())
      .get(`/assets/${id}/deletion-impact`)
      .expect(200);

    return mediaAssetDeletionImpactSchema.parse(response.body);
  }

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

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

    runtime = app.get(MediaRuntime);

    storage = app.get(LocalMediaFileStorage);

    png = await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 4,
        background: {
          r: 30,
          g: 100,
          b: 200,
          alpha: 0.5
        }
      }
    })
      .png()
      .toBuffer();
  });

  afterEach(async () => {
    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    const assets = await dataSource.getRepository(MediaAssetEntity).findBy({
      name: Like(`${prefix}%`)
    });

    const ids = assets.map((asset) => asset.id);

    if (ids.length > 0) {
      await dataSource.getRepository(AssetFileEntity).delete({
        assetId: In(ids)
      });

      await dataSource.getRepository(MediaAssetEntity).delete(ids);
    }

    if (productionIds.size > 0) {
      const ids = [...productionIds];

      await dataSource.getRepository(ProductionDraftEntity).delete(ids);

      await dataSource.getRepository(ProductionEntity).delete(ids);

      productionIds.clear();
    }

    if (projectIds.size > 0) {
      await dataSource.getRepository(ProjectEntity).delete([...projectIds]);

      projectIds.clear();
    }
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Production workspace resources', () => {
    function selectionPath(productionId: string) {
      return `/productions/${productionId}/resources`;
    }

    it('starts with an empty selection even when resources are available', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      await importAsset();

      await request(app.getHttpServer())
        .get(selectionPath(production.id))
        .expect(200, {
          assetIds: []
        });
    });

    it('adds compatible resources from all supported scopes without duplicates', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      const global = await importAsset();

      const projectAsset = await importAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      const exclusive = await importAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: production.id
      });

      const expected = [global.id, projectAsset.id, exclusive.id].sort();

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [
            global.id,
            projectAsset.id,
            exclusive.id,
            global.id.toUpperCase()
          ]
        })
        .expect(200, {
          assetIds: expected
        });

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [global.id]
        })
        .expect(200, {
          assetIds: expected
        });

      await request(app.getHttpServer())
        .get(selectionPath(production.id))
        .expect(200, {
          assetIds: expected
        });
    });

    it('maintains independent selections for different productions', async () => {
      const project = await createProject();

      const first = await createProduction(project.id);
      const second = await createProduction(project.id);

      const asset = await importAsset();

      for (const production of [first, second]) {
        await request(app.getHttpServer())
          .post(selectionPath(production.id))
          .send({
            assetIds: [asset.id]
          })
          .expect(200, {
            assetIds: [asset.id]
          });
      }

      await request(app.getHttpServer())
        .delete(`${selectionPath(first.id)}/${asset.id}`)
        .expect(200, {
          assetIds: []
        });

      await request(app.getHttpServer())
        .get(selectionPath(second.id))
        .expect(200, {
          assetIds: [asset.id]
        });
    });

    it('rejects the entire selection when one resource belongs to another scope', async () => {
      const project = await createProject();
      const otherProject = await createProject();

      const production = await createProduction(project.id);
      const otherProduction = await createProduction(project.id);

      const global = await importAsset();

      const foreignProject = await importAsset({
        type: 'PROJECT',
        projectId: otherProject.id
      });

      const foreignProduction = await importAsset({
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: otherProduction.id
      });

      for (const assetId of [
        foreignProject.id,
        foreignProduction.id,
        randomUUID()
      ]) {
        const response = await request(app.getHttpServer())
          .post(selectionPath(production.id))
          .send({
            assetIds: [global.id, assetId]
          })
          .expect(404);

        expect(response.body).toMatchObject({
          code: 'ASSET_NOT_FOUND'
        });

        await request(app.getHttpServer())
          .get(selectionPath(production.id))
          .expect(200, {
            assetIds: []
          });
      }
    });

    it('rejects resources pending physical deletion', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await importAsset();

      await dataSource.getRepository(AssetFileEntity).update(asset.file.id, {
        availability: 'DELETION_PENDING'
      });

      const response = await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(404);

      expect(response.body).toMatchObject({
        code: 'ASSET_NOT_FOUND'
      });

      await request(app.getHttpServer())
        .get(selectionPath(production.id))
        .expect(200, {
          assetIds: []
        });
    });

    it('excludes physically deleted resources from available selections', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await importAsset();

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(200);

      const impact = await getImpact(asset.id);

      await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: impact.confirmationToken
        })
        .expect(200);

      await request(app.getHttpServer())
        .get(selectionPath(production.id))
        .expect(200, {
          assetIds: []
        });

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(404);
    });

    it('allows reading but rejects modifications for archived projects', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await importAsset();

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(200);

      await dataSource.getRepository(ProjectEntity).update(project.id, {
        status: 'ARCHIVED'
      });

      await request(app.getHttpServer())
        .get(selectionPath(production.id))
        .expect(200, {
          assetIds: [asset.id]
        });

      const addResponse = await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(409);

      expect(addResponse.body).toMatchObject({
        code: 'PROJECT_ARCHIVED'
      });

      const removeResponse = await request(app.getHttpServer())
        .delete(`${selectionPath(production.id)}/${asset.id}`)
        .expect(409);

      expect(removeResponse.body).toMatchObject({
        code: 'PROJECT_ARCHIVED'
      });
    });

    it('removes a resource without modifying its file or existing draft', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      const asset = await importAsset();

      const composition: TemporalCompositionDocument = {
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
        resources: [
          {
            id: randomUUID(),
            assetFileId: asset.file.id,
            name: asset.name,
            checksum: asset.file.checksum,
            mediaType: 'IMAGE'
          }
        ],
        timing: {
          fps: 30
        },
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

      await request(app.getHttpServer())
        .post(`/productions/${production.id}/draft`)
        .send({ composition })
        .expect(201);

      const originalDraft = await dataSource
        .getRepository(ProductionDraftEntity)
        .findOneByOrFail({
          productionId: production.id
        });

      await request(app.getHttpServer())
        .post(selectionPath(production.id))
        .send({
          assetIds: [asset.id]
        })
        .expect(200);

      for (let attempt = 0; attempt < 2; attempt++) {
        await request(app.getHttpServer())
          .delete(`${selectionPath(production.id)}/${asset.id}`)
          .expect(200, {
            assetIds: []
          });
      }

      const currentDraft = await dataSource
        .getRepository(ProductionDraftEntity)
        .findOneByOrFail({
          productionId: production.id
        });

      expect(currentDraft).toEqual(originalDraft);

      await request(app.getHttpServer())
        .get(`/assets/${asset.id}`)
        .expect(200, asset);

      await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .expect(200);

      expect(await listResources()).toEqual([asset]);
    });

    it('returns not found for a nonexistent production', async () => {
      const path = selectionPath(randomUUID());
      const assetId = randomUUID();

      await request(app.getHttpServer()).get(path).expect(404);

      await request(app.getHttpServer())
        .post(path)
        .send({
          assetIds: [assetId]
        })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`${path}/${assetId}`)
        .expect(404);
    });

    it('rejects invalid identifiers and malformed selection requests', async () => {
      const project = await createProject();
      const production = await createProduction(project.id);

      await request(app.getHttpServer())
        .get(selectionPath('invalid'))
        .expect(400);

      await request(app.getHttpServer())
        .post(selectionPath('invalid'))
        .send({
          assetIds: [randomUUID()]
        })
        .expect(400);

      for (const body of [
        {},
        { assetIds: [] },
        { assetIds: ['invalid'] },
        { assetIds: [randomUUID()], unexpected: true }
      ]) {
        await request(app.getHttpServer())
          .post(selectionPath(production.id))
          .send(body)
          .expect(400);
      }

      await request(app.getHttpServer())
        .delete(`${selectionPath(production.id)}/invalid`)
        .expect(400);
    });
  });

  describe('Runtime isolation', () => {
    it('uses isolated test storage and upload limits', () => {
      expect(runtime.storageRoot).toBe(join(runtime.workingDirectory, 'data'));

      expect(runtime.uploadDirectory).toBe(
        join(runtime.workingDirectory, 'uploads')
      );

      expect(runtime.maxImportBytes).toBe(1_048_576);
    });
  });

  describe('Media import capabilities', () => {
    it('returns the effective runtime limit without exposing private configuration', async () => {
      const response = await request(app.getHttpServer())
        .get('/assets/capabilities')
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(mediaImportCapabilitiesSchema.parse(response.body)).toEqual({
        maxImportBytes: runtime.maxImportBytes
      });

      expect(response.body).toEqual({
        maxImportBytes: 1_048_576
      });
    });
  });

  describe('Multimedia imports', () => {
    it('imports real PNG bytes and returns validated metadata', async () => {
      const asset = await importAsset();

      expect(asset.file).toMatchObject({
        originalFileName: 'Imagen de presentación.png',
        availability: 'AVAILABLE',
        sizeBytes: png.length,
        checksum: createHash('sha256').update(png).digest('hex'),
        metadata: {
          mediaType: 'IMAGE',
          format: 'PNG',
          width: 64,
          height: 48,
          hasAlpha: true
        }
      });

      expect(asset.file).not.toHaveProperty('storageKey');

      expect(asset.file).not.toHaveProperty('absolutePath');

      expect(
        await readFile(await storage.getManagedPath(`library/${asset.file.id}`))
      ).toEqual(png);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);
    });

    it('imports a resource into a selected project', async () => {
      const project = await createProject();

      const scope: MediaAssetScope = {
        type: 'PROJECT',
        projectId: project.id
      };

      const asset = await importAsset(scope);

      expect(asset.scope).toEqual(scope);
    });

    it('imports an exclusive production resource', async () => {
      const project = await createProject();

      const production = await createProduction(project.id);

      const scope: MediaAssetScope = {
        type: 'PRODUCTION',
        projectId: project.id,
        productionId: production.id
      };

      const asset = await importAsset(scope);

      expect(asset.scope).toEqual(scope);

      const key = `productions/${production.id}/resources/${asset.file.id}`;

      expect(await readFile(await storage.getManagedPath(key))).toEqual(png);
    });

    it('rejects imports into nonexistent projects', async () => {
      await upload(
        png,
        uploadMetadata({
          type: 'PROJECT',
          projectId: randomUUID()
        })
      ).expect(404);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);
    });

    it('rejects imports into archived projects', async () => {
      const project = await createProject();

      await dataSource.getRepository(ProjectEntity).update(project.id, {
        status: 'ARCHIVED'
      });

      const response = await upload(
        png,
        uploadMetadata({
          type: 'PROJECT',
          projectId: project.id
        })
      ).expect(409);

      expect(response.body).toMatchObject({
        code: 'PROJECT_ARCHIVED'
      });
    });

    it('rejects a production belonging to another project', async () => {
      const first = await createProject();

      const second = await createProject();

      const production = await createProduction(first.id);

      const response = await upload(
        png,
        uploadMetadata({
          type: 'PRODUCTION',
          projectId: second.id,
          productionId: production.id
        })
      ).expect(400);

      expect(response.body).toMatchObject({
        code: 'PRODUCTION_PROJECT_MISMATCH'
      });
    });

    it('rejects requests without a multimedia file', async () => {
      await request(app.getHttpServer())
        .post('/assets')
        .field('metadata', JSON.stringify(uploadMetadata()))
        .expect(400);
    });

    it('rejects requests without metadata', async () => {
      await request(app.getHttpServer())
        .post('/assets')
        .attach('file', png, 'image.png')
        .expect(400);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);
    });

    it('rejects invalid metadata JSON', async () => {
      await request(app.getHttpServer())
        .post('/assets')
        .field('metadata', '{invalid')
        .attach('file', png, 'image.png')
        .expect(400);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);
    });

    it('rejects untrusted storage keys in upload metadata', async () => {
      await upload(png, {
        ...uploadMetadata(),
        storageKey: '../outside'
      }).expect(400);
    });

    it('rejects unsupported file contents', async () => {
      const response = await upload(
        Buffer.from('Not an image'),
        uploadMetadata()
      ).expect(415);

      expect(response.body).toMatchObject({
        code: 'UNSUPPORTED_MEDIA'
      });

      expect(await listResources()).toEqual([]);
    });

    it('rejects files exceeding the configured upload size', async () => {
      await upload(
        Buffer.alloc(runtime.maxImportBytes + 1),
        uploadMetadata()
      ).expect(413);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);

      expect(await listResources()).toEqual([]);
    });

    it('rejects multipart requests containing two files', async () => {
      await request(app.getHttpServer())
        .post('/assets')
        .field('metadata', JSON.stringify(uploadMetadata()))
        .attach('file', png, 'first.png')
        .attach('file', png, 'second.png')
        .expect(400);

      expect(await readdir(runtime.uploadDirectory)).toEqual([]);
    });
  });

  describe('Resource retrieval', () => {
    it('retrieves validated metadata by identifier', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}`)
        .expect(200)
        .expect('Cache-Control', 'no-store');

      expect(mediaAssetSchema.parse(response.body)).toEqual(asset);
    });

    it('lists global and matching project resources', async () => {
      const project = await createProject();

      const otherProject = await createProject();

      const global = await importAsset();

      const matching = await importAsset({
        type: 'PROJECT',
        projectId: project.id
      });

      await importAsset({
        type: 'PROJECT',
        projectId: otherProject.id
      });

      const result = await listResources({
        projectId: project.id
      });

      expect(result.map((asset) => asset.id).sort()).toEqual(
        [global.id, matching.id].sort()
      );
    });

    it('filters results by media type', async () => {
      await importAsset();

      expect(
        await listResources({
          mediaType: 'VIDEO'
        })
      ).toEqual([]);
    });

    it('rejects invalid query parameters', async () => {
      await request(app.getHttpServer())
        .get('/assets')
        .query({
          productionId: randomUUID()
        })
        .expect(400);
    });

    it('returns 404 for unknown resources', async () => {
      await request(app.getHttpServer())
        .get(`/assets/${randomUUID()}`)
        .expect(404);
    });

    it('returns 400 for invalid resource identifiers', async () => {
      await request(app.getHttpServer()).get('/assets/invalid').expect(400);
    });
  });

  describe('Content delivery', () => {
    it('streams the original bytes with the detected MIME type', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .expect(200)
        .expect('Content-Type', 'image/png')
        .expect('Content-Length', String(png.length))
        .expect('Accept-Ranges', 'bytes')
        .expect('Cache-Control', 'no-store')
        .expect('X-Content-Type-Options', 'nosniff');

      expect(response.body).toEqual(png);
    });

    it('streams a partial byte range', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .set('Range', 'bytes=0-7')
        .expect(206)
        .expect('Content-Range', `bytes 0-7/${png.length}`)
        .expect('Content-Length', '8');

      expect(response.body).toEqual(png.subarray(0, 8));
    });

    it('supports an open-ended byte range', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .set('Range', 'bytes=10-')
        .expect(206)
        .expect('Content-Range', `bytes 10-${png.length - 1}/${png.length}`);

      expect(response.body).toEqual(png.subarray(10));
    });

    it('supports a suffix byte range', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .set('Range', 'bytes=-8')
        .expect(206);

      expect(response.body).toEqual(png.subarray(-8));
    });

    it('clamps a range end to the actual file size', async () => {
      const asset = await importAsset();

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .set('Range', 'bytes=0-999999')
        .expect(206)
        .expect('Content-Range', `bytes 0-${png.length - 1}/${png.length}`);

      expect(response.body).toEqual(png);
    });

    it.each([
      'bytes=999999-',
      'bytes=10-1',
      'bytes=-0',
      'bytes=-',
      'invalid',
      'bytes=0-5,10-15'
    ])('rejects unsupported ranges %#', async (range) => {
      const asset = await importAsset();

      await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .set('Range', range)
        .expect(416)
        .expect('Content-Range', `bytes */${png.length}`);
    });

    it('returns content headers for HEAD requests', async () => {
      const asset = await importAsset();

      await request(app.getHttpServer())
        .head(`/assets/${asset.id}/content`)
        .expect(200)
        .expect('Content-Type', 'image/png')
        .expect('Content-Length', String(png.length));
    });

    it('returns 404 when the physical bytes are missing', async () => {
      const asset = await importAsset();

      await storage.remove(`library/${asset.file.id}`);

      const response = await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .expect(404);

      expect(response.body).toMatchObject({
        code: 'ASSET_FILE_NOT_FOUND'
      });
    });
  });

  describe('Confirmed deletion', () => {
    it('requires explicit deletion confirmation', async () => {
      const asset = await importAsset();

      await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .expect(400);

      await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: '00'.repeat(32)
        })
        .expect(409);
    });

    it('removes bytes and preserves historical metadata', async () => {
      const asset = await importAsset();

      const impact = await getImpact(asset.id);

      expect(impact.drafts).toEqual([]);

      const response = await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: impact.confirmationToken
        })
        .expect(200);

      const deleted = mediaAssetSchema.parse(response.body);

      expect(deleted.file).toMatchObject({
        id: asset.file.id,
        checksum: asset.file.checksum,
        availability: 'DELETED'
      });

      expect(await listResources()).toEqual([]);

      await expect(
        storage.getManagedPath(`library/${asset.file.id}`)
      ).rejects.toMatchObject({
        code: 'NOT_FOUND'
      });

      await request(app.getHttpServer()).get(`/assets/${asset.id}`).expect(200);

      await request(app.getHttpServer())
        .get(`/assets/${asset.id}/content`)
        .expect(410);
    });

    it('reports affected drafts and rejects an outdated confirmation', async () => {
      const asset = await importAsset();

      const initialImpact = await getImpact(asset.id);

      const project = await createProject();

      const production = await createProduction(project.id);

      const composition: TemporalCompositionDocument = {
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
        resources: [
          {
            id: randomUUID(),
            assetFileId: asset.file.id,
            name: asset.name,
            checksum: asset.file.checksum,
            mediaType: 'IMAGE'
          }
        ],
        timing: {
          fps: 30
        },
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

      await request(app.getHttpServer())
        .post(`/productions/${production.id}/draft`)
        .send({ composition })
        .expect(201);

      await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: initialImpact.confirmationToken
        })
        .expect(409);

      const updatedImpact = await getImpact(asset.id);

      expect(updatedImpact.drafts).toEqual([
        {
          projectId: project.id,
          productionId: production.id,
          productionName: production.name,
          revision: 1
        }
      ]);

      await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: updatedImpact.confirmationToken
        })
        .expect(200);

      const draftResponse = await request(app.getHttpServer())
        .get(`/productions/${production.id}/draft`)
        .expect(200);

      expect(draftResponse.body.composition).toEqual(composition);
    });

    it('allows retrying a pending deletion after a storage failure', async () => {
      const asset = await importAsset();

      const impact = await getImpact(asset.id);

      const removal = vi
        .spyOn(storage, 'remove')
        .mockRejectedValueOnce(new Error('Simulated storage failure'));

      try {
        await request(app.getHttpServer())
          .delete(`/assets/${asset.id}`)
          .query({
            confirmationToken: impact.confirmationToken
          })
          .expect(500);
      } finally {
        removal.mockRestore();
      }

      const pendingResponse = await request(app.getHttpServer())
        .get(`/assets/${asset.id}`)
        .expect(200);

      const pending = mediaAssetSchema.parse(pendingResponse.body);

      expect(pending.file.availability).toBe('DELETION_PENDING');

      const currentImpact = await getImpact(asset.id);

      const deletedResponse = await request(app.getHttpServer())
        .delete(`/assets/${asset.id}`)
        .query({
          confirmationToken: currentImpact.confirmationToken
        })
        .expect(200);

      expect(
        mediaAssetSchema.parse(deletedResponse.body).file.availability
      ).toBe('DELETED');
    });
  });
});
