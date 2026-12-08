import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query
} from '@nestjs/common';
import {
  createProductionSchema,
  productionQuerySchema,
  productionSchema,
  updateProductionSchema,
  type Production as ProductionResponse
} from '@kinetik/contracts';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../application/errors/production.errors.js';
import { CreateProductionUseCase } from '../application/use-cases/create-production.use-case.js';
import { GetProductionUseCase } from '../application/use-cases/get-production.use-case.js';
import { ListProductionsUseCase } from '../application/use-cases/list-productions.use-case.js';
import { RenameProductionUseCase } from '../application/use-cases/rename-production.use-case.js';
import type { Production } from '../domain/production.js';

@Controller('productions')
export class ProductionsController {
  constructor(
    @Inject(CreateProductionUseCase)
    private readonly createProduction: CreateProductionUseCase,

    @Inject(GetProductionUseCase)
    private readonly getProduction: GetProductionUseCase,

    @Inject(ListProductionsUseCase)
    private readonly listProductions: ListProductionsUseCase,

    @Inject(RenameProductionUseCase)
    private readonly renameProduction: RenameProductionUseCase
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(@Body() body: unknown): Promise<ProductionResponse> {
    const result = createProductionSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos de la producción no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    try {
      const production = await this.createProduction.execute(result.data);

      return this.toResponse(production);
    } catch (error) {
      this.handleApplicationError(error);
    }
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async findAll(@Query() query: unknown): Promise<ProductionResponse[]> {
    const result = productionQuerySchema.safeParse(query);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los filtros de producción no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    const productions = await this.listProductions.execute(result.data);

    return productions.map((production) => this.toResponse(production));
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async findOne(@Param('id') id: string): Promise<ProductionResponse> {
    const validId = this.validateId(id);

    const production = await this.getProduction.execute(validId);

    if (!production) {
      throw new NotFoundException('La producción no existe.');
    }

    return this.toResponse(production);
  }

  @Patch(':id')
  @Header('Cache-Control', 'no-store')
  async rename(
    @Param('id') id: string,
    @Body() body: unknown
  ): Promise<ProductionResponse> {
    const validId = this.validateId(id);

    const result = updateProductionSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos de la producción no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    try {
      const production = await this.renameProduction.execute(
        validId,
        result.data
      );

      return this.toResponse(production);
    } catch (error) {
      this.handleApplicationError(error);
    }
  }

  private validateId(id: string): string {
    const result = productionSchema.shape.id.safeParse(id);

    if (!result.success) {
      throw new BadRequestException(
        'El identificador de la producción no es válido.'
      );
    }

    return result.data;
  }

  private handleApplicationError(error: unknown): never {
    if (error instanceof ProductionProjectNotFoundError) {
      throw new NotFoundException('El proyecto asociado no existe.');
    }

    if (error instanceof ProductionProjectArchivedError) {
      throw new ConflictException('El proyecto asociado está archivado.');
    }

    if (error instanceof ProductionNotFoundError) {
      throw new NotFoundException('La producción no existe.');
    }

    throw error;
  }

  private toResponse(production: Production): ProductionResponse {
    const snapshot = production.toSnapshot();

    return productionSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });
  }
}
