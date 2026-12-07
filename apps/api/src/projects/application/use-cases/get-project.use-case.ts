import { projectSchema } from '@kinetik/contracts';
import type { Project } from '../../domain/project.js';
import type { ProjectRepository } from '../../domain/project.repository.js';

export class GetProjectUseCase {
  constructor(private readonly repository: ProjectRepository) {}

  async execute(id: string): Promise<Project | null> {
    const validId = projectSchema.shape.id.parse(id);

    return this.repository.findById(validId);
  }
}
