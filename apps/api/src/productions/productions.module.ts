import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { GetProjectUseCase } from '../projects/application/use-cases/get-project.use-case.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { CreateProductionUseCase } from './application/use-cases/create-production.use-case.js';
import { GetProductionUseCase } from './application/use-cases/get-production.use-case.js';
import { ListProductionsUseCase } from './application/use-cases/list-productions.use-case.js';
import { RenameProductionUseCase } from './application/use-cases/rename-production.use-case.js';
import { ProductionEntity } from './infrastructure/persistence/production.entity.js';
import { TypeOrmProductionRepository } from './infrastructure/persistence/typeorm-production.repository.js';
import { ProductionsController } from './presentation/productions.controller.js';

@Module({
  imports: [ProjectsModule],
  controllers: [ProductionsController],
  providers: [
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
    }
  ]
})
export class ProductionsModule {}
