import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Header,
  HttpException,
  Inject,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  Res,
  StreamableFile
} from '@nestjs/common';
import { renderReviewInputSchema } from '@kinetik/contracts';
import type { Request, Response } from 'express';
import { parseMediaContentRange } from '../../resources/presentation/media-content-range.js';
import {
  RenderResults,
  RenderResultError
} from '../application/render-results.js';

const errors = {
  NOT_FOUND: [404, 'No se encontró la producción o trabajo.'],
  NOT_COMPLETED: [409, 'El trabajo todavía no tiene un resultado válido.'],
  UNAVAILABLE: [
    410,
    'El archivo no está disponible o no coincide con su resultado verificado.'
  ],
  NOT_APPROVED: [409, 'Confirmá el resultado antes de descargarlo.'],
  NOT_REJECTED: [409, 'Solo se pueden eliminar videos rechazados.'],
  DELETION_PENDING: [409, 'El video está pendiente de eliminación.'],
  DELETE_FAILED: [
    500,
    'No se pudo completar la eliminación. Volvé a intentarlo.'
  ]
} as const;

@Controller()
export class RenderResultsController {
  constructor(@Inject(RenderResults) private readonly results: RenderResults) {}

  @Get('productions/:id/render-jobs')
  @Header('Cache-Control', 'no-store')
  list(@Param('id', ParseUUIDPipe) id: string) {
    return this.respond(this.results.list(id));
  }

  @Put('jobs/:id/review')
  review(@Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    const parsed = renderReviewInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Revisión inválida.');
    return this.respond(this.results.review(id, parsed.data));
  }

  @Delete('jobs/:id/result')
  @HttpCode(204)
  deleteRejected(@Param('id', ParseUUIDPipe) id: string) {
    return this.respond(this.results.deleteRejected(id));
  }

  @Get('jobs/:id/result')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  preview(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    return this.stream(id, false, request, response);
  }

  @Get('jobs/:id/export')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  download(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response
  ) {
    return this.stream(id, true, request, response);
  }

  private async stream(
    id: string,
    download: boolean,
    request: Request,
    response: Response
  ) {
    const { manifest, handle } = await this.respond(
      this.results.content(id, download)
    );
    let transferred = false;
    try {
      const size = manifest.sizeBytes;
      const rangeHeader =
        request.headers['if-range'] === undefined
          ? request.headers.range
          : undefined;
      const range = rangeHeader
        ? parseMediaContentRange(rangeHeader, size)
        : null;
      if (rangeHeader && !range) {
        response.setHeader('Content-Range', `bytes */${size}`);
        throw new HttpException('Rango inválido.', 416);
      }
      const start = range?.start ?? 0;
      const end = range?.end ?? size - 1;
      response.setHeader('Accept-Ranges', 'bytes');
      if (range) {
        response.status(206);
        response.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
      }
      const options = {
        type: 'video/mp4',
        disposition: download
          ? `attachment; filename="kinetik-${manifest.jobId}.mp4"`
          : 'inline',
        length: end - start + 1
      };
      if (request.method === 'HEAD')
        return new StreamableFile(Buffer.alloc(0), options);
      const stream = handle.createReadStream({ start, end, autoClose: true });
      response.once('close', () => stream.destroy());
      if (response.destroyed) stream.destroy();
      const output = new StreamableFile(stream, options);
      transferred = true;
      return output;
    } finally {
      if (!transferred) await handle.close();
    }
  }

  private async respond<T>(promise: Promise<T>) {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof RenderResultError) {
        const [statusCode, message] = errors[error.code];
        throw new HttpException(
          { statusCode, code: 'RENDER_RESULT_' + error.code, message },
          statusCode
        );
      }
      throw error;
    }
  }
}
