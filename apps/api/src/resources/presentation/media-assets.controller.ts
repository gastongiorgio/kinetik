import { createReadStream } from 'node:fs';
import { open, rm } from 'node:fs/promises';
import { Readable } from 'node:stream';

import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpException,
  Inject,
  Logger,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseInterceptors
} from '@nestjs/common';

import { FileInterceptor } from '@nestjs/platform-express';

import type { Request, Response } from 'express';

import {
  mediaImportCapabilitiesSchema,
  type MediaImportCapabilities,
  mediaAssetSchema,
  mediaAssetListSchema,
  mediaAssetQuerySchema,
  mediaAssetUploadMetadataSchema,
  mediaAssetDeletionConfirmationSchema,
  mediaAssetDeletionImpactSchema,
  type MediaAsset as MediaAssetContract,
  type MediaFileMetadata
} from '@kinetik/contracts';

import { z } from 'zod';

import type { MediaAsset } from '../domain/media-asset.js';

import { MediaAssetsService } from '../application/media-assets.service.js';

import { MediaAssetApplicationError } from '../application/errors/media-asset.errors.js';

import { MediaInspectionError } from '../application/ports/media-file-inspector.js';

import { MediaStorageError } from '../application/ports/media-file-storage.js';

import { LocalMediaFileStorage } from '../infrastructure/storage/local-media-file-storage.js';

import { MediaRuntime } from '../infrastructure/storage/media-runtime.module.js';

import { parseMediaContentRange } from './media-content-range.js';

interface UploadedMediaFile {
  path: string;
  size: number;
}

const uploadBodySchema = z.strictObject({
  metadata: z.string().min(1)
});

const mediaMimeTypes: Record<MediaFileMetadata['format'], string> = {
  PNG: 'image/png',
  JPEG: 'image/jpeg',
  WEBP: 'image/webp',
  MP4: 'video/mp4',
  MP3: 'audio/mpeg',
  WAV: 'audio/wav',
  M4A: 'audio/mp4'
};

@Controller('assets')
export class MediaAssetsController {
  private readonly logger = new Logger(MediaAssetsController.name);

  constructor(
    @Inject(MediaAssetsService)
    private readonly service: MediaAssetsService,

    @Inject(LocalMediaFileStorage)
    private readonly storage: LocalMediaFileStorage,

    @Inject(MediaRuntime)
    private readonly runtime: MediaRuntime
  ) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(FileInterceptor('file'))
  async importAsset(
    @Body() body: unknown,
    @UploadedFile()
    file: UploadedMediaFile | undefined
  ): Promise<MediaAssetContract> {
    if (!file) {
      throw new BadRequestException(
        'Debés proporcionar un archivo multimedia.'
      );
    }

    let source: Readable | undefined;

    try {
      const form = this.parseInput(uploadBodySchema, body);

      let metadata: unknown;

      try {
        metadata = JSON.parse(form.metadata);
      } catch (error) {
        throw new BadRequestException(
          'Los metadatos deben contener un JSON válido.',
          { cause: error }
        );
      }

      const { originalFileName, ...input } = this.parseInput(
        mediaAssetUploadMetadataSchema,
        metadata
      );

      const path = file.path;

      // Open the temporary file only when the service
      // begins consuming the input.
      source = Readable.from(
        (async function* () {
          yield* createReadStream(path);
        })()
      );

      const asset = await this.service.importAsset(
        input,
        originalFileName,
        source
      );

      return this.serialize(asset);
    } catch (error) {
      return this.handleError(error);
    } finally {
      source?.destroy();

      try {
        await rm(file.path, {
          force: true
        });
      } catch {
        // The runtime owns the upload directory and
        // attempts its cleanup on application shutdown.
        this.logger.warn('Could not clean up a temporary HTTP upload');
      }
    }
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@Query() query: unknown): Promise<MediaAssetContract[]> {
    const data = this.parseInput(mediaAssetQuerySchema, query);

    try {
      const assets = await this.service.listAvailable(data);

      return mediaAssetListSchema.parse(
        assets.map((asset) => this.serialize(asset))
      );
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Get('capabilities')
  @Header('Cache-Control', 'no-store')
  getCapabilities(): MediaImportCapabilities {
    return mediaImportCapabilitiesSchema.parse({
      maxImportBytes: this.runtime.maxImportBytes
    });
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  async get(@Param('id') id: string): Promise<MediaAssetContract> {
    const validId = this.parseId(id);

    try {
      return this.serialize(await this.service.getAsset(validId));
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Get(':id/deletion-impact')
  @Header('Cache-Control', 'no-store')
  async getDeletionImpact(@Param('id') id: string) {
    const validId = this.parseId(id);

    try {
      const result = await this.service.getDeletionImpact(validId);

      return mediaAssetDeletionImpactSchema.parse(result);
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  async deleteAsset(
    @Param('id') id: string,
    @Query() query: unknown
  ): Promise<MediaAssetContract> {
    const validId = this.parseId(id);

    const confirmation = this.parseInput(
      mediaAssetDeletionConfirmationSchema,
      query
    );

    try {
      const asset = await this.service.deleteAsset(
        validId,
        confirmation.confirmationToken
      );

      return this.serialize(asset);
    } catch (error) {
      return this.handleError(error);
    }
  }

  @Get(':id/content')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async getContent(
    @Param('id') id: string,
    @Req() request: Request,
    @Res({ passthrough: true })
    response: Response
  ): Promise<StreamableFile> {
    const validId = this.parseId(id);

    try {
      const asset = await this.service.getAsset(validId);

      if (asset.availability !== 'AVAILABLE') {
        throw new HttpException(
          {
            statusCode: 410,
            code: 'ASSET_UNAVAILABLE',
            message: 'El archivo multimedia no está disponible.'
          },
          410
        );
      }

      const { file } = asset.toSnapshot();

      const path = await this.storage.getManagedPath(file.storageKey);

      const handle = await open(path, 'r');

      let transferred = false;

      try {
        const information = await handle.stat();

        if (!information.isFile() || information.size !== file.sizeBytes) {
          throw new HttpException(
            {
              statusCode: 409,
              code: 'ASSET_FILE_CHANGED',
              message: 'El archivo no coincide con sus metadatos registrados.'
            },
            409
          );
        }

        const size = information.size;

        const rangeHeader =
          request.headers['if-range'] === undefined
            ? request.headers.range
            : undefined;

        const range = rangeHeader
          ? parseMediaContentRange(rangeHeader, size)
          : null;

        if (rangeHeader && !range) {
          response.setHeader('Content-Range', `bytes */${size}`);

          throw new HttpException(
            {
              statusCode: 416,
              code: 'INVALID_CONTENT_RANGE',
              message: 'El rango solicitado no está disponible.'
            },
            416
          );
        }

        const start = range?.start ?? 0;
        const end = range?.end ?? size - 1;

        const length = end - start + 1;

        response.setHeader('Accept-Ranges', 'bytes');

        if (range) {
          response.status(206);

          response.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
        }

        const options = {
          type: mediaMimeTypes[file.metadata.format],
          disposition: 'inline',
          length
        };

        if (request.method === 'HEAD') {
          return new StreamableFile(Buffer.alloc(0), options);
        }

        const stream = handle.createReadStream({
          start,
          end,
          autoClose: true
        });

        response.once('close', () => {
          stream.destroy();
        });

        if (response.destroyed) {
          stream.destroy();
        }

        const result = new StreamableFile(stream, options);

        transferred = true;

        return result;
      } finally {
        if (!transferred) {
          await handle.close();
        }
      }
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'ENOENT'
      ) {
        throw new HttpException(
          {
            statusCode: 404,
            code: 'ASSET_FILE_NOT_FOUND',
            message: 'No se encontraron los bytes del recurso.'
          },
          404,
          { cause: error }
        );
      }

      return this.handleError(error);
    }
  }

  private parseId(id: string): string {
    return this.parseInput(mediaAssetSchema.shape.id, id);
  }

  private parseInput<T>(schema: z.ZodType<T>, input: unknown): T {
    const result = schema.safeParse(input);

    if (!result.success) {
      throw new BadRequestException({
        statusCode: 400,
        message: 'Los datos del recurso no son válidos.',
        errors: result.error.issues.map((issue) => ({
          field: issue.path.map(String).join('.'),
          message: issue.message
        }))
      });
    }

    return result.data;
  }

  private serialize(asset: MediaAsset): MediaAssetContract {
    const snapshot = asset.toSnapshot();

    const { file } = snapshot;

    return mediaAssetSchema.parse({
      ...snapshot,
      createdAt: snapshot.createdAt.toISOString(),
      updatedAt: snapshot.updatedAt.toISOString(),
      file: {
        id: file.id,
        originalFileName: file.originalFileName,
        sizeBytes: file.sizeBytes,
        checksum: file.checksum,
        metadata: file.metadata,
        availability: file.availability,
        createdAt: file.createdAt.toISOString()
      }
    });
  }

  private handleError(error: unknown): never {
    if (error instanceof MediaAssetApplicationError) {
      const errors = {
        ASSET_NOT_FOUND: [404, 'El recurso multimedia no existe.'],
        PROJECT_NOT_FOUND: [404, 'El proyecto asociado no existe.'],
        PROJECT_ARCHIVED: [409, 'El proyecto asociado está archivado.'],
        PRODUCTION_NOT_FOUND: [404, 'La producción asociada no existe.'],
        PRODUCTION_PROJECT_MISMATCH: [
          400,
          'La producción no pertenece al proyecto indicado.'
        ],
        DELETION_CONFIRMATION_REQUIRED: [
          409,
          'Debés confirmar el impacto actual de la eliminación.'
        ],
        ASSET_STATE_CONFLICT: [
          409,
          'El estado del recurso cambió. Volvé a consultarlo.'
        ]
      } as const;

      const [status, message] = errors[error.code];

      throw new HttpException(
        {
          statusCode: status,
          code: error.code,
          message
        },
        status,
        { cause: error }
      );
    }

    if (error instanceof MediaInspectionError) {
      const errors = {
        INVALID_DESCRIPTOR: [400, 'Los datos del archivo no son válidos.'],
        INVALID_MEDIA: [422, 'El archivo multimedia no pudo ser validado.'],
        UNSUPPORTED_MEDIA: [
          415,
          'El formato o códec multimedia no es compatible.'
        ],
        FILE_CHANGED: [409, 'El archivo cambió durante la inspección.'],
        MEDIA_TOOL_UNAVAILABLE: [
          503,
          'La herramienta de inspección no está disponible.'
        ],
        PROBE_LIMIT: [422, 'El archivo supera los límites de inspección.']
      } as const;

      const [status, message] = errors[error.code];

      throw new HttpException(
        {
          statusCode: status,
          code: error.code,
          message
        },
        status,
        { cause: error }
      );
    }

    if (error instanceof MediaStorageError) {
      if (error.code === 'FILE_TOO_LARGE') {
        throw new HttpException(
          {
            statusCode: 413,
            code: error.code,
            message: 'El archivo supera el tamaño máximo permitido.'
          },
          413,
          { cause: error }
        );
      }

      if (error.code === 'EMPTY_FILE') {
        throw new HttpException(
          {
            statusCode: 422,
            code: error.code,
            message: 'El archivo multimedia está vacío.'
          },
          422,
          { cause: error }
        );
      }

      if (error.code === 'NOT_FOUND') {
        throw new HttpException(
          {
            statusCode: 404,
            code: 'ASSET_FILE_NOT_FOUND',
            message: 'No se encontraron los bytes del recurso.'
          },
          404,
          { cause: error }
        );
      }
    }

    throw error;
  }
}
