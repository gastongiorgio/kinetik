export class ProductionProjectNotFoundError extends Error {
  constructor(public readonly projectId: string) {
    super('The associated project does not exist');

    this.name = 'ProductionProjectNotFoundError';
  }
}

export class ProductionProjectArchivedError extends Error {
  constructor(public readonly projectId: string) {
    super('The associated project is archived');

    this.name = 'ProductionProjectArchivedError';
  }
}

export class ProductionNotFoundError extends Error {
  constructor(public readonly productionId: string) {
    super('The production does not exist');

    this.name = 'ProductionNotFoundError';
  }
}
