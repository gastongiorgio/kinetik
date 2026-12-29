import { MediaRuntimeModule } from '../resources/infrastructure/storage/media-runtime.module.js';
import { LocalMediaFileStorage } from '../resources/infrastructure/storage/local-media-file-storage.js';
import { LocalRenderInputs } from './infrastructure/local-render-inputs.js';
import { configuredRenderEngine } from './infrastructure/local-render-engine.js';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../config/env.schema.js';
import {
  RenderJobs,
  RENDER_ENGINE,
  type RenderEngine
} from './application/render-jobs.js';
import { RenderJobsController } from './presentation/render-jobs.controller.js';
import { RenderResultsController } from './presentation/render-results.controller.js';
import { RenderResults } from './application/render-results.js';
import { Logger, Module } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { HeavyOperationSlot } from './application/heavy-operation-slot.js';
import { RenderJobStore } from './infrastructure/persistence/render-job.store.js';

import { GetProjectUseCase } from '../projects/application/use-cases/get-project.use-case.js';
import { ProjectsModule } from '../projects/projects.module.js';

import { CreateProductionUseCase } from './application/use-cases/create-production.use-case.js';
import { GetProductionUseCase } from './application/use-cases/get-production.use-case.js';
import { ListProductionsUseCase } from './application/use-cases/list-productions.use-case.js';
import { RenameProductionUseCase } from './application/use-cases/rename-production.use-case.js';

import { CreateProductionDraftUseCase } from './application/use-cases/create-production-draft.use-case.js';
import { GetProductionDraftUseCase } from './application/use-cases/get-production-draft.use-case.js';
import { UpdateProductionDraftUseCase } from './application/use-cases/update-production-draft.use-case.js';

import { ProductionEntity } from './infrastructure/persistence/production.entity.js';
import { ProductionDraftEntity } from './infrastructure/persistence/production-draft.entity.js';

import { TypeOrmProductionRepository } from './infrastructure/persistence/typeorm-production.repository.js';
import { TypeOrmProductionDraftRepository } from './infrastructure/persistence/typeorm-production-draft.repository.js';

import { ProductionsController } from './presentation/productions.controller.js';
import { ProductionDraftsController } from './presentation/production-drafts.controller.js';

@Module({
  imports: [ConfigModule, ProjectsModule, MediaRuntimeModule],
  controllers: [
    RenderJobsController,
    RenderResultsController,
    ProductionsController,
    ProductionDraftsController
  ],
  providers: [
    {
      provide: LocalRenderInputs,
      inject: [DataSource, LocalMediaFileStorage],
      useFactory: (db: DataSource, storage: LocalMediaFileStorage) =>
        new LocalRenderInputs(db, storage)
    },
    {
      provide: RENDER_ENGINE,
      inject: [ConfigService, LocalRenderInputs, LocalMediaFileStorage],
      useFactory: (
        config: ConfigService<EnvironmentVariables, true>,
        inputs: LocalRenderInputs,
        storage: LocalMediaFileStorage
      ) =>
        configuredRenderEngine(
          {
            FFMPEG_PATH: config.get('FFMPEG_PATH', { infer: true }),
            FFPROBE_PATH: config.get('FFPROBE_PATH', { infer: true }),
            RENDER_HYPERFRAMES_CLI: config.get('RENDER_HYPERFRAMES_CLI', {
              infer: true
            }),
            RENDER_FONT_ROOT: config.get('RENDER_FONT_ROOT', { infer: true })
          },
          inputs,
          storage,
          (message) => Logger.warn(message, 'LocalRenderEngine')
        )
    },
    {
      provide: RenderJobs,
      inject: [RenderJobStore, RENDER_ENGINE],
      useFactory: (store: RenderJobStore, engine: RenderEngine) =>
        new RenderJobs(store, engine, (id) =>
          Logger.error(
            'Render state could not be saved for ' + id,
            'RenderJobs'
          )
        )
    },
    {
      provide: RenderResults,
      inject: [RenderJobStore, LocalMediaFileStorage],
      useFactory: (store: RenderJobStore, storage: LocalMediaFileStorage) =>
        new RenderResults(store, storage)
    },
    HeavyOperationSlot,
    {
      provide: RenderJobStore,
      inject: [DataSource, HeavyOperationSlot],
      useFactory: (source: DataSource, slot: HeavyOperationSlot) =>
        new RenderJobStore(source, slot)
    },
    {
      provide: TypeOrmProductionRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmProductionRepository(
          dataSource.getRepository(ProductionEntity)
        )
    },
    {
      provide: CreateProductionUseCase,
      inject: [TypeOrmProductionRepository, GetProjectUseCase],
      useFactory: (
        repository: TypeOrmProductionRepository,
        getProject: GetProjectUseCase
      ) => new CreateProductionUseCase(repository, getProject)
    },
    {
      provide: GetProductionUseCase,
      inject: [TypeOrmProductionRepository],
      useFactory: (repository: TypeOrmProductionRepository) =>
        new GetProductionUseCase(repository)
    },
    {
      provide: ListProductionsUseCase,
      inject: [TypeOrmProductionRepository],
      useFactory: (repository: TypeOrmProductionRepository) =>
        new ListProductionsUseCase(repository)
    },
    {
      provide: RenameProductionUseCase,
      inject: [TypeOrmProductionRepository, GetProjectUseCase],
      useFactory: (
        repository: TypeOrmProductionRepository,
        getProject: GetProjectUseCase
      ) => new RenameProductionUseCase(repository, getProject)
    },
    {
      provide: TypeOrmProductionDraftRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmProductionDraftRepository(
          dataSource.getRepository(ProductionDraftEntity)
        )
    },
    {
      provide: CreateProductionDraftUseCase,
      inject: [
        TypeOrmProductionDraftRepository,
        TypeOrmProductionRepository,
        GetProjectUseCase
      ],
      useFactory: (
        repository: TypeOrmProductionDraftRepository,
        productionRepository: TypeOrmProductionRepository,
        getProject: GetProjectUseCase
      ) =>
        new CreateProductionDraftUseCase(
          repository,
          productionRepository,
          getProject
        )
    },
    {
      provide: GetProductionDraftUseCase,
      inject: [TypeOrmProductionDraftRepository],
      useFactory: (repository: TypeOrmProductionDraftRepository) =>
        new GetProductionDraftUseCase(repository)
    },
    {
      provide: UpdateProductionDraftUseCase,
      inject: [
        TypeOrmProductionDraftRepository,
        TypeOrmProductionRepository,
        GetProjectUseCase
      ],
      useFactory: (
        repository: TypeOrmProductionDraftRepository,
        productionRepository: TypeOrmProductionRepository,
        getProject: GetProjectUseCase
      ) =>
        new UpdateProductionDraftUseCase(
          repository,
          productionRepository,
          getProject
        )
    }
  ],
  exports: [GetProductionUseCase, HeavyOperationSlot, RenderJobStore]
})
export class ProductionsModule {}
