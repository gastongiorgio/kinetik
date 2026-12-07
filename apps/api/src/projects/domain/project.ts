import {
  createProjectSchema,
  projectSchema,
  type CreateProjectInput,
  type ProjectStatus
} from '@kinetik/contracts';

export interface ProjectSnapshot {
  id: string;
  name: string;
  description: string | null;
  niche: string | null;
  status: ProjectStatus;
  createdAt: Date;
  updatedAt: Date;
}

export class Project {
  private constructor(private readonly snapshot: Readonly<ProjectSnapshot>) {}

  static create(input: CreateProjectInput, id: string, now: Date): Project {
    const data = createProjectSchema.parse(input);

    return Project.rehydrate({
      id,
      name: data.name,
      description: data.description ?? null,
      niche: data.niche ?? null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now
    });
  }

  static rehydrate(snapshot: ProjectSnapshot): Project {
    const data = projectSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });

    const createdAt = new Date(data.createdAt);
    const updatedAt = new Date(data.updatedAt);

    if (updatedAt.getTime() < createdAt.getTime()) {
      throw new Error('Project update date cannot precede its creation date');
    }

    return new Project({
      id: data.id,
      name: data.name,
      description: data.description,
      niche: data.niche,
      status: data.status,
      createdAt,
      updatedAt
    });
  }

  get id(): string {
    return this.snapshot.id;
  }

  toSnapshot(): ProjectSnapshot {
    return {
      ...this.snapshot,
      createdAt: new Date(this.snapshot.createdAt.getTime()),
      updatedAt: new Date(this.snapshot.updatedAt.getTime())
    };
  }
}
