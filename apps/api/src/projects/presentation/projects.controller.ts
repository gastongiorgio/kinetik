import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  Post
} from '@nestjs/common';
import {
  createProjectSchema,
  projectSchema,
  type Project as ProjectResponse
} from '@kinetik/contracts';

import { CreateProjectUseCase } from '../application/use-cases/create-project.use-case.js';
import { GetProjectUseCase } from '../application/use-cases/get-project.use-case.js';
import { ListProjectsUseCase } from '../application/use-cases/list-projects.use-case.js';
import type { Project } from '../domain/project.js';

@Controller('projects')
export class ProjectsController {
  constructor(
    @Inject(CreateProjectUseCase)
    private readonly createProject: CreateProjectUseCase,

    @Inject(GetProjectUseCase)
    private readonly getProject: GetProjectUseCase,

    @Inject(ListProjectsUseCase)
    private readonly listProjects: ListProjectsUseCase
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown): Promise<ProjectResponse> {
    const result = createProjectSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos del proyecto no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    const project = await this.createProject.execute(result.data);

    return this.toResponse(project);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async findAll(): Promise<ProjectResponse[]> {
    const projects = await this.listProjects.execute();

    return projects.map((project) => this.toResponse(project));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async findOne(@Param('id') id: string): Promise<ProjectResponse> {
    const result = projectSchema.shape.id.safeParse(id);

    if (!result.success) {
      throw new BadRequestException(
        'El identificador del proyecto no es válido.'
      );
    }

    const project = await this.getProject.execute(result.data);

    if (!project) {
      throw new NotFoundException('El proyecto no existe.');
    }

    return this.toResponse(project);
  }

  private toResponse(project: Project): ProjectResponse {
    const snapshot = project.toSnapshot();

    return projectSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });
  }
}
