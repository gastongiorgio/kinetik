import type { Project } from './project.js';

export interface ProjectRepository {
  insert(project: Project): Promise<void>;

  findById(id: string): Promise<Project | null>;

  findAll(): Promise<Project[]>;
}
