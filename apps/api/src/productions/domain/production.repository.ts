import type { Production } from './production.js';

export interface ProductionRepository {
  insert(production: Production): Promise<void>;

  update(production: Production): Promise<void>;

  findById(id: string): Promise<Production | null>;

  findAll(): Promise<Production[]>;

  findByProjectId(projectId: string): Promise<Production[]>;
}
