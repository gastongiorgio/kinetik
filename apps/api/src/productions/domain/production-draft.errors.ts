export class ProductionDraftRevisionConflictError extends Error {
  constructor(
    public readonly productionId: string,
    public readonly expectedRevision: number
  ) {
    super('The production draft revision has changed');

    this.name = 'ProductionDraftRevisionConflictError';
  }
}

export class ProductionDraftRevisionExhaustedError extends Error {
  constructor(public readonly productionId: string) {
    super('The production draft revision limit has been reached');

    this.name = 'ProductionDraftRevisionExhaustedError';
  }
}

export class ProductionDraftContentTypeMismatchError extends Error {
  constructor(public readonly productionId: string) {
    super('The composition content type does not match the production');

    this.name = 'ProductionDraftContentTypeMismatchError';
  }
}
