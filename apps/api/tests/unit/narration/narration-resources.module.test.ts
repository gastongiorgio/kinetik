import { NarrationOperations } from '../../../src/narration/application/narration-operations.js';
import { ResolveNarrationQueryUseCase } from '../../../src/narration/application/use-cases/resolve-narration-query.use-case.js';
import { createNarrationResultsFixture } from '../../fixtures/narration/narration-results.fixture.js';
import { VerifyNarrationCandidateUseCase } from '../../../src/narration/application/use-cases/verify-narration-candidate.use-case.js';
import { GenerateSubtitlesUseCase } from '../../../src/narration/application/use-cases/generate-subtitles.use-case.js';
import { MediaRuntime } from '../../../src/resources/infrastructure/storage/media-runtime.module.js';
import { LocalMediaFileStorage } from '../../../src/resources/infrastructure/storage/local-media-file-storage.js';
import { GenerateNarrationUseCase } from '../../../src/narration/application/use-cases/generate-narration.use-case.js';
import { randomUUID } from 'node:crypto';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { describe, expect, it, vi } from 'vitest';

import { MediaAssetsService } from '../../../src/resources/application/media-assets.service.js';
import { ResourcesModule } from '../../../src/resources/resources.module.js';
import { RegisterNarrationResultUseCase } from '../../../src/narration/application/use-cases/register-narration-result.use-case.js';
import { StoreNarrationAudioUseCase } from '../../../src/narration/application/use-cases/store-narration-audio.use-case.js';
import type { NarrationResultRepository } from '../../../src/narration/domain/narration-result.repository.js';
import { NarrationResultEntity } from '../../../src/narration/infrastructure/persistence/narration-result.entity.js';
import {
  NARRATION_RESULT_REPOSITORY,
  NarrationResourcesModule
} from '../../../src/narration/narration-resources.module.js';

@Module({
  providers: [{ provide: MediaAssetsService, useValue: {} }],
  exports: [MediaAssetsService]
})
class StubResourcesModule {}

describe('NarrationResourcesModule', () => {
  it('exports result registration, repository and audio storage to consumers', async () => {
    const findOneBy = vi.fn().mockResolvedValue(null);
    const getRepository = vi.fn().mockReturnValue({ findOneBy });
    const consumer = Symbol('consumer');
    const context = await Test.createTestingModule({
      imports: [NarrationResourcesModule],
      providers: [
        {
          provide: consumer,
          inject: [
            NARRATION_RESULT_REPOSITORY,
            StoreNarrationAudioUseCase,
            GenerateNarrationUseCase,
            GenerateSubtitlesUseCase,
            RegisterNarrationResultUseCase
          ],
          useFactory: (
            results: NarrationResultRepository,
            storage: StoreNarrationAudioUseCase,
            generate: GenerateNarrationUseCase,
            subtitles: GenerateSubtitlesUseCase,
            register: RegisterNarrationResultUseCase
          ) => ({ results, storage, generate, subtitles, register })
        }
      ]
    })
      .overrideProvider(MediaRuntime)
      .useValue({})
      .overrideProvider(LocalMediaFileStorage)
      .useValue({})
      .overrideModule(ResourcesModule)
      .useModule(StubResourcesModule)
      .useMocker((token) =>
        token === DataSource ? { getRepository } : undefined
      )
      .compile();

    try {
      const { results, storage, generate, subtitles, register } = context.get<{
        results: NarrationResultRepository;
        storage: StoreNarrationAudioUseCase;
        generate: GenerateNarrationUseCase;
        subtitles: GenerateSubtitlesUseCase;
        register: RegisterNarrationResultUseCase;
      }>(consumer);
      expect(context.get(VerifyNarrationCandidateUseCase)).toBeInstanceOf(
        VerifyNarrationCandidateUseCase
      );
      const { speech } = createNarrationResultsFixture();
      const resolveQuery = vi
        .spyOn(context.get(ResolveNarrationQueryUseCase), 'execute')
        .mockResolvedValue({
          productionId: speech.productionId,
          kind: speech.kind,
          compatibilityKey: speech.compatibilityKey
        });
      const verifyCandidate = vi
        .spyOn(context.get(VerifyNarrationCandidateUseCase), 'execute')
        .mockResolvedValue(speech);
      const ops = context.get(NarrationOperations);
      const request = {
        productionId: speech.productionId,
        kind: speech.kind,
        input: speech.output.input,
        reuseResultId: speech.id
      };
      const { id: operationId } = ops.start(request);
      await vi.waitFor(() =>
        expect(ops.get(speech.productionId, operationId)).toMatchObject({
          status: 'SUCCEEDED',
          resultId: speech.id,
          reused: true
        })
      );
      expect(resolveQuery).toHaveBeenCalledTimes(1);
      expect(verifyCandidate).toHaveBeenCalledTimes(1);
      expect(subtitles).toBeInstanceOf(GenerateSubtitlesUseCase);
      expect(generate).toBeInstanceOf(GenerateNarrationUseCase);
      expect(register).toBeInstanceOf(RegisterNarrationResultUseCase);
      expect(storage).toBeInstanceOf(StoreNarrationAudioUseCase);
      expect(getRepository).toHaveBeenCalledWith(NarrationResultEntity);
      expect(findOneBy).not.toHaveBeenCalled();
      const id = randomUUID();
      await expect(results.findById(id)).resolves.toBeNull();
      expect(findOneBy).toHaveBeenCalledWith({ id });
    } finally {
      await context.close();
    }
  });
});
