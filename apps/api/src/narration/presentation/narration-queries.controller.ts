import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Inject,
  NotFoundException,
  Param,
  Query
} from '@nestjs/common';
import {
  narrationOperationKindSchema,
  narrationResultSchema,
  voiceUsePurposeSchema,
  voiceProfileSchema
} from '@kinetik/contracts';
import { z } from 'zod';
import { QueryNarrationResultsUseCase } from '../application/use-cases/query-narration-results.use-case.js';
import { VoiceCatalog } from '../domain/voice-catalog.js';

const voiceQuery = z.strictObject({ purpose: voiceUsePurposeSchema });
const voiceList = voiceProfileSchema
  .pick({ id: true, version: true, name: true, gender: true, locale: true })
  .array();
const resultQuery = z.strictObject({
  kind: narrationOperationKindSchema.optional()
});
const resultParams = z.object({ productionId: z.uuid(), resultId: z.uuid() });

@Controller()
export class NarrationQueriesController {
  constructor(
    @Inject(VoiceCatalog) private readonly catalog: VoiceCatalog,
    @Inject(QueryNarrationResultsUseCase)
    private readonly results: QueryNarrationResultsUseCase
  ) {}

  @Get('narration/voices')
  @Header('Cache-Control', 'no-store')
  voices(@Query() query: unknown) {
    const parsed = voiceQuery.safeParse(query);
    if (!parsed.success)
      throw new BadRequestException(
        'Indicá una finalidad de uso válida para consultar las voces.'
      );
    return voiceList.parse(this.catalog.list(parsed.data.purpose));
  }

  @Get('productions/:productionId/narration/results')
  @Header('Cache-Control', 'no-store')
  async list(
    @Param('productionId') productionId: string,
    @Query() query: unknown
  ) {
    const parsed = resultQuery.safeParse(query);
    if (!z.uuid().safeParse(productionId).success || !parsed.success)
      throw new BadRequestException(
        'La producción o el tipo de resultado no es válido.'
      );
    const rows = await this.results.list(productionId, parsed.data.kind);
    if (!rows) throw new NotFoundException('La producción no existe.');
    return rows;
  }

  @Get('productions/:productionId/narration/results/:resultId')
  @Header('Cache-Control', 'no-store')
  async find(@Param() params: unknown) {
    const parsed = resultParams.safeParse(params);
    if (!parsed.success)
      throw new BadRequestException(
        'El identificador de producción o resultado no es válido.'
      );
    const result = await this.results.find(
      parsed.data.productionId,
      parsed.data.resultId
    );
    if (!result)
      throw new NotFoundException('El resultado no existe en esta producción.');
    return narrationResultSchema.parse(result);
  }
}
