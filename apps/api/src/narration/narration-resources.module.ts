import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ResourcesModule } from '../resources/resources.module.js';

import { MediaAssetsService } from '../resources/application/media-assets.service.js';

import { NarrationModule } from './narration.module.js';

import { VoiceCatalog } from './domain/voice-catalog.js';

import { StoreNarrationAudioUseCase } from './application/use-cases/store-narration-audio.use-case.js';

import type { NarrationResultRepository } from './domain/narration-result.repository.js';
import { NarrationResultEntity } from './infrastructure/persistence/narration-result.entity.js';
import { TypeOrmNarrationResultRepository } from './infrastructure/persistence/typeorm-narration-result.repository.js';

export const NARRATION_RESULT_REPOSITORY = Symbol(
  'NARRATION_RESULT_REPOSITORY'
);

@Module({
  imports: [NarrationModule, ResourcesModule],
  providers: [
    {
      provide: NARRATION_RESULT_REPOSITORY,
      inject: [DataSource],
      useFactory: (dataSource: DataSource): NarrationResultRepository =>
        new TypeOrmNarrationResultRepository(
          dataSource.getRepository(NarrationResultEntity)
        )
    },
    {
      provide: StoreNarrationAudioUseCase,
      inject: [VoiceCatalog, MediaAssetsService],
      useFactory: (catalog: VoiceCatalog, resources: MediaAssetsService) =>
        new StoreNarrationAudioUseCase(catalog, resources)
    }
  ],
  exports: [StoreNarrationAudioUseCase, NARRATION_RESULT_REPOSITORY]
})
export class NarrationResourcesModule {}
