import { randomUUID } from 'node:crypto';
import type { CreateProjectInput } from '@kinetik/contracts';
import { Project } from '../../domain/project.js';
import type { ProjectRepository } from '../../domain/project.repository.js';

export class CreateProjectUseCase {
  constructor(
    private readonly repository: ProjectRepository,
    private readonly generateId: () => string = randomUUID,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async execute(input: CreateProjectInput): Promise<Project> {
    const project = Project.create(input, this.generateId(), this.clock());

    await this.repository.insert(project);

    return project;
  }
}
