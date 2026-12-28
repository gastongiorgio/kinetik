import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Header,
  HttpCode,
  Inject,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  ServiceUnavailableException
} from '@nestjs/common';
import { generateProductionSchema } from '@kinetik/contracts';
import {
  JobMissing,
  RenderJobs,
  RenderUnavailable
} from '../application/render-jobs.js';
import { RenderReservationError } from '../infrastructure/persistence/render-job.store.js';

const errors = {
  BUSY: 'Ya hay una generación en curso.',
  STALE_REVISION:
    'El borrador cambió. Actualizá la producción antes de generar.',
  INVALID_RESOURCE: 'Revisá los archivos de la composición antes de generar.',
  ARCHIVED: 'El proyecto está archivado.',
  DRAFT_NOT_FOUND: 'No se encontró el borrador.',
  JOB_CONFLICT: 'El trabajo cambió. Consultá su estado.'
};

@Controller()
export class RenderJobsController {
  constructor(@Inject(RenderJobs) private readonly jobs: RenderJobs) {}
  @Post('productions/:id/generate')
  @HttpCode(202)
  generate(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const parsed = generateProductionSchema.safeParse(body);
    if (!parsed.success)
      throw new BadRequestException(
        'Indicá la revisión guardada de la producción.'
      );
    return this.respond(this.jobs.generate(id, parsed.data.expectedRevision));
  }

  @Get('jobs/:id')
  @Header('Cache-Control', 'no-store')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.respond(this.jobs.get(id));
  }

  @Post('jobs/:id/cancel')
  @HttpCode(202)
  cancel(@Param('id', ParseUUIDPipe) id: string) {
    return this.respond(this.jobs.cancel(id));
  }

  private async respond<T>(operation: Promise<T>) {
    try {
      return await operation;
    } catch (error) {
      if (error instanceof JobMissing)
        throw new NotFoundException('No se encontró el trabajo.');
      if (error instanceof RenderUnavailable)
        throw new ServiceUnavailableException({
          statusCode: 503,
          code: 'RENDER_UNAVAILABLE',
          message: 'El motor de renderizado no está disponible.'
        });
      if (error instanceof RenderReservationError) {
        const { code } = error;
        const message = errors[code];
        if (code === 'DRAFT_NOT_FOUND')
          throw new NotFoundException({ statusCode: 404, code, message });
        throw new ConflictException({ statusCode: 409, code, message });
      }
      throw error;
    }
  }
}
