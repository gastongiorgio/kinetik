import { Module } from '@nestjs/common';

import { MulterModule } from '@nestjs/platform-express';

import { DataSource } from 'typeorm';

import { ProjectsModule } from '../projects/projects.module.js';

import { GetProjectUseCase } from '../projects/application/use-cases/get-project.use-case.js';

import { ProductionsModule } from '../productions/productions.module.js';

import { GetProductionUseCase } from '../productions/application/use-cases/get-production.use-case.js';

import { MediaAssetsService } from './application/media-assets.service.js';

import { MediaAssetsController } from './presentation/media-assets.controller.js';

import { ProductionResourcesController } from './presentation/production-resources.controller.js';

import { ProductionResourcesService } from './application/production-resources.service.js';

import { TypeOrmProductionResourceRepository } from './infrastructure/persistence/typeorm-production-resource.repository.js';

import { TypeOrmMediaAssetRepository } from './infrastructure/persistence/typeorm-media-asset.repository.js';

import { TypeOrmMediaDraftReferences } from './infrastructure/persistence/typeorm-media-draft-references.js';

import { LocalMediaFileStorage } from './infrastructure/storage/local-media-file-storage.js';

import { LocalMediaFileInspector } from './infrastructure/inspection/local-media-file-inspector.js';

import {
  MediaRuntime,
  MediaRuntimeModule
} from './infrastructure/storage/media-runtime.module.js';

@Module({
  imports: [
    ProjectsModule,
    ProductionsModule,
    MediaRuntimeModule,
    MulterModule.registerAsync({
      imports: [MediaRuntimeModule],
      inject: [MediaRuntime],
      useFactory: (runtime: MediaRuntime) => ({
        dest: runtime.uploadDirectory,
        limits: {
          files: 1,
          fields: 1,
          parts: 3,
          fieldSize: 32_768,
          fileSize: runtime.maxImportBytes + 1
        }
      })
    })
  ],
  controllers: [MediaAssetsController, ProductionResourcesController],
  providers: [
    {
      provide: TypeOrmProductionResourceRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmProductionResourceRepository(dataSource)
    },
    {
      provide: ProductionResourcesService,
      inject: [
        TypeOrmProductionResourceRepository,
        TypeOrmMediaAssetRepository,
        GetProjectUseCase,
        GetProductionUseCase
      ],
      useFactory: (
        selection: TypeOrmProductionResourceRepository,
        assets: TypeOrmMediaAssetRepository,
        getProject: GetProjectUseCase,
        getProduction: GetProductionUseCase
      ) =>
        new ProductionResourcesService({
          selection,
          assets,
          getProject,
          getProduction
        })
    },
    {
      provide: TypeOrmMediaAssetRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmMediaAssetRepository(dataSource)
    },
    {
      provide: TypeOrmMediaDraftReferences,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmMediaDraftReferences(dataSource)
    },
    {
      provide: LocalMediaFileInspector,
      inject: [LocalMediaFileStorage],
      useFactory: (storage: LocalMediaFileStorage) =>
        new LocalMediaFileInspector(storage)
    },
    {
      provide: MediaAssetsService,
      inject: [
        TypeOrmMediaAssetRepository,
        LocalMediaFileStorage,
        LocalMediaFileInspector,
        TypeOrmMediaDraftReferences,
        GetProjectUseCase,
        GetProductionUseCase,
        MediaRuntime
      ],
      useFactory: (
        repository: TypeOrmMediaAssetRepository,
        storage: LocalMediaFileStorage,
        inspector: LocalMediaFileInspector,
        draftReferences: TypeOrmMediaDraftReferences,
        getProject: GetProjectUseCase,
        getProduction: GetProductionUseCase,
        runtime: MediaRuntime
      ) =>
        new MediaAssetsService(
          {
            repository,
            storage,
            inspector,
            draftReferences,
            getProject,
            getProduction
          },
          runtime.maxImportBytes
        )
    }
  ],
  exports: [MediaAssetsService]
})
export class ResourcesModule {}
