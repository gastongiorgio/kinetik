import {
  createProductionDraftSchema,
  productionDraftRevisionSchema,
  productionDraftSchema,
  updateProductionDraftSchema,
  type CompositionDocument,
  type CreateProductionDraftInput,
  type UpdateProductionDraftInput
} from '@kinetik/contracts';

import {
  ProductionDraftContentTypeMismatchError,
  ProductionDraftRevisionConflictError,
  ProductionDraftRevisionExhaustedError
} from './production-draft.errors.js';

export interface ProductionDraftSnapshot {
  productionId: string;
  composition: CompositionDocument;
  revision: number;
  createdAt: Date;
  updatedAt: Date;
}

export class ProductionDraft {
  private constructor(
    private readonly snapshot: Readonly<ProductionDraftSnapshot>
  ) {}

  static create(
    input: CreateProductionDraftInput,
    productionId: string,
    now: Date
  ): ProductionDraft {
    const data = createProductionDraftSchema.parse(input);

    return ProductionDraft.rehydrate({
      productionId,
      composition: data.composition,
      revision: 1,
      createdAt: now,
      updatedAt: now
    });
  }

  static rehydrate(snapshot: ProductionDraftSnapshot): ProductionDraft {
    const data = productionDraftSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });

    const createdAt = new Date(data.createdAt);
    const updatedAt = new Date(data.updatedAt);

    if (updatedAt.getTime() < createdAt.getTime()) {
      throw new Error(
        'Production draft update date cannot precede its creation date'
      );
    }

    return new ProductionDraft({
      productionId: data.productionId,
      composition: structuredClone(data.composition),
      revision: data.revision,
      createdAt,
      updatedAt
    });
  }

  get productionId(): string {
    return this.snapshot.productionId;
  }

  get revision(): number {
    return this.snapshot.revision;
  }

  update(input: UpdateProductionDraftInput, now: Date): ProductionDraft {
    const data = updateProductionDraftSchema.parse(input);

    if (data.expectedRevision !== this.snapshot.revision) {
      throw new ProductionDraftRevisionConflictError(
        this.productionId,
        data.expectedRevision
      );
    }

    if (
      data.composition.contentType !== this.snapshot.composition.contentType
    ) {
      throw new ProductionDraftContentTypeMismatchError(this.productionId);
    }

    if (!Number.isFinite(now.getTime())) {
      throw new Error('Production draft update date must be valid');
    }

    if (now.getTime() < this.snapshot.updatedAt.getTime()) {
      throw new Error(
        'Production draft update date cannot precede its previous update date'
      );
    }

    const nextRevision = this.snapshot.revision + 1;

    if (!productionDraftRevisionSchema.safeParse(nextRevision).success) {
      throw new ProductionDraftRevisionExhaustedError(this.productionId);
    }

    return ProductionDraft.rehydrate({
      ...this.snapshot,
      composition: data.composition,
      revision: nextRevision,
      updatedAt: now
    });
  }

  toSnapshot(): ProductionDraftSnapshot {
    return {
      ...this.snapshot,
      composition: structuredClone(this.snapshot.composition),
      createdAt: new Date(this.snapshot.createdAt.getTime()),
      updatedAt: new Date(this.snapshot.updatedAt.getTime())
    };
  }
}
