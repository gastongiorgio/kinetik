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
  Post,
  Put
} from '@nestjs/common';

import {
  createProductionDraftSchema,
  productionDraftSchema,
  updateProductionDraftSchema,
  type ProductionDraft as ProductionDraftResponse
} from '@kinetik/contracts';

import {
  ProductionDraftAlreadyExistsError,
  ProductionDraftNotFoundError
} from '../application/errors/production-draft.errors.js';

import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../application/errors/production.errors.js';

import { CreateProductionDraftUseCase } from '../application/use-cases/create-production-draft.use-case.js';
import { GetProductionDraftUseCase } from '../application/use-cases/get-production-draft.use-case.js';
import { UpdateProductionDraftUseCase } from '../application/use-cases/update-production-draft.use-case.js';

import {
  ProductionDraftContentTypeMismatchError,
  ProductionDraftRevisionConflictError,
  ProductionDraftRevisionExhaustedError
} from '../domain/production-draft.errors.js';

import type { ProductionDraft } from '../domain/production-draft.js';

@Controller('productions/:id/draft')
export class ProductionDraftsController {
  constructor(
    @Inject(CreateProductionDraftUseCase)
    private readonly createDraft: CreateProductionDraftUseCase,

    @Inject(GetProductionDraftUseCase)
    private readonly getDraft: GetProductionDraftUseCase,

    @Inject(UpdateProductionDraftUseCase)
    private readonly updateDraft: UpdateProductionDraftUseCase
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  async create(
    @Param('id') id: string,
    @Body() body: unknown
  ): Promise<ProductionDraftResponse> {
    const validId = this.validateId(id);

    const result = createProductionDraftSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos del borrador no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    try {
      const draft = await this.createDraft.execute(validId, result.data);

      return this.toResponse(draft);
    } catch (error) {
      this.handleApplicationError(error);
    }
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async findOne(@Param('id') id: string): Promise<ProductionDraftResponse> {
    const validId = this.validateId(id);

    const draft = await this.getDraft.execute(validId);

    if (!draft) {
      throw new NotFoundException('El borrador de la producción no existe.');
    }

    return this.toResponse(draft);
  }

  @Put()
  @Header('Cache-Control', 'no-store')
  async update(
    @Param('id') id: string,
    @Body() body: unknown
  ): Promise<ProductionDraftResponse> {
    const validId = this.validateId(id);

    const result = updateProductionDraftSchema.safeParse(body);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos del borrador no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    try {
      const draft = await this.updateDraft.execute(validId, result.data);

      return this.toResponse(draft);
    } catch (error) {
      this.handleApplicationError(error);
    }
  }

  private validateId(id: string): string {
    const result = productionDraftSchema.shape.productionId.safeParse(id);

    if (!result.success) {
      throw new BadRequestException(
        'El identificador de la producción no es válido.'
      );
    }

    return result.data;
  }

  private handleApplicationError(error: unknown): never {
    if (error instanceof ProductionNotFoundError) {
      throw new NotFoundException('La producción no existe.');
    }

    if (error instanceof ProductionProjectNotFoundError) {
      throw new NotFoundException('El proyecto asociado no existe.');
    }

    if (error instanceof ProductionProjectArchivedError) {
      throw new ConflictException({
        statusCode: 409,
        code: 'PROJECT_ARCHIVED',
        message: 'El proyecto asociado está archivado.'
      });
    }

    if (error instanceof ProductionDraftNotFoundError) {
      throw new NotFoundException('El borrador de la producción no existe.');
    }

    if (error instanceof ProductionDraftAlreadyExistsError) {
      throw new ConflictException({
        statusCode: 409,
        code: 'DRAFT_ALREADY_EXISTS',
        message: 'La producción ya tiene un borrador.'
      });
    }

    if (error instanceof ProductionDraftContentTypeMismatchError) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'DRAFT_CONTENT_TYPE_MISMATCH',
        message:
          'El tipo de contenido de la composición no coincide con el de la producción.'
      });
    }

    if (error instanceof ProductionDraftRevisionConflictError) {
      throw new ConflictException({
        statusCode: 409,
        code: 'DRAFT_REVISION_CONFLICT',
        message:
          'El borrador fue modificado. Recuperá la revisión actual antes de guardar nuevamente.'
      });
    }

    if (error instanceof ProductionDraftRevisionExhaustedError) {
      throw new ConflictException({
        statusCode: 409,
        code: 'DRAFT_REVISION_EXHAUSTED',
        message: 'El borrador alcanzó el límite de revisiones permitido.'
      });
    }

    throw error;
  }

  private toResponse(draft: ProductionDraft): ProductionDraftResponse {
    const snapshot = draft.toSnapshot();

    return productionDraftSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString()
    });
  }
}
