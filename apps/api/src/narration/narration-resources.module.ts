import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ProductionsModule } from '../productions/productions.module.js';
import { GetProductionUseCase } from '../productions/application/use-cases/get-production.use-case.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { GetProjectUseCase } from '../projects/application/use-cases/get-project.use-case.js';
import { RegisterNarrationResultUseCase } from './application/use-cases/register-narration-result.use-case.js';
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
  imports: [
    NarrationModule,
    ResourcesModule,
    ProductionsModule,
    ProjectsModule
  ],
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
      provide: RegisterNarrationResultUseCase,
      inject: [
        GetProductionUseCase,
        GetProjectUseCase,
        MediaAssetsService,
        NARRATION_RESULT_REPOSITORY
      ],
      useFactory: (
        getProduction: GetProductionUseCase,
        getProject: GetProjectUseCase,
        resources: MediaAssetsService,
        results: NarrationResultRepository
      ) =>
        new RegisterNarrationResultUseCase(
          getProduction,
          getProject,
          resources,
          results
        )
    },
    {
      provide: StoreNarrationAudioUseCase,
      inject: [VoiceCatalog, MediaAssetsService],
      useFactory: (catalog: VoiceCatalog, resources: MediaAssetsService) =>
        new StoreNarrationAudioUseCase(catalog, resources)
    }
  ],
  exports: [
    StoreNarrationAudioUseCase,
    RegisterNarrationResultUseCase,
    NARRATION_RESULT_REPOSITORY
  ]
})
export class NarrationResourcesModule {}
