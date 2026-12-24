import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post
} from '@nestjs/common';
import {
  narrationOperationRequestSchema,
  narrationOperationSchema,
  type NarrationOperation
} from '@kinetik/contracts';
import { z } from 'zod';
import {
  ProductionNotFoundError,
  ProductionProjectArchivedError,
  ProductionProjectNotFoundError
} from '../../productions/application/errors/production.errors.js';
import {
  NarrationBusyError,
  NarrationOperations
} from '../application/narration-operations.js';
import { RegisterNarrationResultUseCase } from '../application/use-cases/register-narration-result.use-case.js';

const operationParams = z.object({
  productionId: z.uuid(),
  operationId: z.uuid()
});

@Controller('productions/:productionId/narration/operations')
export class NarrationOperationsController {
  constructor(
    @Inject(NarrationOperations)
    private readonly operations: NarrationOperations,
    @Inject(RegisterNarrationResultUseCase)
    private readonly registration: RegisterNarrationResultUseCase
  ) {}

  @Post()
  @HttpCode(HttpStatus.ACCEPTED)
  @Header('Cache-Control', 'no-store')
  async start(
    @Param('productionId') productionId: string,
    @Body() body: unknown
  ): Promise<NarrationOperation> {
    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body) ||
      'productionId' in body
    ) {
      throw new BadRequestException(
        'Enviá la producción solo en la ruta y los datos de generación en el cuerpo.'
      );
    }
    const parsed = narrationOperationRequestSchema.safeParse({
      ...body,
      productionId
    });
    if (!parsed.success)
      throw new BadRequestException('Los datos de generación no son válidos.');
    if (parsed.data.reuseResultId !== undefined)
      throw new BadRequestException(
        'La reutilización de resultados todavía no está disponible.'
      );
    try {
      await this.registration.requireActiveProduction(productionId);
      return narrationOperationSchema.parse(this.operations.start(parsed.data));
    } catch (error) {
      if (
        error instanceof ProductionNotFoundError ||
        error instanceof ProductionProjectNotFoundError
      )
        throw new NotFoundException(
          'La producción o el proyecto asociado no existe.'
        );
      if (error instanceof ProductionProjectArchivedError)
        throw new ConflictException({
          statusCode: 409,
          code: 'PROJECT_ARCHIVED',
          message: 'El proyecto asociado está archivado.'
        });
      if (error instanceof NarrationBusyError)
        throw new ConflictException({
          statusCode: 409,
          code: 'NARRATION_BUSY',
          message: 'Ya hay una generación en curso.'
        });
      throw error;
    }
  }

  @Get(':operationId')
  @Header('Cache-Control', 'no-store')
  get(@Param() params: unknown): NarrationOperation {
    return this.resolve(params, 'get');
  }

  @Post(':operationId/cancel')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  cancel(@Param() params: unknown): NarrationOperation {
    return this.resolve(params, 'cancel');
  }

  private resolve(
    params: unknown,
    action: 'get' | 'cancel'
  ): NarrationOperation {
    const parsed = operationParams.safeParse(params);
    if (!parsed.success)
      throw new BadRequestException(
        'El identificador de producción u operación no es válido.'
      );
    const { productionId, operationId } = parsed.data;
    const state = this.operations[action](productionId, operationId);
    if (!state)
      throw new NotFoundException('La operación no existe en esta producción.');
    return narrationOperationSchema.parse(state);
  }
}
