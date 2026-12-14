import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpException,
  Inject,
  Param,
  Post
} from '@nestjs/common';

import {
  addProductionResourcesSchema,
  mediaAssetSchema,
  productionSchema,
  type ProductionResourceSelection
} from '@kinetik/contracts';

import { z } from 'zod';

import { ProductionResourcesService } from '../application/production-resources.service.js';

import { MediaAssetApplicationError } from '../application/errors/media-asset.errors.js';

@Controller('productions/:id/resources')
export class ProductionResourcesController {
  constructor(
    @Inject(ProductionResourcesService)
    private readonly service: ProductionResourcesService
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Param('id') id: string): Promise<ProductionResourceSelection> {
    const productionId = this.parseInput(productionSchema.shape.id, id);

    try {
      return await this.service.list(productionId);
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Post()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async add(
    @Param('id') id: string,
    @Body() body: unknown
  ): Promise<ProductionResourceSelection> {
    const productionId = this.parseInput(productionSchema.shape.id, id);

    const input = this.parseInput(addProductionResourcesSchema, body);

    try {
      return await this.service.add(productionId, input);
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Delete(':assetId')
  @Header('Cache-Control', 'no-store')
  async remove(
    @Param('id') id: string,
    @Param('assetId') assetId: string
  ): Promise<ProductionResourceSelection> {
    const productionId = this.parseInput(productionSchema.shape.id, id);

    const validAssetId = this.parseInput(mediaAssetSchema.shape.id, assetId);

    try {
      return await this.service.remove(productionId, validAssetId);
    } catch (error) {
      return this.handleError(error);
    }
  }

  private parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
    const result = schema.safeParse(input);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos de la selección no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    return result.data;
  }

  private handleError(error: unknown): never {
    if (error instanceof MediaAssetApplicationError) {
      switch (error.code) {
        case 'PRODUCTION_NOT_FOUND':
          throw new HttpException(
            {
              statusCode: 404,
              code: error.code,
              message: 'El contenido no existe.'
            },
            404
          );

        case 'PROJECT_NOT_FOUND':
          throw new HttpException(
            {
              statusCode: 404,
              code: error.code,
              message: 'El proyecto asociado no existe.'
            },
            404
          );

        case 'PROJECT_ARCHIVED':
          throw new HttpException(
            {
              statusCode: 409,
              code: error.code,
              message: 'El proyecto asociado está archivado.'
            },
            409
          );

        case 'ASSET_NOT_FOUND':
          throw new HttpException(
            {
              statusCode: 404,
              code: error.code,
              message:
                'Uno o más recursos no están disponibles para este contenido.'
            },
            404
          );
      }
    }

    throw error;
  }
}
