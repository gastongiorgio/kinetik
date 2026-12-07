import type { Repository } from 'typeorm';
import { Project, type ProjectSnapshot } from '../../domain/project.js';
import type { ProjectRepository } from '../../domain/project.repository.js';

export class TypeOrmProjectRepository implements ProjectRepository {
  constructor(private readonly repository: Repository<ProjectSnapshot>) {}

  async insert(project: Project): Promise<void> {
    await this.repository.insert(project.toSnapshot());
  }

  async findById(id: string): Promise<Project | null> {
    const entity = await this.repository.findOneBy({ id });

    return entity ? Project.rehydrate(entity) : null;
  }

  async findAll(): Promise<Project[]> {
    const entities = await this.repository.find({
      order: {
        createdAt: 'DESC',
        id: 'ASC'
      }
    });

    return entities.map((entity) => Project.rehydrate(entity));
  }
}
