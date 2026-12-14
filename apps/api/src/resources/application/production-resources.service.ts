import {
  addProductionResourcesSchema,
  mediaAssetSchema,
  productionSchema,
  productionResourceSelectionSchema,
  type AddProductionResourcesInput,
  type ProductionResourceSelection
} from '@kinetik/contracts';

import type { GetProjectUseCase } from '../../projects/application/use-cases/get-project.use-case.js';

import type { GetProductionUseCase } from '../../productions/application/use-cases/get-production.use-case.js';

import type { MediaAssetRepository } from '../domain/media-asset.repository.js';

import type { ProductionResourceRepository } from '../domain/production-resource.repository.js';

import { MediaAssetApplicationError } from './errors/media-asset.errors.js';

export interface ProductionResourcesDependencies {
  selection: ProductionResourceRepository;
  assets: Pick<MediaAssetRepository, 'findAvailable'>;
  getProject: Pick<GetProjectUseCase, 'execute'>;
  getProduction: Pick<GetProductionUseCase, 'execute'>;
}

interface ProductionResourceContext {
  productionId: string;
  projectId: string;
}

export class ProductionResourcesService {
  constructor(
    private readonly dependencies: ProductionResourcesDependencies,
    private readonly clock: () => Date = () => new Date()
  ) {}

  async list(productionId: string): Promise<ProductionResourceSelection> {
    const context = await this.requireContext(productionId, false);

    return this.readSelection(context);
  }

  async add(
    productionId: string,
    input: AddProductionResourcesInput
  ): Promise<ProductionResourceSelection> {
    const data = addProductionResourcesSchema.parse(input);

    const context = await this.requireContext(productionId, true);

    const requestedIds = [
      ...new Set(data.assetIds.map((id) => id.toLowerCase()))
    ];

    const availableIds = await this.findAvailableIds(context);

    if (requestedIds.some((assetId) => !availableIds.has(assetId))) {
      throw new MediaAssetApplicationError(
        'ASSET_NOT_FOUND',
        'One or more resources are unavailable in this production'
      );
    }

    await this.dependencies.selection.addMany(
      context.productionId,
      requestedIds,
      this.clock()
    );

    return this.readSelection(context);
  }

  async remove(
    productionId: string,
    assetId: string
  ): Promise<ProductionResourceSelection> {
    const validAssetId = mediaAssetSchema.shape.id.parse(assetId).toLowerCase();

    const context = await this.requireContext(productionId, true);

    await this.dependencies.selection.remove(
      context.productionId,
      validAssetId
    );

    return this.readSelection(context);
  }

  private async requireContext(
    productionId: string,
    writable: boolean
  ): Promise<ProductionResourceContext> {
    const validId = productionSchema.shape.id.parse(productionId).toLowerCase();

    const production = await this.dependencies.getProduction.execute(validId);

    if (!production) {
      throw new MediaAssetApplicationError(
        'PRODUCTION_NOT_FOUND',
        'The production does not exist'
      );
    }

    const snapshot = production.toSnapshot();

    const project = await this.dependencies.getProject.execute(
      snapshot.projectId
    );

    if (!project) {
      throw new MediaAssetApplicationError(
        'PROJECT_NOT_FOUND',
        'The associated project does not exist'
      );
    }

    if (writable && project.toSnapshot().status === 'ARCHIVED') {
      throw new MediaAssetApplicationError(
        'PROJECT_ARCHIVED',
        'The associated project is archived'
      );
    }

    return {
      productionId: snapshot.id,
      projectId: snapshot.projectId
    };
  }

  private async findAvailableIds(
    context: ProductionResourceContext
  ): Promise<Set<string>> {
    const assets = await this.dependencies.assets.findAvailable({
      projectId: context.projectId,
      productionId: context.productionId
    });

    return new Set(assets.map((asset) => asset.id.toLowerCase()));
  }

  private async readSelection(
    context: ProductionResourceContext
  ): Promise<ProductionResourceSelection> {
    const [selectedIds, availableIds] = await Promise.all([
      this.dependencies.selection.findAssetIds(context.productionId),
      this.findAvailableIds(context)
    ]);

    return productionResourceSelectionSchema.parse({
      assetIds: selectedIds.filter((id) => availableIds.has(id.toLowerCase()))
    });
  }
}
