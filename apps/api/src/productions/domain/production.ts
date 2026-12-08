import {
  createProductionSchema,
  productionSchema,
  updateProductionSchema,
  type ContentType,
  type CreateProductionInput,
  type UpdateProductionInput
} from '@kinetik/contracts';

export interface ProductionSnapshot {
  id: string;
  projectId: string;
  name: string;
  contentType: ContentType;
  createdAt: Date;
  updatedAt: Date;
}

export class Production {
  private constructor(
    private readonly snapshot: Readonly<ProductionSnapshot>
  ) {}

  static create(
    input: CreateProductionInput,
    id: string,
    now: Date
  ): Production {
    const data = createProductionSchema.parse(input);

    return Production.rehydrate({
      id,
      projectId: data.projectId,
      name: data.name,
      contentType: data.contentType,
      createdAt: now,
      updatedAt: now
    });
  }

  static rehydrate(snapshot: ProductionSnapshot): Production {
    const data = productionSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });

    const createdAt = new Date(data.createdAt);
    const updatedAt = new Date(data.updatedAt);

    if (updatedAt.getTime() < createdAt.getTime()) {
      throw new Error(
        'Production update date cannot precede its creation date'
      );
    }

    return new Production({
      id: data.id,
      projectId: data.projectId,
      name: data.name,
      contentType: data.contentType,
      createdAt,
      updatedAt
    });
  }

  get id(): string {
    return this.snapshot.id;
  }

  rename(input: UpdateProductionInput, now: Date): Production {
    const data = updateProductionSchema.parse(input);

    if (!Number.isFinite(now.getTime())) {
      throw new Error('Production update date must be valid');
    }

    if (now.getTime() < this.snapshot.updatedAt.getTime()) {
      throw new Error(
        'Production update date cannot precede its previous update date'
      );
    }

    if (data.name === this.snapshot.name) {
      return this;
    }

    return Production.rehydrate({
      ...this.snapshot,
      name: data.name,
      updatedAt: now
    });
  }

  toSnapshot(): ProductionSnapshot {
    return {
      ...this.snapshot,
      createdAt: new Date(this.snapshot.createdAt.getTime()),
      updatedAt: new Date(this.snapshot.updatedAt.getTime())
    };
  }
}
