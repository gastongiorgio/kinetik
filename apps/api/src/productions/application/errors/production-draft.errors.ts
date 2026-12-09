export class ProductionDraftAlreadyExistsError extends Error {
  constructor(public readonly productionId: string) {
    super('The production already has a draft');

    this.name = 'ProductionDraftAlreadyExistsError';
  }
}

export class ProductionDraftNotFoundError extends Error {
  constructor(public readonly productionId: string) {
    super('The production draft does not exist');

    this.name = 'ProductionDraftNotFoundError';
  }
}
