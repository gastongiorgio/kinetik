import { execFile } from 'node:child_process';
import { open, stat } from 'node:fs/promises';
import { promisify } from 'node:util';

import {
  assetOriginalFileNameSchema,
  compositionResourceChecksumSchema,
  mediaFileMetadataSchema,
  type ImageFileMetadata,
  type MediaFileMetadata
} from '@kinetik/contracts';

import sharp from 'sharp';
import { z } from 'zod';

import type { InspectedMediaFile } from '../../domain/media-asset.js';

import {
  MediaInspectionError,
  type MediaFileInspector
} from '../../application/ports/media-file-inspector.js';

import type { StagedMediaFile } from '../../application/ports/media-file-storage.js';

import type { LocalMediaFileStorage } from '../storage/local-media-file-storage.js';

const execFileAsync = promisify(execFile);

// Avoid retaining handles to temporary media files.
sharp.cache(false);

const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_PROBE_OUTPUT_BYTES = 1024 * 1024;
const PROBE_TIMEOUT_MS = 15_000;
const MAX_PNG_CHUNKS = 4096;

const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
]);

const jpegSignature = Buffer.from([0xff, 0xd8, 0xff]);

const pcmCodecs = new Set([
  'pcm_u8',
  'pcm_s16le',
  'pcm_s24le',
  'pcm_s32le',
  'pcm_f32le'
]);

type DetectedFormat =
  ImageFileMetadata['format'] | 'MP4_CONTAINER' | 'MP3' | 'WAV';

const probeStreamSchema = z.object({
  codec_type: z.string(),
  codec_name: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  duration: z.string().optional(),
  sample_rate: z.string().optional(),
  channels: z.number().optional(),
  disposition: z
    .object({
      attached_pic: z.number().optional()
    })
    .optional(),
  tags: z
    .object({
      rotate: z.string().optional()
    })
    .optional(),
  side_data_list: z
    .array(
      z.object({
        rotation: z.number().optional()
      })
    )
    .optional()
});

const probeResultSchema = z.object({
  streams: z.array(probeStreamSchema),
  format: z.object({
    format_name: z.string(),
    duration: z.string().optional(),
    tags: z
      .object({
        major_brand: z.string().optional()
      })
      .optional()
  })
});

type ProbeStream = z.infer<typeof probeStreamSchema>;

type ProbeResult = z.infer<typeof probeResultSchema>;

function requirePositiveInteger(
  value: number | undefined,
  name: string
): number {
  if (value === undefined || !Number.isSafeInteger(value) || value <= 0) {
    throw new MediaInspectionError(
      'INVALID_MEDIA',
      `Invalid media metadata: ${name}`
    );
  }

  return value;
}

function isSupportedMp4Brand(brand: string): boolean {
  return /^(?:isom|iso[2-9]|mp4[12]|avc1|m4a|m4v|dash|msnv)$/.test(brand);
}

export class LocalMediaFileInspector implements MediaFileInspector {
  constructor(
    private readonly storage: Pick<LocalMediaFileStorage, 'getStagedPath'>,
    private readonly ffprobeExecutable = 'ffprobe'
  ) {}

  async inspect(
    stagedFile: StagedMediaFile,
    originalFileName: string
  ): Promise<InspectedMediaFile> {
    const fileName = assetOriginalFileNameSchema.safeParse(originalFileName);

    const checksum = compositionResourceChecksumSchema.safeParse(
      stagedFile.checksum
    );

    if (
      !fileName.success ||
      !checksum.success ||
      !Number.isSafeInteger(stagedFile.sizeBytes) ||
      stagedFile.sizeBytes <= 0
    ) {
      throw new MediaInspectionError(
        'INVALID_DESCRIPTOR',
        'Invalid staged media descriptor'
      );
    }

    const path = await this.storage.getStagedPath(stagedFile.id);

    const information = await stat(path);

    if (!information.isFile() || information.size !== stagedFile.sizeBytes) {
      throw new MediaInspectionError(
        'FILE_CHANGED',
        'The staged media file size has changed'
      );
    }

    const format = await this.detectFormat(path);

    let metadata: MediaFileMetadata;

    if (format === 'PNG' || format === 'JPEG' || format === 'WEBP') {
      if (format === 'PNG') {
        await this.validateStaticPng(path, information.size);
      }

      metadata = await this.inspectImage(path, format);
    } else {
      metadata = await this.inspectTimedMedia(path, format);
    }

    const result = mediaFileMetadataSchema.safeParse(metadata);

    if (!result.success) {
      throw new MediaInspectionError(
        'INVALID_MEDIA',
        'The extracted media metadata is invalid',
        { cause: result.error }
      );
    }

    const finalInformation = await stat(path);

    if (
      !finalInformation.isFile() ||
      finalInformation.size !== information.size ||
      finalInformation.mtimeMs !== information.mtimeMs
    ) {
      throw new MediaInspectionError(
        'FILE_CHANGED',
        'The staged media file changed during inspection'
      );
    }

    return {
      originalFileName: fileName.data,
      sizeBytes: stagedFile.sizeBytes,
      checksum: checksum.data,
      metadata: result.data
    };
  }

  private async detectFormat(path: string): Promise<DetectedFormat> {
    const handle = await open(path, 'r');

    const header = Buffer.alloc(12);

    let bytesRead: number;

    try {
      const result = await handle.read(header, 0, header.length, 0);

      bytesRead = result.bytesRead;
    } finally {
      await handle.close();
    }

    const bytes = header.subarray(0, bytesRead);

    if (bytes.subarray(0, 8).equals(pngSignature)) {
      return 'PNG';
    }

    if (bytes.subarray(0, 3).equals(jpegSignature)) {
      return 'JPEG';
    }

    if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF') {
      const riffType = bytes.toString('ascii', 8, 12);

      if (riffType === 'WEBP') {
        return 'WEBP';
      }

      if (riffType === 'WAVE') {
        return 'WAV';
      }
    }

    if (bytes.length >= 12 && bytes.toString('ascii', 4, 8) === 'ftyp') {
      return 'MP4_CONTAINER';
    }

    if (
      bytes.toString('ascii', 0, 3) === 'ID3' ||
      (bytes.length >= 2 &&
        bytes.readUInt8(0) === 0xff &&
        (bytes.readUInt8(1) & 0xe0) === 0xe0)
    ) {
      return 'MP3';
    }

    throw new MediaInspectionError(
      'UNSUPPORTED_MEDIA',
      'The file signature does not match a supported format'
    );
  }

  private async validateStaticPng(
    path: string,
    sizeBytes: number
  ): Promise<void> {
    const handle = await open(path, 'r');

    const header = Buffer.alloc(8);

    let offset = pngSignature.length;

    try {
      for (let count = 0; count < MAX_PNG_CHUNKS; count++) {
        const { bytesRead } = await handle.read(
          header,
          0,
          header.length,
          offset
        );

        if (bytesRead !== header.length) {
          throw new MediaInspectionError(
            'INVALID_MEDIA',
            'Invalid PNG chunk header'
          );
        }

        const length = header.readUInt32BE(0);

        const type = header.toString('ascii', 4, 8);

        const nextOffset = offset + length + 12;

        if (nextOffset > sizeBytes) {
          throw new MediaInspectionError(
            'INVALID_MEDIA',
            'Invalid PNG chunk length'
          );
        }

        if (type === 'acTL') {
          throw new MediaInspectionError(
            'UNSUPPORTED_MEDIA',
            'Animated PNG images are not supported'
          );
        }

        if (type === 'IDAT') {
          return;
        }

        if (type === 'IEND') {
          throw new MediaInspectionError(
            'INVALID_MEDIA',
            'The PNG contains no image data'
          );
        }

        offset = nextOffset;
      }

      throw new MediaInspectionError(
        'PROBE_LIMIT',
        'The PNG chunk inspection limit was exceeded'
      );
    } finally {
      await handle.close();
    }
  }

  private async inspectImage(
    path: string,
    expectedFormat: ImageFileMetadata['format']
  ): Promise<ImageFileMetadata> {
    try {
      const image = sharp(path, {
        limitInputPixels: MAX_IMAGE_PIXELS,
        failOn: 'warning'
      });

      const metadata = await image.metadata();

      if (metadata.format.toUpperCase() !== expectedFormat) {
        throw new MediaInspectionError(
          'INVALID_MEDIA',
          'The decoded image format does not match its signature'
        );
      }

      if ((metadata.pages ?? 1) > 1) {
        throw new MediaInspectionError(
          'UNSUPPORTED_MEDIA',
          'Animated or multi-page images are not supported'
        );
      }

      const width = requirePositiveInteger(
        metadata.autoOrient?.width ?? metadata.width,
        'width'
      );

      const height = requirePositiveInteger(
        metadata.autoOrient?.height ?? metadata.height,
        'height'
      );

      if (width * height > MAX_IMAGE_PIXELS) {
        throw new MediaInspectionError(
          'PROBE_LIMIT',
          'The image exceeds the supported pixel limit'
        );
      }

      // Decode the image without modifying the staged bytes.
      await image.stats();

      return {
        mediaType: 'IMAGE',
        format: expectedFormat,
        width,
        height,
        hasAlpha: metadata.hasAlpha ?? false
      };
    } catch (error) {
      if (error instanceof MediaInspectionError) {
        throw error;
      }

      throw new MediaInspectionError(
        'INVALID_MEDIA',
        'The image could not be decoded',
        { cause: error }
      );
    }
  }

  private async probe(path: string): Promise<ProbeResult> {
    let stdout: string;

    try {
      const result = await execFileAsync(
        this.ffprobeExecutable,
        [
          '-v',
          'error',
          '-protocol_whitelist',
          'file',
          '-format_whitelist',
          'mov,mp3,wav',
          '-show_format',
          '-show_streams',
          '-of',
          'json',
          path
        ],
        {
          encoding: 'utf8',
          timeout: PROBE_TIMEOUT_MS,
          maxBuffer: MAX_PROBE_OUTPUT_BYTES,
          windowsHide: true,
          killSignal: 'SIGKILL'
        }
      );

      if (result.stderr.trim().length > 0) {
        throw new MediaInspectionError(
          'INVALID_MEDIA',
          'FFprobe reported invalid media data'
        );
      }

      stdout = result.stdout;
    } catch (error) {
      if (error instanceof MediaInspectionError) {
        throw error;
      }

      if (typeof error === 'object' && error !== null) {
        if ('code' in error && error.code === 'ENOENT') {
          throw new MediaInspectionError(
            'MEDIA_TOOL_UNAVAILABLE',
            'FFprobe is not available',
            { cause: error }
          );
        }

        if (
          ('killed' in error && error.killed === true) ||
          ('code' in error &&
            error.code === 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER')
        ) {
          throw new MediaInspectionError(
            'PROBE_LIMIT',
            'FFprobe exceeded an inspection limit',
            { cause: error }
          );
        }
      }

      throw new MediaInspectionError(
        'INVALID_MEDIA',
        'FFprobe could not inspect the media file',
        { cause: error }
      );
    }

    try {
      const data: unknown = JSON.parse(stdout);

      return probeResultSchema.parse(data);
    } catch (error) {
      throw new MediaInspectionError(
        'INVALID_MEDIA',
        'FFprobe returned invalid media metadata',
        { cause: error }
      );
    }
  }

  private async inspectTimedMedia(
    path: string,
    detectedFormat: 'MP4_CONTAINER' | 'MP3' | 'WAV'
  ): Promise<MediaFileMetadata> {
    const result = await this.probe(path);

    const containerFormats = result.format.format_name.split(',');

    const videoStreams = result.streams.filter(
      (stream) =>
        stream.codec_type === 'video' && stream.disposition?.attached_pic !== 1
    );

    const audioStreams = result.streams.filter(
      (stream) => stream.codec_type === 'audio'
    );

    if (videoStreams.length > 1 || audioStreams.length > 1) {
      throw new MediaInspectionError(
        'UNSUPPORTED_MEDIA',
        'Multiple video or audio streams are not supported'
      );
    }

    const video = videoStreams[0];
    const audio = audioStreams[0];

    if (detectedFormat === 'MP4_CONTAINER') {
      const brand = result.format.tags?.major_brand?.trim().toLowerCase() ?? '';

      if (!containerFormats.includes('mp4') || !isSupportedMp4Brand(brand)) {
        throw new MediaInspectionError(
          'UNSUPPORTED_MEDIA',
          'Unsupported MP4 container brand'
        );
      }

      if (video) {
        if (
          brand === 'm4a' ||
          video.codec_name !== 'h264' ||
          (audio !== undefined && audio.codec_name !== 'aac')
        ) {
          throw new MediaInspectionError(
            'UNSUPPORTED_MEDIA',
            'MP4 video requires H.264 and optional AAC audio'
          );
        }

        const dimensions = this.getVideoDimensions(video);

        return {
          mediaType: 'VIDEO',
          format: 'MP4',
          ...dimensions,
          durationMs: this.getDurationMs(video, result),
          videoCodec: 'h264',
          audioCodec: audio ? 'aac' : null
        };
      }

      if (!audio || audio.codec_name !== 'aac') {
        throw new MediaInspectionError(
          'UNSUPPORTED_MEDIA',
          'M4A audio requires an AAC stream'
        );
      }

      return this.createAudioMetadata(audio, result, 'M4A', 'aac');
    }

    if (video || !audio) {
      throw new MediaInspectionError(
        'UNSUPPORTED_MEDIA',
        'Expected an audio-only media file'
      );
    }

    if (
      detectedFormat === 'MP3' &&
      containerFormats.includes('mp3') &&
      audio.codec_name === 'mp3'
    ) {
      return this.createAudioMetadata(audio, result, 'MP3', 'mp3');
    }

    if (
      detectedFormat === 'WAV' &&
      containerFormats.includes('wav') &&
      audio.codec_name !== undefined &&
      pcmCodecs.has(audio.codec_name)
    ) {
      return this.createAudioMetadata(audio, result, 'WAV', audio.codec_name);
    }

    throw new MediaInspectionError(
      'UNSUPPORTED_MEDIA',
      'The audio container or codec is not supported'
    );
  }

  private createAudioMetadata(
    audio: ProbeStream,
    result: ProbeResult,
    format: 'MP3' | 'WAV' | 'M4A',
    codec: string
  ): MediaFileMetadata {
    return {
      mediaType: 'AUDIO',
      format,
      durationMs: this.getDurationMs(audio, result),
      audioCodec: codec,
      sampleRate: requirePositiveInteger(
        Number(audio.sample_rate),
        'sample rate'
      ),
      channels: requirePositiveInteger(audio.channels, 'channels')
    };
  }

  private getDurationMs(stream: ProbeStream, result: ProbeResult): number {
    for (const value of [stream.duration, result.format.duration]) {
      if (value === undefined) {
        continue;
      }

      const seconds = Number(value);

      const milliseconds = Math.round(seconds * 1000);

      if (
        Number.isFinite(seconds) &&
        Number.isSafeInteger(milliseconds) &&
        milliseconds > 0
      ) {
        return milliseconds;
      }
    }

    throw new MediaInspectionError(
      'INVALID_MEDIA',
      'The media duration could not be determined'
    );
  }

  private getVideoDimensions(video: ProbeStream): {
    width: number;
    height: number;
  } {
    const width = requirePositiveInteger(video.width, 'video width');

    const height = requirePositiveInteger(video.height, 'video height');

    const rotation =
      video.side_data_list?.find((item) => item.rotation !== undefined)
        ?.rotation ?? Number(video.tags?.rotate ?? 0);

    const normalizedRotation = ((rotation % 360) + 360) % 360;

    if (![0, 90, 180, 270].includes(normalizedRotation)) {
      throw new MediaInspectionError(
        'UNSUPPORTED_MEDIA',
        'Unsupported video rotation'
      );
    }

    if (normalizedRotation === 90 || normalizedRotation === 270) {
      return {
        width: height,
        height: width
      };
    }

    return {
      width,
      height
    };
  }
}
