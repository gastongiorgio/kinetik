import {
  narrationOperationSchema,
  type NarrationOperationRequestInput
} from '@kinetik/contracts';
import { SpeechSynthesisError } from '../../../src/narration/application/ports/speech-synthesizer.js';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createHash, randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { DataSource, type QueryRunner } from 'typeorm';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';

import { VerifyNarrationCandidateUseCase } from '../../../src/narration/application/use-cases/verify-narration-candidate.use-case.js';
import { MediaRuntime } from '../../../src/resources/infrastructure/storage/media-runtime.module.js';
import { dirname, join } from 'node:path';
import { mkdir, readFile, writeFile, truncate, unlink } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { MediaAssetsService } from '../../../src/resources/application/media-assets.service.js';
import {
  GenerateSubtitlesUseCase,
  subtitleCompatibilityKey
} from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { WhisperAudioTranscriber } from '../../../src/narration/infrastructure/whisper/whisper-audio-transcriber.js';
import {
  WHISPER_MODEL_CHECKSUM,
  type WhisperRuntime
} from '../../../src/narration/infrastructure/whisper/whisper-runtime.js';
import type { SpeechSynthesizer } from '../../../src/narration/application/ports/speech-synthesizer.js';
import {
  GenerateNarrationUseCase,
  synthesisCompatibilityKey
} from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import {
  AUDIO_TRANSCRIBER,
  SPEECH_SYNTHESIZER
} from '../../../src/narration/narration.module.js';
import { builtinVoiceProfiles } from '../../../src/narration/infrastructure/builtin-voice-profiles.js';
import { LocalMediaFileStorage } from '../../../src/resources/infrastructure/storage/local-media-file-storage.js';
import { MediaAssetEntity } from '../../../src/resources/infrastructure/persistence/media-asset.entity.js';
import { AssetFileEntity } from '../../../src/resources/infrastructure/persistence/asset-file.entity.js';
import dataSource from '../../../src/database/data-source-test.js';
import { RegisterNarrationResultUseCase } from '../../../src/narration/application/use-cases/register-narration-result.use-case.js';
import type { NarrationResultRepository } from '../../../src/narration/domain/narration-result.repository.js';
import { NarrationResultEntity } from '../../../src/narration/infrastructure/persistence/narration-result.entity.js';
import {
  NARRATION_RESULT_REPOSITORY,
  NarrationResourcesModule
} from '../../../src/narration/narration-resources.module.js';
import { ProductionProjectArchivedError } from '../../../src/productions/application/errors/production.errors.js';
import { Production } from '../../../src/productions/domain/production.js';
import { TypeOrmProductionRepository } from '../../../src/productions/infrastructure/persistence/typeorm-production.repository.js';
import { Project } from '../../../src/projects/domain/project.js';
import { TypeOrmProjectRepository } from '../../../src/projects/infrastructure/persistence/typeorm-project.repository.js';
import { MediaAsset } from '../../../src/resources/domain/media-asset.js';
import { TypeOrmMediaAssetRepository } from '../../../src/resources/infrastructure/persistence/typeorm-media-asset.repository.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';

describe('Narration generation and registration (e2e)', () => {
  const whisper = vi.fn<WhisperRuntime['execute']>();
  const synthesize = vi.fn<SpeechSynthesizer['synthesize']>();
  const describeSpeech = vi.fn<NonNullable<SpeechSynthesizer['describe']>>();
  const describeWhisper = vi.fn<NonNullable<WhisperRuntime['describe']>>();
  let runner: QueryRunner;
  let context: TestingModule;
  let app: INestApplication<App>;
  let register: RegisterNarrationResultUseCase;
  let results: NarrationResultRepository;

  beforeAll(async () => {
    await dataSource.initialize();
    runner = dataSource.createQueryRunner();
    await runner.connect();
    expect(
      await runner.query(
        'SELECT current_database() AS db, current_user AS username'
      )
    ).toEqual([{ db: 'kinetik_test', username: 'kinetik_test' }]);

    await runner.startTransaction();
    const schema = 'registration_' + randomUUID().replaceAll('-', '');
    await runner.query(`CREATE SCHEMA "${schema}"`);
    await runner.query(`SET LOCAL search_path TO "${schema}"`);
    // Apply the real migrations in timestamp order, only inside this transaction.
    const migrations = [...dataSource.migrations].sort((a, b) =>
      a.constructor.name.slice(-13).localeCompare(b.constructor.name.slice(-13))
    );
    for (const migration of migrations) await migration.up(runner);

    // Bind every repository to the same connection and transaction.
    context = await Test.createTestingModule({
      imports: [NarrationResourcesModule]
    })
      .overrideProvider(AUDIO_TRANSCRIBER)
      .useValue(
        new WhisperAudioTranscriber({
          execute: whisper,
          describe: describeWhisper
        })
      )
      .overrideProvider(SPEECH_SYNTHESIZER)
      .useValue({ synthesize, describe: describeSpeech })
      .overrideProvider(ConfigService)
      .useValue(
        new ConfigService({ NODE_ENV: 'test', MEDIA_MAX_IMPORT_BYTES: 1048576 })
      )
      .useMocker((token) => (token === DataSource ? runner.manager : undefined))
      .compile();
    app = context.createNestApplication();
    await app.init();
    register = context.get(RegisterNarrationResultUseCase);
    results = context.get<NarrationResultRepository>(
      NARRATION_RESULT_REPOSITORY
    );
  });

  beforeEach(async () => {
    whisper.mockReset();
    synthesize.mockReset();
    describeSpeech.mockReset();
    describeWhisper.mockReset();
    // A nested TypeORM transaction creates a PostgreSQL savepoint.
    await runner.startTransaction();
  });

  afterEach(async () => {
    await runner.rollbackTransaction();
  });

  afterAll(async () => {
    try {
      if (app) await app.close();
      else await context?.close();
    } finally {
      try {
        if (runner?.isTransactionActive) await runner.rollbackTransaction();
      } finally {
        if (runner && !runner.isReleased) await runner.release();
        if (dataSource.isInitialized) await dataSource.destroy();
      }
    }
  });

  async function seedProduction(projectId: string, productionId: string) {
    const now = new Date('2026-12-22T09:00:00.000Z');
    const project = Project.create({ name: 'Narration test' }, projectId, now);
    const production = Production.create(
      { projectId, name: 'Reel', contentType: 'REEL' },
      productionId,
      now
    );
    await context.get(TypeOrmProjectRepository).insert(project);
    await context.get(TypeOrmProductionRepository).insert(production);
  }

  async function seed(
    origin: 'GENERATED' | 'IMPORTED' = 'GENERATED',
    wav?: Buffer
  ) {
    const fixture = createNarrationResultsFixture();
    const { projectId, productionId, audioAssetId, assetFileId, speech } =
      fixture;
    const now = new Date('2026-12-22T09:00:00.000Z');
    await seedProduction(projectId, productionId);
    if (wav) {
      const checksum = createHash('sha256').update(wav).digest('hex');
      speech.output.audio.checksum = checksum;
      fixture.subtitles.output.transcription.source.checksum = checksum;
    }
    const create =
      origin === 'GENERATED' ? MediaAsset.createGenerated : MediaAsset.create;
    const audio = create(
      { name: 'Audio', scope: { type: 'PRODUCTION', projectId, productionId } },
      { assetId: audioAssetId, fileId: assetFileId },
      { ...speech.output.audio, originalFileName: 'audio.wav' },
      now
    );
    await context.get(TypeOrmMediaAssetRepository).insert(audio);
    if (wav) {
      // Preparar directamente un archivo ya registrado en el directorio temporal de la prueba.
      const runtime = context.get(MediaRuntime);
      const path = join(
        runtime.storageRoot,
        audio.toSnapshot().file.storageKey
      );
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, wav, { flag: 'wx' });
    }
    return fixture;
  }

  describe('Narration queries HTTP', () => {
    const api = () => request(app.getHttpServer());
    const voices = '/narration/voices';
    const url = (id: string) => `/productions/${id}/narration/results`;

    it('lists only public selection fields for private evaluation', async () => {
      const response = await api()
        .get(voices)
        .query({ purpose: 'PRIVATE_EVALUATION' })
        .expect(200)
        .expect('Cache-Control', 'no-store');
      expect(response.body).toEqual(
        builtinVoiceProfiles
          .filter((profile) => profile.provenance.privateEvaluationAllowed)
          .map(({ id, version, name, gender, locale }) => ({
            id,
            version,
            name,
            gender,
            locale
          }))
      );
      expect(response.body.length).toBeGreaterThan(0);
    });
    it('excludes unverified voices from commercial use', async () => {
      await api().get(voices).query({ purpose: 'COMMERCIAL' }).expect(200, []);
    });
    it('requires a single valid purpose', async () => {
      await api().get(voices).expect(400);
      await api()
        .get(voices + '?purpose=INVALID')
        .expect(400);
      await api()
        .get(voices + '?purpose=COMMERCIAL&purpose=PRIVATE_EVALUATION')
        .expect(400);
    });
    it('distinguishes an empty production from a missing production', async () => {
      const { productionId } = await seed();
      await api().get(url(productionId)).expect(200, []);
      await api().get(url(randomUUID())).expect(404);
    });
    it('lists summaries newest first with both audio references and supports filtering', async () => {
      const { productionId, speech, subtitles, audioAssetId, assetFileId } =
        await seed();
      await register.execute(speech);
      await register.execute(subtitles);
      const summaries = [subtitles, speech].map(({ id, kind, createdAt }) => ({
        id,
        productionId,
        kind,
        createdAt,
        audioAssetId,
        assetFileId
      }));
      const response = await api()
        .get(url(productionId))
        .expect(200)
        .expect('Cache-Control', 'no-store');
      expect(response.body).toEqual(summaries);
      for (const summary of summaries) {
        await api()
          .get(url(productionId))
          .query({ kind: summary.kind })
          .expect(200, [summary]);
      }
    });
    it('retrieves complete synthesis and subtitle results without invoking engines', async () => {
      const { productionId, speech, subtitles } = await seed();
      for (const result of [speech, subtitles]) {
        await register.execute(result);
        const response = await api()
          .get(url(productionId) + '/' + result.id)
          .expect(200)
          .expect('Cache-Control', 'no-store');
        expect(response.body).toEqual(result);
      }
      expect(synthesize).not.toHaveBeenCalled();
      expect(whisper).not.toHaveBeenCalled();
    });
    it('keeps imported audio results scoped to their production', async () => {
      const { subtitles } = await seed('IMPORTED');
      const other = await seed();
      await register.execute(subtitles);
      await api().get(url(other.productionId)).expect(200, []);
      const foreign = await api()
        .get(url(other.productionId) + '/' + subtitles.id)
        .expect(404);
      const missing = await api()
        .get(url(other.productionId) + '/' + randomUUID())
        .expect(404);
      expect(foreign.body).toEqual(missing.body);
      await api()
        .get(url(subtitles.productionId) + '/' + subtitles.id)
        .expect(200, subtitles);
    });
    it('rejects invalid identifiers, unknown filters and repeated kinds', async () => {
      const path = url(randomUUID());
      await api().get(url('invalid')).expect(400);
      await api()
        .get(path + '/invalid')
        .expect(400);
      await api()
        .get(path + '?kind=INVALID')
        .expect(400);
      await api()
        .get(path + '?kind=SPEECH_SYNTHESIS&kind=SUBTITLE_GENERATION')
        .expect(400);
      await api()
        .get(path + '?other=1')
        .expect(400);
    });
  });

  function countResults() {
    return runner.manager.getRepository(NarrationResultEntity).count();
  }

  function silentWav() {
    // One second of silence, mono PCM16 at 24 kHz, for real FFprobe inspection.
    const audio = Buffer.alloc(48044);
    audio.write('RIFF', 0);
    audio.writeUInt32LE(audio.length - 8, 4);
    audio.write('WAVEfmt ', 8);
    audio.writeUInt32LE(16, 16);
    audio.writeUInt16LE(1, 20);
    audio.writeUInt16LE(1, 22);
    audio.writeUInt32LE(24000, 24);
    audio.writeUInt32LE(48000, 28);
    audio.writeUInt16LE(2, 32);
    audio.writeUInt16LE(16, 34);
    audio.write('data', 36);
    audio.writeUInt32LE(audio.length - 44, 40);
    return audio;
  }

  async function prepareGeneration() {
    const fixture = createNarrationResultsFixture();
    const { projectId, productionId, speech } = fixture;
    await seedProduction(projectId, productionId);
    const profile = builtinVoiceProfiles[0];
    const { output } = speech;
    output.input.voiceProfile = { id: profile.id, version: profile.version };
    output.reference = {
      id: profile.reference.id,
      checksum: profile.reference.checksum
    };
    output.provenance = profile.provenance;

    const audio = silentWav();
    output.audio.checksum = createHash('sha256').update(audio).digest('hex');
    synthesize.mockResolvedValueOnce({ audio, output });
    const request = { kind: speech.kind, productionId, input: output.input };
    return {
      projectId,
      request,
      audio,
      output,
      generate: context.get(GenerateNarrationUseCase)
    };
  }

  async function importAudio() {
    const projectId = randomUUID();
    const productionId = randomUUID();
    await seedProduction(projectId, productionId);
    const audio = silentWav();
    const asset = await context
      .get(MediaAssetsService)
      .importAsset(
        { name: 'Imported recording', scope: { type: 'PROJECT', projectId } },
        'recording.wav',
        Readable.from([audio])
      );
    const { id: audioAssetId, file } = asset.toSnapshot();
    return { productionId, audio, audioAssetId, assetFileId: file.id };
  }

  async function generateAudio() {
    const { request, audio, generate } = await prepareGeneration();
    const speech = await generate.execute(request);
    return { ...speech, audio };
  }

  describe('Stored narration candidate verification', () => {
    async function candidate(kind: 'speech' | 'subtitles') {
      const { speech, subtitles } = await seed(
        kind === 'speech' ? 'GENERATED' : 'IMPORTED',
        silentWav()
      );
      const result = kind === 'speech' ? speech : subtitles;
      result.compatibilityKey =
        result.kind === 'SPEECH_SYNTHESIS'
          ? synthesisCompatibilityKey(result.output)
          : subtitleCompatibilityKey(result.output);
      await register.execute(result);
      return result;
    }
    function queryFor(result: Awaited<ReturnType<typeof candidate>>) {
      return {
        resultId: result.id,
        productionId: result.productionId,
        kind: result.kind,
        compatibilityKey: result.compatibilityKey
      };
    }
    it.each(['speech', 'subtitles'] as const)(
      'reloads %s without invoking either engine or duplicating results',
      async (kind) => {
        const result = await candidate(kind);

        const verify = context.get(VerifyNarrationCandidateUseCase);
        await expect(verify.execute(queryFor(result))).resolves.toEqual(result);
        expect(synthesize).not.toHaveBeenCalled();
        expect(whisper).not.toHaveBeenCalled();
        expect(await countResults()).toBe(1);
        expect(
          await runner.manager.getRepository(AssetFileEntity).count()
        ).toBe(1);
      }
    );
    describe.each(['speech', 'subtitles'] as const)('%s source', (kind) => {
      it.each(['missing', 'truncated', 'changed'] as const)(
        'rejects a %s audio file without changing the saved result',
        async (damage) => {
          const result = await candidate(kind);
          const audioAssetId =
            result.kind === 'SPEECH_SYNTHESIS'
              ? result.audioAssetId
              : result.output.transcription.input.audioAssetId;
          const asset = await context
            .get(MediaAssetsService)
            .getAsset(audioAssetId);
          const path = await context
            .get(LocalMediaFileStorage)
            .getManagedPath(asset.toSnapshot().file.storageKey);
          const audio = await readFile(path);
          if (damage === 'missing') await unlink(path);
          else if (damage === 'truncated')
            await truncate(path, audio.length - 1);
          else {
            audio[audio.length - 1] ^= 1;
            await writeFile(path, audio, { flag: 'r+' });
          }

          await expect(
            context
              .get(VerifyNarrationCandidateUseCase)
              .execute(queryFor(result))
          ).rejects.toMatchObject({
            code:
              damage === 'changed'
                ? 'AUDIO_CHECKSUM_MISMATCH'
                : 'SOURCE_UNAVAILABLE'
          });
          expect(await results.findById(result.id)).toEqual(result);
          expect(synthesize).not.toHaveBeenCalled();
          expect(whisper).not.toHaveBeenCalled();
        }
      );
    });
    it('rejects a result from another active production', async () => {
      const result = await candidate('speech');
      const productionId = randomUUID();
      await seedProduction(randomUUID(), productionId);
      await expect(
        context
          .get(VerifyNarrationCandidateUseCase)
          .execute({ ...queryFor(result), productionId })
      ).resolves.toBeNull();
    });
    it('rejects a stale compatibility key even when the file is intact', async () => {
      const result = await candidate('subtitles');
      await expect(
        context
          .get(VerifyNarrationCandidateUseCase)
          .execute({ ...queryFor(result), compatibilityKey: '0'.repeat(64) })
      ).resolves.toBeNull();
    });
  });

  describe('Explicit narration reuse over HTTP', () => {
    const api = () => request(app.getHttpServer());
    const url = (productionId: string) =>
      '/productions/' + productionId + '/narration/operations';
    type OperationBody = Omit<NarrationOperationRequestInput, 'productionId'>;

    async function prepareReuse(kind: 'speech' | 'subtitles') {
      const audio = silentWav();
      const { speech, productionId, audioAssetId } = await seed(
        kind === 'speech' ? 'GENERATED' : 'IMPORTED',
        audio
      );
      if (kind === 'speech') {
        const profile = builtinVoiceProfiles[0];
        speech.output.input.voiceProfile = {
          id: profile.id,
          version: profile.version
        };
        speech.output.reference = {
          id: profile.reference.id,
          checksum: profile.reference.checksum
        };
        speech.output.provenance = profile.provenance;
        speech.compatibilityKey = synthesisCompatibilityKey(speech.output);
        await register.execute(speech);
        describeSpeech.mockResolvedValue({
          reference: speech.output.reference,
          engine: speech.output.engine
        });
        return {
          result: speech,
          audio,
          audioAssetId,
          body: {
            kind: speech.kind,
            input: speech.output.input,
            reuseResultId: speech.id
          }
        };
      }
      const response = whisperResponse();
      whisper.mockResolvedValueOnce(response);
      describeWhisper.mockResolvedValue({
        version: response.version,
        modelChecksum: response.modelChecksum,
        threads: response.threads
      });
      const result = await context.get(GenerateSubtitlesUseCase).execute({
        kind: 'SUBTITLE_GENERATION',
        productionId,
        input: { audioAssetId }
      });
      return {
        result,
        audio,
        audioAssetId,
        body: {
          kind: result.kind,
          input: result.output.transcription.input,
          reuseResultId: result.id
        }
      };
    }

    async function accept(productionId: string, body: OperationBody) {
      const response = await api()
        .post(url(productionId))
        .send(body)
        .expect(202)
        .expect('Cache-Control', 'no-store');
      const operation = narrationOperationSchema.parse(response.body);
      expect(operation).toMatchObject({
        productionId,
        kind: body.kind,
        status: 'PENDING'
      });
      return operation;
    }

    async function waitForTerminal(productionId: string, id: string) {
      return vi.waitFor(
        async () => {
          const response = await api()
            .get(url(productionId) + '/' + id)
            .expect(200)
            .expect('Cache-Control', 'no-store');
          const operation = narrationOperationSchema.parse(response.body);
          expect(operation.id).toBe(id);
          expect(['SUCCEEDED', 'FAILED', 'CANCELLED']).toContain(
            operation.status
          );
          return operation;
        },
        { timeout: 5000, interval: 25 }
      );
    }
    async function run(productionId: string, body: OperationBody) {
      const operation = await accept(productionId, body);
      return waitForTerminal(productionId, operation.id);
    }
    async function storagePath(audioAssetId: string) {
      const asset = await context
        .get(MediaAssetsService)
        .getAsset(audioAssetId);
      return context
        .get(LocalMediaFileStorage)
        .getManagedPath(asset.toSnapshot().file.storageKey);
    }

    async function inventory() {
      return {
        results: await countResults(),
        assets: await runner.manager.getRepository(MediaAssetEntity).count(),
        files: await runner.manager.getRepository(AssetFileEntity).count()
      };
    }

    it.each(['speech', 'subtitles'] as const)(
      'reuses persisted %s twice, without generating again or inserting new records',
      async (kind) => {
        const { result, audio, audioAssetId, body } = await prepareReuse(kind);
        const before = await inventory();
        const path = await storagePath(audioAssetId);
        for (let i = 0; i < 2; i++) {
          expect(await run(result.productionId, body)).toMatchObject({
            status: 'SUCCEEDED',
            resultId: result.id,
            reused: true
          });
        }
        expect(await inventory()).toEqual(before);
        expect(await results.findById(result.id)).toEqual(result);
        expect(await readFile(path)).toEqual(audio);
        expect(synthesize).not.toHaveBeenCalled();
        expect(whisper).toHaveBeenCalledTimes(kind === 'subtitles' ? 1 : 0);
        expect(describeSpeech).toHaveBeenCalledTimes(kind === 'speech' ? 2 : 0);
        expect(describeWhisper).toHaveBeenCalledTimes(
          kind === 'subtitles' ? 2 : 0
        );
      }
    );

    it('does not silently reuse a candidate when generation is requested again', async () => {
      const { result, audioAssetId, body } = await prepareReuse('subtitles');
      expect(await run(result.productionId, body)).toMatchObject({
        status: 'SUCCEEDED',
        resultId: result.id,
        reused: true
      });
      const before = await inventory();
      whisper.mockResolvedValueOnce(whisperResponse());
      const generated = await run(result.productionId, {
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId }
      });
      expect(generated).toMatchObject({ status: 'SUCCEEDED', reused: false });
      if (generated.status !== 'SUCCEEDED')
        throw new Error('Generation did not succeed');
      expect(generated.resultId).not.toBe(result.id);
      expect(await results.findById(result.id)).toEqual(result);
      expect(await inventory()).toEqual({
        ...before,
        results: before.results + 1
      });
      expect(whisper).toHaveBeenCalledTimes(2);
      expect(describeWhisper).toHaveBeenCalledTimes(1);
      expect(synthesize).not.toHaveBeenCalled();
    });

    it.each(['missing', 'foreign', 'text', 'engine'] as const)(
      'reports an incompatible speech candidate (%s) without starting a new synthesis',
      async (reason) => {
        const { result, body } = await prepareReuse('speech');
        if (result.kind !== 'SPEECH_SYNTHESIS')
          throw new Error('Expected synthesis');
        const before = await inventory();
        let productionId = result.productionId;
        let requestBody: OperationBody = body;
        if (reason === 'missing')
          requestBody = { ...body, reuseResultId: randomUUID() };
        if (reason === 'foreign') {
          productionId = randomUUID();
          await seedProduction(randomUUID(), productionId);
        }
        if (reason === 'text')
          requestBody = {
            ...body,
            input: { ...result.output.input, text: 'Otro guion' }
          };
        if (reason === 'engine')
          describeSpeech.mockResolvedValueOnce({
            reference: result.output.reference,
            engine: { ...result.output.engine, version: 'new-version' }
          });

        expect(await run(productionId, requestBody)).toMatchObject({
          status: 'FAILED',
          error: { code: 'RESULT_INCOMPATIBLE', retryable: false }
        });
        expect(await inventory()).toEqual(before);
        expect(await results.findById(result.id)).toEqual(result);
        expect(synthesize).not.toHaveBeenCalled();
        expect(whisper).not.toHaveBeenCalled();
      }
    );

    it('rejects an outdated subtitle configuration without transcribing again', async () => {
      const { result, body } = await prepareReuse('subtitles');
      const before = await inventory();
      const response = whisperResponse();
      describeWhisper.mockResolvedValueOnce({
        version: response.version,
        modelChecksum: response.modelChecksum,
        threads: response.threads + 1
      });
      expect(await run(result.productionId, body)).toMatchObject({
        status: 'FAILED',
        error: { code: 'RESULT_INCOMPATIBLE', retryable: false }
      });
      expect(await results.findById(result.id)).toEqual(result);
      expect(await inventory()).toEqual(before);
      expect(whisper).toHaveBeenCalledTimes(1);
      expect(synthesize).not.toHaveBeenCalled();
    });

    it('preserves the saved result if the voice is no longer authorized', async () => {
      const { result, body } = await prepareReuse('speech');
      const before = await inventory();
      describeSpeech.mockRejectedValueOnce(
        new SpeechSynthesisError('VOICE_NOT_AUTHORIZED')
      );
      expect(await run(result.productionId, body)).toMatchObject({
        status: 'FAILED',
        error: { code: 'VOICE_NOT_AUTHORIZED', retryable: false }
      });
      expect(await results.findById(result.id)).toEqual(result);
      expect(await inventory()).toEqual(before);
      expect(synthesize).not.toHaveBeenCalled();
      expect(whisper).not.toHaveBeenCalled();
    });

    describe.each(['speech', 'subtitles'] as const)(
      '%s file integrity over HTTP',
      (kind) => {
        it.each(['missing', 'truncated', 'changed'] as const)(
          'rejects a %s source without generating a replacement',
          async (damage) => {
            const { result, body, audioAssetId, audio } =
              await prepareReuse(kind);
            const before = await inventory();
            const path = await storagePath(audioAssetId);
            if (damage === 'missing') await unlink(path);
            else if (damage === 'truncated')
              await truncate(path, audio.length - 1);
            else {
              const changed = Buffer.from(audio);
              changed[changed.length - 1] ^= 1;
              await writeFile(path, changed, { flag: 'r+' });
            }
            expect(await run(result.productionId, body)).toMatchObject({
              status: 'FAILED',
              error: {
                code:
                  damage === 'changed'
                    ? 'RESULT_INCOMPATIBLE'
                    : 'SOURCE_UNAVAILABLE',
                retryable: false
              }
            });
            expect(await inventory()).toEqual(before);
            expect(await results.findById(result.id)).toEqual(result);
            expect(synthesize).not.toHaveBeenCalled();
            expect(whisper).toHaveBeenCalledTimes(kind === 'subtitles' ? 1 : 0);
          }
        );
      }
    );

    it('holds the operation reservation until cancellation of a reuse is confirmed', async () => {
      const { result, body } = await prepareReuse('speech');
      if (result.kind !== 'SPEECH_SYNTHESIS')
        throw new Error('Expected synthesis');
      const before = await inventory();
      let finish!: () => void;
      describeSpeech.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            finish = () =>
              resolve({
                reference: result.output.reference,
                engine: result.output.engine
              });
          })
      );
      const operation = await accept(result.productionId, body);
      const path = url(result.productionId) + '/' + operation.id;
      try {
        await vi.waitFor(() => expect(describeSpeech).toHaveBeenCalledTimes(1));
        const foreign = url(randomUUID()) + '/' + operation.id;
        await api().get(foreign).expect(404);
        await api()
          .post(foreign + '/cancel')
          .expect(404);
        expect((await api().get(path).expect(200)).body).toMatchObject({
          status: 'RUNNING',
          stage: 'PREPARING'
        });
        expect(
          (await api().post(url(result.productionId)).send(body).expect(409))
            .body.code
        ).toBe('NARRATION_BUSY');
        expect(
          (
            await api()
              .post(path + '/cancel')
              .expect(200)
          ).body.status
        ).toBe('CANCELLING');
        expect(describeSpeech.mock.calls[0][1]?.aborted).toBe(true);
        await api().post(url(result.productionId)).send(body).expect(409);
      } finally {
        finish?.();
      }
      expect(
        await waitForTerminal(result.productionId, operation.id)
      ).toMatchObject({ status: 'CANCELLED' });
      expect(await run(result.productionId, body)).toMatchObject({
        status: 'SUCCEEDED',
        resultId: result.id,
        reused: true
      });
      expect(await inventory()).toEqual(before);
      expect(synthesize).not.toHaveBeenCalled();
      expect(whisper).not.toHaveBeenCalled();
    });
  });

  function whisperResponse() {
    return {
      version: '1.9.6',
      modelChecksum: WHISPER_MODEL_CHECKSUM,
      threads: 8,
      dtwEnabled: true,
      rawOutput: {
        model: { type: 'small', multilingual: true },
        params: { language: 'es', translate: false },
        result: { language: 'es' },
        transcription: [
          {
            text: 'Organizá tus gastos.',
            offsets: { from: 0, to: 1000 },
            tokens: [
              { id: 1, text: 'Organizá', t_dtw: 15 },
              { id: 2, text: ' tus', t_dtw: 50 },
              { id: 3, text: ' gastos.', t_dtw: 65 }
            ]
          }
        ]
      }
    };
  }

  it.each(['GENERATED', 'IMPORTED'] as const)(
    'persists word timings and the initial gap for %s audio',
    async (origin) => {
      const source =
        origin === 'GENERATED' ? await generateAudio() : await importAudio();
      const { audioAssetId, productionId, audio, assetFileId } = source;
      const asset = await context
        .get(MediaAssetsService)
        .getAsset(audioAssetId);
      expect(asset.toSnapshot().originType).toBe(origin);
      whisper.mockResolvedValueOnce(whisperResponse());
      const result = await context.get(GenerateSubtitlesUseCase).execute({
        kind: 'SUBTITLE_GENERATION',
        productionId,
        input: { audioAssetId }
      });
      expect(whisper).toHaveBeenCalledTimes(1);
      expect(whisper.mock.calls[0][0].audio.equals(audio)).toBe(true);
      expect(synthesize).toHaveBeenCalledTimes(origin === 'GENERATED' ? 1 : 0);
      const saved = await results.findById(result.id);
      expect(saved).toEqual(result);
      expect(saved).toMatchObject({
        kind: 'SUBTITLE_GENERATION',
        productionId,
        output: {
          transcription: {
            input: { audioAssetId, method: 'DTW', language: 'es' },
            source: {
              assetFileId,
              checksum: createHash('sha256').update(audio).digest('hex'),
              durationMs: 1000
            },
            words: [
              { text: 'Organizá', startMs: 150, endMs: 500 },
              { text: 'tus', startMs: 500, endMs: 650 },
              { text: 'gastos.', startMs: 650, endMs: 1000 }
            ]
          },
          groups: [
            {
              text: 'Organizá tus gastos.',
              startMs: 150,
              endMs: 1000,
              startWordIndex: 0,
              endWordIndexExclusive: 3
            }
          ]
        }
      });
      const linked = await results.findByAudioAssetId(audioAssetId);
      expect(linked).toContainEqual(result);
      expect(linked).toHaveLength(origin === 'GENERATED' ? 2 : 1);
      if ('id' in source)
        expect(linked).toContainEqual(
          expect.objectContaining({ kind: 'SPEECH_SYNTHESIS', id: source.id })
        );
      expect(
        await results.findCompatibleCandidates({
          productionId,
          kind: result.kind,
          compatibilityKey: result.compatibilityKey
        })
      ).toEqual([result]);
    }
  );

  it('keeps the original synthesis when no speech is recognized', async () => {
    const { id, productionId, audioAssetId } = await generateAudio();
    const response = whisperResponse();
    response.rawOutput.transcription = [];
    whisper.mockResolvedValueOnce(response);
    await expect(
      context.get(GenerateSubtitlesUseCase).execute({
        kind: 'SUBTITLE_GENERATION',
        productionId,
        input: { audioAssetId }
      })
    ).rejects.toMatchObject({ code: 'NO_SPEECH' });
    expect(await results.findByAudioAssetId(audioAssetId)).toMatchObject([
      { id, kind: 'SPEECH_SYNTHESIS' }
    ]);
    expect(await countResults()).toBe(1);
  });

  it('rejects a changed imported file before invoking Whisper', async () => {
    const { productionId, audioAssetId, audio } = await importAudio();
    const asset = await context.get(MediaAssetsService).getAsset(audioAssetId);
    const path = await context
      .get(LocalMediaFileStorage)
      .getManagedPath(asset.toSnapshot().file.storageKey);
    const altered = Buffer.from(audio);
    altered[altered.length - 1] = 1;
    await writeFile(path, altered, { flag: 'r+' });
    await expect(
      context.get(GenerateSubtitlesUseCase).execute({
        kind: 'SUBTITLE_GENERATION',
        productionId,
        input: { audioAssetId }
      })
    ).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
    expect(whisper).not.toHaveBeenCalled();
    expect(await countResults()).toBe(0);
  });

  it('publishes the synthesized WAV and reloads the linked production result', async () => {
    const { projectId, request, audio, output, generate } =
      await prepareGeneration();
    const result = await generate.execute(request);
    expect(synthesize).toHaveBeenCalledExactlyOnceWith(
      request.input,
      undefined
    );
    expect(result.output).toEqual(output);
    expect(await results.findById(result.id)).toEqual(result);
    expect(
      await results.findCompatibleCandidates({
        productionId: request.productionId,
        kind: request.kind,
        compatibilityKey: result.compatibilityKey
      })
    ).toEqual([result]);
    const asset = await context
      .get(TypeOrmMediaAssetRepository)
      .findById(result.audioAssetId);
    if (!asset) throw new Error('Missing generated audio');
    const snapshot = asset.toSnapshot();
    expect(snapshot).toMatchObject({
      scope: {
        type: 'PRODUCTION',
        projectId,
        productionId: request.productionId
      },
      originType: 'GENERATED',
      file: {
        ...output.audio,
        id: result.assetFileId,
        availability: 'AVAILABLE'
      }
    });
    const path = await context
      .get(LocalMediaFileStorage)
      .getManagedPath(snapshot.file.storageKey);
    expect((await readFile(path)).equals(audio)).toBe(true);
  });

  it('rejects altered WAV bytes before persisting an asset, file or result', async () => {
    const { request, audio, generate } = await prepareGeneration();
    audio[audio.length - 1] = 1;
    await expect(generate.execute(request)).rejects.toThrow(
      'Generated audio does not match the synthesis result'
    );
    expect(await runner.manager.getRepository(MediaAssetEntity).count()).toBe(
      0
    );
    expect(await runner.manager.getRepository(AssetFileEntity).count()).toBe(0);
    expect(await countResults()).toBe(0);
  });

  it('persists synthesis and subtitles linked to the same generated audio', async () => {
    const { speech, subtitles, productionId, audioAssetId } = await seed();
    await register.execute(speech);
    await register.execute(subtitles);
    expect(await countResults()).toBe(2);
    expect(await results.findByProduction(productionId)).toEqual([
      subtitles,
      speech
    ]);
    expect(await results.findByAudioAssetId(audioAssetId)).toEqual([
      subtitles,
      speech
    ]);
  });

  it('keeps imported audio subtitles intact when synthesis is rejected', async () => {
    const { speech, subtitles } = await seed('IMPORTED');
    await register.execute(subtitles);
    await expect(register.execute(speech)).rejects.toMatchObject({
      code: 'INVALID_AUDIO_ORIGIN'
    });
    expect(await countResults()).toBe(1);
    expect(await results.findById(subtitles.id)).toEqual(subtitles);
    expect(await results.findById(speech.id)).toBeNull();
  });

  it('rejects a mismatched checksum without inserting a result', async () => {
    const { speech } = await seed();
    speech.output.audio.checksum = 'f'.repeat(64);
    await expect(register.execute(speech)).rejects.toMatchObject({
      code: 'AUDIO_CHECKSUM_MISMATCH'
    });
    expect(await countResults()).toBe(0);
  });

  it('rejects audio scoped to another production in the same project', async () => {
    const { subtitles, projectId } = await seed();
    const other = Production.create(
      { projectId, name: 'Other', contentType: 'REEL' },
      randomUUID(),
      new Date('2026-12-22T09:01:00.000Z')
    );
    await context.get(TypeOrmProductionRepository).insert(other);
    await expect(
      register.execute({ ...subtitles, productionId: other.id })
    ).rejects.toMatchObject({ code: 'RESOURCE_SCOPE_MISMATCH' });
    expect(await countResults()).toBe(0);
  });

  it('blocks registration after the project is archived', async () => {
    const { speech, projectId } = await seed();
    await runner.query(
      "UPDATE projects SET status = 'ARCHIVED' WHERE id = $1",
      [projectId]
    );
    await expect(register.execute(speech)).rejects.toBeInstanceOf(
      ProductionProjectArchivedError
    );
    expect(await countResults()).toBe(0);
  });

  it('does not overwrite an existing result on a duplicate insert', async () => {
    const { speech } = await seed();
    await register.execute(speech);
    await runner.startTransaction();
    try {
      await expect(
        register.execute({ ...speech, compatibilityKey: 'f'.repeat(64) })
      ).rejects.toMatchObject({ driverError: { code: '23505' } });
    } finally {
      await runner.rollbackTransaction();
    }
    expect(await countResults()).toBe(1);
    expect(await results.findById(speech.id)).toEqual(speech);
  });
});
