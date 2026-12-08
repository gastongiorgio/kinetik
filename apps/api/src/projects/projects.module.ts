import { Module } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { CreateProjectUseCase } from './application/use-cases/create-project.use-case.js';
import { GetProjectUseCase } from './application/use-cases/get-project.use-case.js';
import { ListProjectsUseCase } from './application/use-cases/list-projects.use-case.js';
import { ProjectEntity } from './infrastructure/persistence/project.entity.js';
import { TypeOrmProjectRepository } from './infrastructure/persistence/typeorm-project.repository.js';
import { ProjectsController } from './presentation/projects.controller.js';

@Module({
  controllers: [ProjectsController],
  providers: [
    {
      provide: TypeOrmProjectRepository,
      inject: [DataSource],
      useFactory: (dataSource: DataSource) =>
        new TypeOrmProjectRepository(dataSource.getRepository(ProjectEntity))
    },
    {
      provide: CreateProjectUseCase,
      inject: [TypeOrmProjectRepository],
      useFactory: (repository: TypeOrmProjectRepository) =>
        new CreateProjectUseCase(repository)
    },
    {
      provide: GetProjectUseCase,
      inject: [TypeOrmProjectRepository],
      useFactory: (repository: TypeOrmProjectRepository) =>
        new GetProjectUseCase(repository)
    },
    {
      provide: ListProjectsUseCase,
      inject: [TypeOrmProjectRepository],
      useFactory: (repository: TypeOrmProjectRepository) =>
        new ListProjectsUseCase(repository)
    }
  ],
  exports: [GetProjectUseCase]
})
export class ProjectsModule {}
