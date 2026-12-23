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
            RegisterNarrationResultUseCase
          ],
          useFactory: (
            results: NarrationResultRepository,
            storage: StoreNarrationAudioUseCase,
            register: RegisterNarrationResultUseCase
          ) => ({ results, storage, register })
        }
      ]
    })
      .overrideModule(ResourcesModule)
      .useModule(StubResourcesModule)
      .useMocker((token) =>
        token === DataSource ? { getRepository } : undefined
      )
      .compile();

    try {
      const { results, storage, register } = context.get<{
        results: NarrationResultRepository;
        storage: StoreNarrationAudioUseCase;
        register: RegisterNarrationResultUseCase;
      }>(consumer);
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
