import type { Project } from '../../domain/project.js';
import type { ProjectRepository } from '../../domain/project.repository.js';

export class ListProjectsUseCase {
  constructor(private readonly repository: ProjectRepository) {}

  async execute(): Promise<Project[]> {
    return this.repository.findAll();
  }
}
