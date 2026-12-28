import { ResolveNarrationQueryUseCase } from './application/use-cases/resolve-narration-query.use-case.js';
import { VerifyNarrationCandidateUseCase } from './application/use-cases/verify-narration-candidate.use-case.js';
import { NarrationQueriesController } from './presentation/narration-queries.controller.js';
import { QueryNarrationResultsUseCase } from './application/use-cases/query-narration-results.use-case.js';
import { NarrationOperationsController } from './presentation/narration-operations.controller.js';
import { NarrationOperations } from './application/narration-operations.js';
import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { ProductionsModule } from '../productions/productions.module.js';
import { HeavyOperationSlot } from '../productions/application/heavy-operation-slot.js';
import { GetProductionUseCase } from '../productions/application/use-cases/get-production.use-case.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { GetProjectUseCase } from '../projects/application/use-cases/get-project.use-case.js';
import { RegisterNarrationResultUseCase } from './application/use-cases/register-narration-result.use-case.js';
import { ResourcesModule } from '../resources/resources.module.js';

import { MediaAssetsService } from '../resources/application/media-assets.service.js';

import type { SpeechSynthesizer } from './application/ports/speech-synthesizer.js';
import { GenerateNarrationUseCase } from './application/use-cases/generate-narration.use-case.js';
import { GenerateSubtitlesUseCase } from './application/use-cases/generate-subtitles.use-case.js';
import type { AudioTranscriber } from './application/ports/audio-transcriber.js';
import { createTranscriptionAudioReader } from './infrastructure/read-transcription-audio.js';
import { MediaRuntimeModule } from '../resources/infrastructure/storage/media-runtime.module.js';
import { LocalMediaFileStorage } from '../resources/infrastructure/storage/local-media-file-storage.js';
import {
  NarrationModule,
  AUDIO_TRANSCRIBER,
  SPEECH_SYNTHESIZER
} from './narration.module.js';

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
    MediaRuntimeModule,
    NarrationModule,
    ResourcesModule,
    ProductionsModule,
    ProjectsModule
  ],
  controllers: [NarrationOperationsController, NarrationQueriesController],
  providers: [
    {
      provide: ResolveNarrationQueryUseCase,
      inject: [
        RegisterNarrationResultUseCase,
        MediaAssetsService,
        SPEECH_SYNTHESIZER,
        AUDIO_TRANSCRIBER
      ],
      useFactory: (
        register: RegisterNarrationResultUseCase,
        resources: MediaAssetsService,
        speech: SpeechSynthesizer,
        subtitles: AudioTranscriber
      ) =>
        new ResolveNarrationQueryUseCase(register, resources, speech, subtitles)
    },

    {
      provide: VerifyNarrationCandidateUseCase,
      inject: [
        RegisterNarrationResultUseCase,
        NARRATION_RESULT_REPOSITORY,
        MediaAssetsService,
        LocalMediaFileStorage
      ],
      useFactory: (
        register: RegisterNarrationResultUseCase,
        results: NarrationResultRepository,
        resources: MediaAssetsService,
        storage: LocalMediaFileStorage
      ) =>
        new VerifyNarrationCandidateUseCase(
          register,
          results,
          resources,
          createTranscriptionAudioReader(storage)
        )
    },
    {
      provide: QueryNarrationResultsUseCase,
      inject: [GetProductionUseCase, NARRATION_RESULT_REPOSITORY],
      useFactory: (
        production: GetProductionUseCase,
        results: NarrationResultRepository
      ) => new QueryNarrationResultsUseCase(production, results)
    },
    {
      provide: NarrationOperations,
      inject: [
        GenerateNarrationUseCase,
        GenerateSubtitlesUseCase,
        ResolveNarrationQueryUseCase,
        VerifyNarrationCandidateUseCase,
        HeavyOperationSlot
      ],
      useFactory: (
        speech: GenerateNarrationUseCase,
        subtitles: GenerateSubtitlesUseCase,
        resolveQuery: ResolveNarrationQueryUseCase,
        verifyCandidate: VerifyNarrationCandidateUseCase,
        slot: HeavyOperationSlot
      ) =>
        new NarrationOperations(
          speech,
          subtitles,
          resolveQuery,
          verifyCandidate,
          slot
        )
    },
    {
      provide: GenerateSubtitlesUseCase,
      inject: [
        MediaAssetsService,
        LocalMediaFileStorage,
        AUDIO_TRANSCRIBER,
        RegisterNarrationResultUseCase
      ],
      useFactory: (
        resources: MediaAssetsService,
        storage: LocalMediaFileStorage,
        transcriber: AudioTranscriber,
        register: RegisterNarrationResultUseCase
      ) =>
        new GenerateSubtitlesUseCase(
          resources,
          createTranscriptionAudioReader(storage),
          transcriber,
          register
        )
    },
    {
      provide: GenerateNarrationUseCase,
      inject: [
        SPEECH_SYNTHESIZER,
        StoreNarrationAudioUseCase,
        RegisterNarrationResultUseCase
      ],
      useFactory: (
        synthesizer: SpeechSynthesizer,
        storage: StoreNarrationAudioUseCase,
        register: RegisterNarrationResultUseCase
      ) => new GenerateNarrationUseCase(synthesizer, storage, register)
    },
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
    NarrationOperations,
    GenerateSubtitlesUseCase,
    GenerateNarrationUseCase,
    StoreNarrationAudioUseCase,
    RegisterNarrationResultUseCase,
    NARRATION_RESULT_REPOSITORY
  ]
})
export class NarrationResourcesModule {}
