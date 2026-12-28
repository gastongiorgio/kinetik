import { randomUUID } from 'node:crypto';
import { narrationOperationSchema } from '@kinetik/contracts';
import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';
import { NarrationResourcesModule } from '../../../src/narration/narration-resources.module.js';
import { GenerateNarrationUseCase } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import { GenerateSubtitlesUseCase } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { RegisterNarrationResultUseCase } from '../../../src/narration/application/use-cases/register-narration-result.use-case.js';
import {
  ProductionNotFoundError,
  ProductionProjectArchivedError
} from '../../../src/productions/application/errors/production.errors.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

describe('Narration operations HTTP', () => {
  const { productionId, projectId, speech, subtitles } =
    createNarrationResultsFixture();
  const path = (id: string) => `/productions/${id}/narration/operations`;
  const url = path(productionId);
  const voice = { kind: speech.kind, input: speech.output.input };
  const captions = {
    kind: subtitles.kind,
    input: { audioAssetId: subtitles.output.transcription.input.audioAssetId }
  };
  const synthesize = vi.fn<GenerateNarrationUseCase['execute']>();
  const transcribe = vi.fn<GenerateSubtitlesUseCase['execute']>();
  const requireActiveProduction = vi.fn();
  let app: INestApplication<App>;
  const api = () => request(app.getHttpServer());

  beforeAll(async () => {
    const context = await Test.createTestingModule({
      imports: [NarrationResourcesModule]
    })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({ NODE_ENV: 'test', MEDIA_MAX_IMPORT_BYTES: 1048576 })
      )
      .overrideProvider(GenerateNarrationUseCase)
      .useValue({ execute: synthesize })
      .overrideProvider(GenerateSubtitlesUseCase)
      .useValue({ execute: transcribe })
      .overrideProvider(RegisterNarrationResultUseCase)
      .useValue({ requireActiveProduction })
      .useMocker((token) =>
        token === DataSource
          ? {
              getRepository: () => ({}),
              query: vi.fn().mockResolvedValueOnce([])
            }
          : undefined
      )
      .compile();
    app = context.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    requireActiveProduction.mockReset().mockResolvedValue(undefined);
    synthesize.mockReset().mockResolvedValue(speech);
    transcribe.mockReset().mockResolvedValue(subtitles);
  });

  it.each([voice, captions])(
    'accepts and retrieves $kind without exposing request contents',
    async (body) => {
      const accepted = await api()
        .post(url)
        .send(body)
        .expect(202)
        .expect('Cache-Control', 'no-store');
      const state = narrationOperationSchema.parse(accepted.body);
      expect(state).toMatchObject({
        productionId,
        kind: body.kind,
        status: 'PENDING'
      });
      expect(requireActiveProduction).toHaveBeenCalledWith(productionId);
      const response = await api()
        .get(url + '/' + state.id)
        .expect(200)
        .expect('Cache-Control', 'no-store');
      const done = narrationOperationSchema.parse(response.body);
      expect(done).toMatchObject({
        id: state.id,
        status: 'SUCCEEDED',
        resultId: body.kind === speech.kind ? speech.id : subtitles.id
      });
      const repeated = await api()
        .post(url + '/' + state.id + '/cancel')
        .expect(200);
      expect(repeated.body).toEqual(done);
    }
  );

  it('keeps the engine reserved until cancellation is confirmed and isolates productions', async () => {
    let confirm!: () => void;
    synthesize.mockImplementationOnce(
      (_request, signal, report) =>
        new Promise((_, reject) => {
          report?.('SYNTHESIZING');
          confirm = () => reject(signal?.reason);
        })
    );
    const { body } = await api().post(url).send(voice).expect(202);
    const operation = url + '/' + body.id;
    const foreign = path(randomUUID()) + '/' + body.id;
    try {
      await api().get(foreign).expect(404);
      await api()
        .post(foreign + '/cancel')
        .expect(404);
      const running = await api().get(operation).expect(200);
      expect(running.body).toMatchObject({
        status: 'RUNNING',
        stage: 'SYNTHESIZING'
      });
      expect(synthesize.mock.calls[0][1]?.aborted).toBe(false);
      const busy = await api().post(url).send(captions).expect(409);
      expect(busy.body.code).toBe('NARRATION_BUSY');
      for (let i = 0; i < 2; i++) {
        const response = await api()
          .post(operation + '/cancel')
          .expect(200)
          .expect('Cache-Control', 'no-store');
        expect(response.body.status).toBe('CANCELLING');
      }
      expect(synthesize.mock.calls[0][1]?.aborted).toBe(true);
      await api().post(url).send(captions).expect(409);
      expect(transcribe).not.toHaveBeenCalled();
    } finally {
      confirm();
    }
    const cancelled = await api().get(operation).expect(200);
    expect(cancelled.body.status).toBe('CANCELLED');
    await api().post(url).send(captions).expect(202);
  });

  it('rejects invalid IDs and unknown operations', async () => {
    await api().post(path('bad')).send(voice).expect(400);
    await api()
      .get(url + '/bad')
      .expect(400);
    await api()
      .post(url + '/bad/cancel')
      .expect(400);
    await api()
      .get(url + '/' + randomUUID())
      .expect(404);
    expect(requireActiveProduction).not.toHaveBeenCalled();
  });

  it.each([
    { ...voice, productionId: randomUUID() },
    { ...voice, reuseResultId: 'invalid' },
    { ...voice, input: { ...voice.input, text: ' ' } },
    { ...captions, input: { audioAssetId: 'invalid' } }
  ])('rejects invalid request %# before starting', async (body) => {
    await api().post(url).send(body).expect(400);
    expect(requireActiveProduction).not.toHaveBeenCalled();
    expect(synthesize).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it('rejects missing productions and archived projects before synthesis', async () => {
    requireActiveProduction
      .mockRejectedValueOnce(new ProductionNotFoundError(productionId))
      .mockRejectedValueOnce(new ProductionProjectArchivedError(projectId));
    await api().post(url).send(voice).expect(404);
    const response = await api().post(url).send(voice).expect(409);
    expect(response.body.code).toBe('PROJECT_ARCHIVED');
    expect(synthesize).not.toHaveBeenCalled();
  });

  it('checks production availability before accepting explicit reuse', async () => {
    requireActiveProduction
      .mockRejectedValueOnce(new ProductionNotFoundError(productionId))
      .mockRejectedValueOnce(new ProductionProjectArchivedError(projectId));
    const body = { ...voice, reuseResultId: speech.id };
    await api().post(url).send(body).expect(404);
    const response = await api().post(url).send(body).expect(409);
    expect(response.body.code).toBe('PROJECT_ARCHIVED');
    expect(synthesize).not.toHaveBeenCalled();
    expect(transcribe).not.toHaveBeenCalled();
  });

  it('exposes a safe failure status for unexpected engine errors', async () => {
    transcribe.mockRejectedValueOnce(new Error('private internal path'));
    const { body } = await api().post(url).send(captions).expect(202);
    const response = await api()
      .get(url + '/' + body.id)
      .expect(200);
    expect(response.body).toMatchObject({
      status: 'FAILED',
      error: { code: 'INTERNAL_ERROR' }
    });
    expect(response.text).not.toContain('private internal path');
  });
});
