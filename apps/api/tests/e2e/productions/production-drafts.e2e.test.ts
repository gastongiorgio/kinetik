import { randomUUID } from 'node:crypto';

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import {
  appendNarrationSubtitles,
  evaluateCompositionFrame,
  splitLinkedNarration,
  productionDraftSchema,
  syncNarrationSubtitles,
  type CompositionDocument,
  type CompositionImageElement,
  type CompositionImageResource,
  type CompositionShapeElement,
  type CompositionVideoElement,
  type CompositionVideoResource,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import request from 'supertest';
import type { App } from 'supertest/types.js';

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

import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';
import { AppModule } from '../../../src/app.module.js';

import { CreateProductionDraftUseCase } from '../../../src/productions/application/use-cases/create-production-draft.use-case.js';
import { GetProductionDraftUseCase } from '../../../src/productions/application/use-cases/get-production-draft.use-case.js';
import { UpdateProductionDraftUseCase } from '../../../src/productions/application/use-cases/update-production-draft.use-case.js';

import { Production } from '../../../src/productions/domain/production.js';
import { ProductionDraftEntity } from '../../../src/productions/infrastructure/persistence/production-draft.entity.js';
import { ProductionEntity } from '../../../src/productions/infrastructure/persistence/production.entity.js';

import { Project } from '../../../src/projects/domain/project.js';
import { ProjectEntity } from '../../../src/projects/infrastructure/persistence/project.entity.js';

describe('ProductionDraftsController (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  let verifiedTestDatabase = false;

  const createdProductionIds = new Set<string>();
  const createdProjectIds = new Set<string>();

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

  function draftPath(productionId: string): string {
    return `/productions/${productionId}/draft`;
  }

  function withBackground(
    composition: CompositionDocument,
    backgroundColor: string
  ): CompositionDocument {
    return {
      ...structuredClone(composition),
      canvas: {
        ...composition.canvas,
        backgroundColor
      }
    };
  }

  async function createProduction(
    composition: CompositionDocument = reel
  ): Promise<Production> {
    const projectId = randomUUID();
    const productionId = randomUUID();
    const now = new Date();

    createdProjectIds.add(projectId);
    createdProductionIds.add(productionId);

    const project = Project.create(
      { name: 'Proyecto de prueba de borradores' },
      projectId,
      now
    );

    await dataSource.getRepository(ProjectEntity).insert(project.toSnapshot());

    const production = Production.create(
      {
        projectId,
        name: 'Producción de prueba',
        contentType: composition.contentType
      },
      productionId,
      now
    );

    await dataSource
      .getRepository(ProductionEntity)
      .insert(production.toSnapshot());

    return production;
  }

  async function archiveProject(production: Production): Promise<void> {
    await dataSource.getRepository(ProjectEntity).update(
      {
        id: production.toSnapshot().projectId
      },
      {
        status: 'ARCHIVED',
        updatedAt: new Date()
      }
    );
  }

  async function createDraft(
    productionId: string,
    composition: CompositionDocument = reel
  ) {
    const response = await request(app.getHttpServer())
      .post(draftPath(productionId))
      .send({ composition })
      .expect(201)
      .expect('Cache-Control', 'no-store');

    return productionDraftSchema.parse(response.body);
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
  });

  afterEach(async () => {
    vi.restoreAllMocks();

    if (!verifiedTestDatabase || !dataSource.isInitialized) {
      return;
    }

    if (createdProductionIds.size > 0) {
      await dataSource
        .getRepository(ProductionDraftEntity)
        .delete([...createdProductionIds]);

      await dataSource
        .getRepository(ProductionEntity)
        .delete([...createdProductionIds]);

      createdProductionIds.clear();
    }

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

  describe('Linked narration in saved drafts', () => {
    function linkedReel(productionId: string) {
      const { subtitles } = createNarrationResultsFixture();
      const source = subtitles.output.transcription.source;
      const resourceId = randomUUID();
      const clipId = randomUUID();
      return appendNarrationSubtitles({
        productionId,
        clipId,
        createId: () => randomUUID(),
        result: { ...subtitles, productionId },
        name: 'Subtítulos',
        style: {
          transform: { x: 100, y: 1200, width: 800, height: 160, rotation: 0 },
          opacity: 0.8,
          textStyle: {
            fontFamily: 'Geist',
            fontSize: 48,
            fontWeight: 600,
            fontStyle: 'NORMAL',
            color: '#FFFFFF',
            alignment: 'CENTER',
            verticalAlignment: 'MIDDLE',
            lineHeight: 1.2,
            letterSpacing: 0
          }
        },
        composition: {
          ...reel,
          resources: [
            { ...source, id: resourceId, name: 'Voz', mediaType: 'AUDIO' }
          ],
          tracks: [
            {
              type: 'AUDIO',
              purpose: 'NARRATION',
              id: randomUUID(),
              name: 'Voz',
              enabled: true,
              items: [
                {
                  id: clipId,
                  resourceId,
                  startMs: 1250,
                  sourceStartMs: 0,
                  durationMs: source.durationMs,
                  gain: 1
                }
              ]
            }
          ]
        }
      });
    }

    function trimStart(document: CompositionDocument, sourceStartMs: number) {
      if (document.mode !== 'TEMPORAL') throw new Error('Expected reel');
      const [audio] = document.tracks;
      if (audio?.type !== 'AUDIO') throw new Error('Expected narration');
      const previous = audio.items[0]!;
      const delta = sourceStartMs - previous.sourceStartMs;
      const next = {
        ...previous,
        sourceStartMs,
        startMs: previous.startMs + delta,
        durationMs: previous.durationMs - delta
      };
      const tracks = syncNarrationSubtitles(document.tracks, previous, next);
      if (!tracks) throw new Error('Unexpected caption conflict');
      return {
        ...document,
        tracks: tracks.map((track) =>
          track.id === audio.id ? { ...audio, items: [next] } : track
        )
      };
    }

    it('keeps split narration independent after saving, reopening and moving the second clip', async () => {
      const production = await createProduction();
      const path = draftPath(production.id);
      const api = request(app.getHttpServer());
      const original = linkedReel(production.id);
      const audio = original.tracks[0];
      if (audio?.type !== 'AUDIO') throw new Error('Expected narration');
      const clip = audio.items[0]!;
      original.scenes[0]!.layers.push({
        startMs: 300,
        durationMs: 3400,
        element: {
          id: randomUUID(),
          name: 'Fondo',
          type: 'SHAPE',
          transform: { x: 10, y: 20, width: 250, height: 150, rotation: 0 },
          opacity: 1,
          visible: true,
          properties: {
            shape: 'RECTANGLE',
            fillColor: '#336699',
            stroke: { color: '#FFFFFF', width: 2 },
            cornerRadius: 12
          }
        }
      });

      const atMs = clip.startMs + 500;
      const split = splitLinkedNarration({
        composition: original,
        clipId: clip.id,
        atMs,
        createId: () => randomUUID()
      });
      await createDraft(production.id, split);
      const reopened = productionDraftSchema.parse(
        (await api.get(path).expect(200)).body
      );
      expect(reopened.revision).toBe(1);
      expect(reopened.composition).toEqual(split);
      const doc = reopened.composition;
      if (doc.mode !== 'TEMPORAL') throw new Error('Expected reel');
      const [voice, left, right] = doc.tracks;
      if (
        voice?.type !== 'AUDIO' ||
        left?.type !== 'SUBTITLE' ||
        right?.type !== 'SUBTITLE'
      )
        throw new Error('Expected two linked fragments');
      const [first, second] = voice.items;
      if (!first || !second) throw new Error('Missing audio fragment');
      expect(left.narrationLink?.clipId).toBe(first.id);
      expect(right.narrationLink?.clipId).toBe(second.id);
      expect(first.startMs + first.durationMs).toBe(second.startMs);
      expect(second.sourceStartMs).toBe(500);
      expect(evaluateCompositionFrame(doc, atMs)?.subtitles).toMatchObject([
        { block: { text: 'hoy.' } }
      ]);

      // A deliberate user edit, not a default pause added by splitting.
      const moved = { ...second, startMs: atMs + 150 };
      const synced = syncNarrationSubtitles(doc.tracks, second, moved);
      if (!synced) throw new Error('Unexpected sync conflict');
      const composition = {
        ...doc,
        tracks: synced.map((track) =>
          track.id === voice.id ? { ...voice, items: [first, moved] } : track
        )
      };
      await api
        .put(path)
        .send({ composition, expectedRevision: reopened.revision })
        .expect(200);

      const stored = await dataSource
        .getRepository(ProductionDraftEntity)
        .findOneByOrFail({ productionId: production.id });
      const saved = productionDraftSchema.parse(
        (await api.get(path).expect(200)).body
      );
      expect(saved.revision).toBe(2);
      expect(stored.revision).toBe(2);
      expect(saved.composition).toEqual(stored.composition);
      const final = saved.composition;
      if (final.mode !== 'TEMPORAL') throw new Error('Expected saved reel');
      expect(final.scenes).toEqual(original.scenes);
      expect(final.resources).toEqual(original.resources);
      expect(final.tracks[0]).toEqual({ ...voice, items: [first, moved] });
      expect(final.tracks[1]).toEqual(split.tracks[1]);
      expect(final.tracks[2]).toMatchObject({
        narrationLink: right.narrationLink,
        items: [{ text: 'hoy.', startMs: moved.startMs, durationMs: 400 }]
      });
      expect(
        evaluateCompositionFrame(final, atMs - 1)?.subtitles
      ).toMatchObject([{ block: { text: 'Ahorrá' } }]);
      expect(evaluateCompositionFrame(final, atMs)).toMatchObject({
        audioClips: [],
        subtitles: []
      });
      expect(evaluateCompositionFrame(final, moved.startMs)).toMatchObject({
        audioClips: [{ sourceTimeMs: 500 }],
        subtitles: [{ block: { text: 'hoy.' }, activeWordIndex: 0 }]
      });
    });

    it('restores hidden words from the saved clip and rejects a stale edit', async () => {
      const production = await createProduction();
      const path = draftPath(production.id);
      const api = request(app.getHttpServer());
      const original = linkedReel(production.id);
      const created = await createDraft(production.id, original);
      const trimmed = trimStart(created.composition, 500);
      await api
        .put(path)
        .send({ composition: trimmed, expectedRevision: created.revision })
        .expect(200);

      const stored = await dataSource
        .getRepository(ProductionDraftEntity)
        .findOneByOrFail({ productionId: production.id });
      expect(stored.revision).toBe(2);
      expect(stored.composition).toEqual(trimmed);
      const reopened = productionDraftSchema.parse(
        (await api.get(path).expect(200)).body
      );
      expect(reopened.revision).toBe(2);
      expect(reopened.composition).toEqual(stored.composition);
      expect(reopened.composition).toMatchObject({
        tracks: [
          { items: [{ startMs: 1750, sourceStartMs: 500, durationMs: 500 }] },
          {
            items: [{ text: 'hoy.', startMs: 1750, durationMs: 400 }],
            narrationLink: {
              groups: [{ words: [{ text: 'Ahorrá' }, { text: 'hoy.' }] }]
            }
          }
        ]
      });

      const restored = trimStart(reopened.composition, 0);
      expect(restored).toEqual(original);
      const saved = await api
        .put(path)
        .send({ composition: restored, expectedRevision: reopened.revision })
        .expect(200);
      expect(saved.body).toMatchObject({ revision: 3, composition: original });

      const stale = await api
        .put(path)
        .send({ composition: trimmed, expectedRevision: reopened.revision })
        .expect(409);
      expect(stale.body.code).toBe('DRAFT_REVISION_CONFLICT');
      expect((await api.get(path).expect(200)).body).toEqual(saved.body);
    });

    it('rejects a dangling subtitle link without modifying the stored draft', async () => {
      const production = await createProduction();
      const path = draftPath(production.id);
      const api = request(app.getHttpServer());
      const original = linkedReel(production.id);
      const created = await createDraft(production.id, original);
      const orphan = {
        ...original,
        tracks: original.tracks.filter((track) => track.type !== 'AUDIO')
      };
      await api
        .put(path)
        .send({ composition: orphan, expectedRevision: created.revision })
        .expect(400);
      expect((await api.get(path).expect(200)).body).toEqual(created);
    });
  });

  describe('Draft lifecycle', () => {
    it.each([reel, carousel, staticStory, animatedStory])(
      'creates, retrieves and updates $contentType in $mode mode',
      async (composition) => {
        const production = await createProduction(composition);

        const created = await createDraft(production.id, composition);

        expect(created).toMatchObject({
          productionId: production.id,
          composition,
          revision: 1
        });

        expect(created.updatedAt).toBe(created.createdAt);

        const retrieved = await request(app.getHttpServer())
          .get(draftPath(production.id))
          .expect(200)
          .expect('Cache-Control', 'no-store');

        expect(productionDraftSchema.parse(retrieved.body)).toEqual(created);

        const updatedComposition = withBackground(composition, '#000000');

        const response = await request(app.getHttpServer())
          .put(draftPath(production.id))
          .send({
            composition: updatedComposition,
            expectedRevision: 1
          })
          .expect(200)
          .expect('Cache-Control', 'no-store');

        const updated = productionDraftSchema.parse(response.body);

        expect(updated).toMatchObject({
          productionId: production.id,
          composition: updatedComposition,
          revision: 2,
          createdAt: created.createdAt
        });

        expect(Date.parse(updated.updatedAt)).toBeGreaterThanOrEqual(
          Date.parse(created.updatedAt)
        );

        const stored = await dataSource
          .getRepository(ProductionDraftEntity)
          .findOneBy({
            productionId: production.id
          });

        expect(stored).toEqual({
          ...updated,
          createdAt: new Date(updated.createdAt),
          updatedAt: new Date(updated.updatedAt)
        });

        const finalResponse = await request(app.getHttpServer())
          .get(draftPath(production.id))
          .expect(200);

        expect(finalResponse.body).toEqual(updated);
      }
    );

    it.each([reel, carousel, staticStory, animatedStory])(
      'persists advanced layer properties and ordering in $contentType $mode mode',
      async (template) => {
        const composition = structuredClone(template);

        const imageResource: CompositionImageResource = {
          id: randomUUID(),
          assetFileId: randomUUID(),
          name: 'Imagen compartida',
          mediaType: 'IMAGE',
          checksum: 'ab'.repeat(32)
        };

        const originalImage: CompositionImageElement = {
          id: randomUUID(),
          name: 'Imagen original',
          type: 'IMAGE',
          transform: {
            x: 100,
            y: 200,
            width: 400,
            height: 300,
            rotation: 15
          },
          opacity: 0.75,
          visible: true,
          properties: {
            resourceId: imageResource.id,
            fit: 'COVER'
          }
        };

        const copiedImage: CompositionImageElement = {
          ...structuredClone(originalImage),
          id: randomUUID(),
          name: 'Imagen original (copia)',
          transform: {
            ...originalImage.transform,
            x: 120,
            y: 220
          },
          locked: true
        };

        const shape: CompositionShapeElement = {
          id: randomUUID(),
          name: 'Forma oculta',
          type: 'SHAPE',
          transform: {
            x: -50,
            y: 300,
            width: 250,
            height: 150,
            rotation: 45
          },
          opacity: 0.5,
          visible: false,
          properties: {
            shape: 'RECTANGLE',
            fillColor: '#336699',
            stroke: {
              color: '#FFFFFF',
              width: 2
            },
            cornerRadius: 12
          }
        };

        composition.resources.push(imageResource);

        if (composition.mode === 'STATIC') {
          composition.pages[0].layers = [
            { element: originalImage },
            { element: copiedImage },
            { element: shape }
          ];
        } else {
          const videoResource: CompositionVideoResource = {
            id: randomUUID(),
            assetFileId: randomUUID(),
            name: 'Video de prueba',
            mediaType: 'VIDEO',
            checksum: 'cd'.repeat(32),
            durationMs: 10000
          };

          const video: CompositionVideoElement = {
            id: randomUUID(),
            name: 'Video',
            type: 'VIDEO',
            transform: {
              x: 200,
              y: 300,
              width: 500,
              height: 800,
              rotation: 10
            },
            opacity: 1,
            visible: true,
            locked: true,
            properties: {
              resourceId: videoResource.id,
              fit: 'CONTAIN',
              sourceStartMs: 1000,
              audioGain: 0
            }
          };

          composition.resources.push(videoResource);

          composition.scenes[0].layers = [
            {
              element: originalImage,
              startMs: 0,
              durationMs: 5000
            },
            {
              element: copiedImage,
              startMs: 0,
              durationMs: 5000
            },
            {
              element: shape,
              startMs: 500,
              durationMs: 2000
            },
            {
              element: video,
              startMs: 1000,
              durationMs: 3000
            }
          ];
        }

        const production = await createProduction(composition);

        // Guardar por primera vez.

        const created = await createDraft(production.id, composition);

        expect(created.composition).toEqual(composition);
        expect(created.revision).toBe(1);

        const retrieved = await request(app.getHttpServer())
          .get(draftPath(production.id))
          .expect(200);

        expect(productionDraftSchema.parse(retrieved.body)).toEqual(created);

        // Modificar el orden y quitar la imagen original.
        // La copia debe conservar su referencia multimedia.

        const updatedComposition = structuredClone(composition);

        if (updatedComposition.mode === 'STATIC') {
          updatedComposition.pages[0].layers =
            updatedComposition.pages[0].layers
              .filter((layer) => layer.element.id !== originalImage.id)
              .reverse();
        } else {
          updatedComposition.scenes[0].layers =
            updatedComposition.scenes[0].layers
              .filter((layer) => layer.element.id !== originalImage.id)
              .reverse();
        }

        const response = await request(app.getHttpServer())
          .put(draftPath(production.id))
          .send({
            composition: updatedComposition,
            expectedRevision: 1
          })
          .expect(200);

        const updated = productionDraftSchema.parse(response.body);

        expect(updated.revision).toBe(2);

        expect(updated.composition).toEqual(updatedComposition);

        expect(updated.composition.resources).toEqual(composition.resources);

        // Leer directamente desde PostgreSQL.

        const stored = await dataSource
          .getRepository(ProductionDraftEntity)
          .findOneBy({
            productionId: production.id
          });

        expect(stored?.composition).toEqual(updatedComposition);

        expect(stored?.revision).toBe(2);

        // Recuperar nuevamente mediante la API.

        const restoredResponse = await request(app.getHttpServer())
          .get(draftPath(production.id))
          .expect(200);

        const restored = productionDraftSchema.parse(restoredResponse.body);

        expect(restored).toEqual(updated);

        const restoredLayers =
          restored.composition.mode === 'STATIC'
            ? restored.composition.pages[0].layers
            : restored.composition.scenes[0].layers;

        const restoredCopy = restoredLayers.find(
          (layer) => layer.element.id === copiedImage.id
        )?.element;

        const restoredShape = restoredLayers.find(
          (layer) => layer.element.id === shape.id
        )?.element;

        expect(restoredCopy).toEqual(copiedImage);
        expect(restoredShape).toEqual(shape);

        expect(restoredCopy?.locked).toBe(true);
        expect(restoredShape?.visible).toBe(false);

        // Los elementos antiguos conservan la compatibilidad.

        expect(restoredShape?.locked).toBeUndefined();

        expect(
          restoredLayers.some((layer) => layer.element.id === originalImage.id)
        ).toBe(false);
      }
    );

    it('allows changing a story composition mode', async () => {
      const production = await createProduction(staticStory);

      await createDraft(production.id, staticStory);

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: animatedStory,
          expectedRevision: 1
        })
        .expect(200);

      expect(productionDraftSchema.parse(response.body)).toMatchObject({
        composition: animatedStory,
        revision: 2
      });
    });

    it('keeps drafts isolated between productions', async () => {
      const first = await createProduction();
      const second = await createProduction();

      const original = await createDraft(second.id);

      await createDraft(first.id);

      await request(app.getHttpServer())
        .put(draftPath(first.id))
        .send({
          composition: withBackground(reel, '#000000'),
          expectedRevision: 1
        })
        .expect(200);

      const response = await request(app.getHttpServer())
        .get(draftPath(second.id))
        .expect(200);

      expect(response.body).toEqual(original);
    });
  });

  describe('POST /productions/:id/draft', () => {
    it.each([
      {},
      { composition: null },
      { composition: {} },
      { composition: { ...reel, scenes: [] } },
      { composition: reel, revision: 1 },
      { composition: reel, expectedRevision: 1 },
      { composition: reel, productionId: randomUUID() }
    ])('rejects invalid input %#', async (input) => {
      const production = await createProduction();

      const response = await request(app.getHttpServer())
        .post(draftPath(production.id))
        .send(input)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        message: 'Los datos del borrador no son válidos.',
        errors: expect.any(Array)
      });

      expect(
        await dataSource
          .getRepository(ProductionDraftEntity)
          .countBy({ productionId: production.id })
      ).toBe(0);
    });

    it('returns 404 for a nonexistent production', async () => {
      await request(app.getHttpServer())
        .post(draftPath(randomUUID()))
        .send({ composition: reel })
        .expect(404);
    });

    it('rejects incompatible composition content types', async () => {
      const production = await createProduction();

      const response = await request(app.getHttpServer())
        .post(draftPath(production.id))
        .send({ composition: carousel })
        .expect(400);

      expect(response.body.code).toBe('DRAFT_CONTENT_TYPE_MISMATCH');
    });

    it('rejects creation in archived projects', async () => {
      const production = await createProduction();

      await archiveProject(production);

      const response = await request(app.getHttpServer())
        .post(draftPath(production.id))
        .send({ composition: reel })
        .expect(409);

      expect(response.body.code).toBe('PROJECT_ARCHIVED');

      expect(
        await dataSource
          .getRepository(ProductionDraftEntity)
          .countBy({ productionId: production.id })
      ).toBe(0);
    });

    it('rejects duplicate drafts without replacing data', async () => {
      const production = await createProduction();

      const original = await createDraft(production.id);

      const response = await request(app.getHttpServer())
        .post(draftPath(production.id))
        .send({
          composition: withBackground(reel, '#000000')
        })
        .expect(409);

      expect(response.body.code).toBe('DRAFT_ALREADY_EXISTS');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(original);
    });

    it('accepts only one concurrent creation', async () => {
      const production = await createProduction();

      const responses = await Promise.all([
        request(app.getHttpServer())
          .post(draftPath(production.id))
          .send({ composition: reel }),

        request(app.getHttpServer())
          .post(draftPath(production.id))
          .send({
            composition: withBackground(reel, '#000000')
          })
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        201, 409
      ]);

      const successful = responses.find((response) => response.status === 201);

      const rejected = responses.find((response) => response.status === 409);

      expect(rejected?.body.code).toBe('DRAFT_ALREADY_EXISTS');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(successful?.body);
    });
  });

  describe('GET /productions/:id/draft', () => {
    it('returns 404 for a nonexistent production', async () => {
      await request(app.getHttpServer())
        .get(draftPath(randomUUID()))
        .expect(404);
    });

    it('returns 404 when the production has no draft', async () => {
      const production = await createProduction();

      await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(404);
    });

    it('allows reading drafts in archived projects', async () => {
      const production = await createProduction();

      const original = await createDraft(production.id);

      await archiveProject(production);

      const response = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(response.body).toEqual(original);
    });
  });

  describe('PUT /productions/:id/draft', () => {
    it.each([
      {},
      { composition: reel },
      { expectedRevision: 1 },
      { composition: reel, expectedRevision: 0 },
      { composition: reel, expectedRevision: -1 },
      { composition: reel, expectedRevision: 1.5 },
      { composition: reel, expectedRevision: '1' },
      { composition: reel, expectedRevision: 2147483648 },
      {
        composition: { ...reel, scenes: [] },
        expectedRevision: 1
      },
      {
        composition: reel,
        expectedRevision: 1,
        revision: 2
      }
    ])('rejects invalid input %# without changing the draft', async (input) => {
      const production = await createProduction();

      const original = await createDraft(production.id);

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send(input)
        .expect(400);

      expect(response.body).toMatchObject({
        statusCode: 400,
        errors: expect.any(Array)
      });

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(original);
    });

    it('returns 404 for a nonexistent production', async () => {
      await request(app.getHttpServer())
        .put(draftPath(randomUUID()))
        .send({
          composition: reel,
          expectedRevision: 1
        })
        .expect(404);
    });

    it('returns 404 when the production has no draft', async () => {
      const production = await createProduction();

      await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: reel,
          expectedRevision: 1
        })
        .expect(404);
    });

    it('rejects incompatible content types', async () => {
      const production = await createProduction();

      const original = await createDraft(production.id);

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: carousel,
          expectedRevision: 1
        })
        .expect(400);

      expect(response.body.code).toBe('DRAFT_CONTENT_TYPE_MISMATCH');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(original);
    });

    it('rejects updates in archived projects', async () => {
      const production = await createProduction();

      const original = await createDraft(production.id);

      await archiveProject(production);

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: withBackground(reel, '#000000'),
          expectedRevision: 1
        })
        .expect(409);

      expect(response.body.code).toBe('PROJECT_ARCHIVED');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(original);
    });

    it('rejects stale revisions without overwriting the draft', async () => {
      const production = await createProduction();

      await createDraft(production.id);

      const successful = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: withBackground(reel, '#000000'),
          expectedRevision: 1
        })
        .expect(200);

      const rejected = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: withBackground(reel, '#FF0000'),
          expectedRevision: 1
        })
        .expect(409);

      expect(rejected.body.code).toBe('DRAFT_REVISION_CONFLICT');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(successful.body);
    });

    it('accepts only one concurrent update of the same revision', async () => {
      const production = await createProduction();

      await createDraft(production.id);

      const responses = await Promise.all([
        request(app.getHttpServer())
          .put(draftPath(production.id))
          .send({
            composition: withBackground(reel, '#000000'),
            expectedRevision: 1
          }),

        request(app.getHttpServer())
          .put(draftPath(production.id))
          .send({
            composition: withBackground(reel, '#FF0000'),
            expectedRevision: 1
          })
      ]);

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409
      ]);

      const successful = responses.find((response) => response.status === 200);

      const rejected = responses.find((response) => response.status === 409);

      expect(rejected?.body.code).toBe('DRAFT_REVISION_CONFLICT');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body).toEqual(successful?.body);
      expect(stored.body.revision).toBe(2);
    });

    it('rejects updates beyond the maximum revision', async () => {
      const production = await createProduction();

      await createDraft(production.id);

      await dataSource
        .getRepository(ProductionDraftEntity)
        .update({ productionId: production.id }, { revision: 2147483647 });

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: reel,
          expectedRevision: 2147483647
        })
        .expect(409);

      expect(response.body.code).toBe('DRAFT_REVISION_EXHAUSTED');

      const stored = await request(app.getHttpServer())
        .get(draftPath(production.id))
        .expect(200);

      expect(stored.body.revision).toBe(2147483647);
    });
  });

  describe('Invalid identifiers', () => {
    it.each(['post', 'get', 'put'] as const)(
      'rejects invalid production identifiers with %s',
      async (method) => {
        const client = request(app.getHttpServer());

        await client[method](draftPath('invalid-id'))
          .send({
            composition: reel,
            expectedRevision: 1
          })
          .expect(400);
      }
    );
  });

  describe('Unexpected internal failures', () => {
    it('does not expose creation failure details', async () => {
      const production = await createProduction();

      vi.spyOn(
        app.get(CreateProductionDraftUseCase),
        'execute'
      ).mockRejectedValueOnce(new Error('Internal persistence failure'));

      const response = await request(app.getHttpServer())
        .post(draftPath(production.id))
        .send({ composition: reel })
        .expect(500);

      expect(response.body.message).toBe('Internal server error');

      expect(JSON.stringify(response.body)).not.toContain(
        'Internal persistence failure'
      );
    });

    it('does not expose retrieval failure details', async () => {
      vi.spyOn(
        app.get(GetProductionDraftUseCase),
        'execute'
      ).mockRejectedValueOnce(new Error('Internal persistence failure'));

      const response = await request(app.getHttpServer())
        .get(draftPath(randomUUID()))
        .expect(500);

      expect(response.body.message).toBe('Internal server error');

      expect(JSON.stringify(response.body)).not.toContain(
        'Internal persistence failure'
      );
    });

    it('does not expose update failure details', async () => {
      const production = await createProduction();

      vi.spyOn(
        app.get(UpdateProductionDraftUseCase),
        'execute'
      ).mockRejectedValueOnce(new Error('Internal persistence failure'));

      const response = await request(app.getHttpServer())
        .put(draftPath(production.id))
        .send({
          composition: reel,
          expectedRevision: 1
        })
        .expect(500);

      expect(response.body.message).toBe('Internal server error');

      expect(JSON.stringify(response.body)).not.toContain(
        'Internal persistence failure'
      );
    });
  });
});
