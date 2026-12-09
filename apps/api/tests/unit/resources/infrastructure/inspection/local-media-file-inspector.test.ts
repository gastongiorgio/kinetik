import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';

import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { promisify } from 'node:util';

import sharp from 'sharp';

import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it
} from 'vitest';

import { LocalMediaFileInspector } from '../../../../../src/resources/infrastructure/inspection/local-media-file-inspector.js';

import { LocalMediaFileStorage } from '../../../../../src/resources/infrastructure/storage/local-media-file-storage.js';

const execFileAsync = promisify(execFile);

describe('LocalMediaFileInspector', () => {
  let workspace: string;
  let storageRoot: string;

  let storage: LocalMediaFileStorage;
  let inspector: LocalMediaFileInspector;

  const maxBytes = 5_000_000;

  async function generateMedia(
    fileName: string,
    args: string[]
  ): Promise<void> {
    await execFileAsync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        '-y',
        '-filter_threads',
        '1',
        ...args,
        '-threads',
        '1',
        join(workspace, fileName)
      ],
      {
        timeout: 15_000,
        windowsHide: true
      }
    );
  }

  async function stageBytes(data: Buffer) {
    return storage.stage(Readable.from([data]), maxBytes);
  }

  async function stageFixture(fileName: string) {
    return stageBytes(await readFile(join(workspace, fileName)));
  }

  async function inspectFixture(fileName: string, originalFileName = fileName) {
    const staged = await stageFixture(fileName);

    return inspector.inspect(staged, originalFileName);
  }

  beforeAll(async () => {
    workspace = await mkdtemp(join(tmpdir(), 'kinetik-media-inspection-'));

    await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 4,
        background: {
          r: 20,
          g: 100,
          b: 200,
          alpha: 0.5
        }
      }
    })
      .png()
      .toFile(join(workspace, 'alpha.png'));

    await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 3,
        background: '#336699'
      }
    })
      .jpeg()
      .toFile(join(workspace, 'image.jpg'));

    await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 3,
        background: '#336699'
      }
    })
      .jpeg()
      .withMetadata({
        orientation: 6
      })
      .toFile(join(workspace, 'rotated.jpg'));

    await sharp({
      create: {
        width: 64,
        height: 48,
        channels: 4,
        background: {
          r: 100,
          g: 50,
          b: 25,
          alpha: 0.5
        }
      }
    })
      .webp({
        lossless: true
      })
      .toFile(join(workspace, 'image.webp'));

    await generateMedia('video.mp4', [
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:s=64x48:r=10',
      '-t',
      '0.5',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-an'
    ]);

    await generateMedia('video-with-audio.mp4', [
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:s=64x48:r=10',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=44100',
      '-t',
      '0.5',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest'
    ]);

    await generateMedia('unsupported-codec.mp4', [
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:s=64x48:r=10',
      '-t',
      '0.5',
      '-c:v',
      'mpeg4',
      '-an'
    ]);

    await generateMedia('audio.mp3', [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=44100',
      '-t',
      '0.5',
      '-c:a',
      'libmp3lame'
    ]);

    await generateMedia('audio.wav', [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=44100',
      '-t',
      '0.5',
      '-c:a',
      'pcm_s16le'
    ]);

    await generateMedia('audio.m4a', [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=44100',
      '-t',
      '0.5',
      '-c:a',
      'aac'
    ]);

    await generateMedia('multiple-audio.mp4', [
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:sample_rate=44100',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=880:sample_rate=44100',
      '-map',
      '0:a',
      '-map',
      '1:a',
      '-t',
      '0.5',
      '-c:a',
      'aac'
    ]);

    await generateMedia('animated.png', [
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=64x48:rate=5',
      '-t',
      '0.6',
      '-pix_fmt',
      'rgb24',
      '-c:v',
      'apng',
      '-plays',
      '0',
      '-f',
      'apng'
    ]);
  }, 120_000);

  beforeEach(() => {
    storageRoot = join(workspace, randomUUID());

    storage = new LocalMediaFileStorage(storageRoot);

    inspector = new LocalMediaFileInspector(storage);
  });

  afterEach(async () => {
    await rm(storageRoot, {
      recursive: true,
      force: true
    });
  });

  afterAll(async () => {
    if (workspace) {
      await rm(workspace, {
        recursive: true,
        force: true
      });
    }
  });

  describe('Image inspection', () => {
    it('inspects PNG images with transparency', async () => {
      const result = await inspectFixture('alpha.png');

      expect(result.metadata).toEqual({
        mediaType: 'IMAGE',
        format: 'PNG',
        width: 64,
        height: 48,
        hasAlpha: true
      });
    });

    it('inspects JPEG images', async () => {
      const result = await inspectFixture('image.jpg');

      expect(result.metadata).toEqual({
        mediaType: 'IMAGE',
        format: 'JPEG',
        width: 64,
        height: 48,
        hasAlpha: false
      });
    });

    it('accounts for JPEG EXIF orientation', async () => {
      const result = await inspectFixture('rotated.jpg');

      expect(result.metadata).toEqual({
        mediaType: 'IMAGE',
        format: 'JPEG',
        width: 48,
        height: 64,
        hasAlpha: false
      });
    });

    it('inspects static WebP images', async () => {
      const result = await inspectFixture('image.webp');

      expect(result.metadata).toEqual({
        mediaType: 'IMAGE',
        format: 'WEBP',
        width: 64,
        height: 48,
        hasAlpha: true
      });
    });

    it('detects the actual format regardless of the file name', async () => {
      const result = await inspectFixture(
        'alpha.png',
        'incorrect-extension.mp4'
      );

      expect(result.originalFileName).toBe('incorrect-extension.mp4');

      expect(result.metadata).toMatchObject({
        mediaType: 'IMAGE',
        format: 'PNG'
      });
    });

    it('rejects animated PNG images', async () => {
      await expect(inspectFixture('animated.png')).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA'
      });
    });

    it('rejects truncated PNG files', async () => {
      const valid = await readFile(join(workspace, 'alpha.png'));

      const staged = await stageBytes(valid.subarray(0, 20));

      await expect(
        inspector.inspect(staged, 'truncated.png')
      ).rejects.toMatchObject({
        code: 'INVALID_MEDIA'
      });
    });

    it('rejects truncated JPEG files', async () => {
      const valid = await readFile(join(workspace, 'image.jpg'));

      const staged = await stageBytes(valid.subarray(0, 10));

      await expect(
        inspector.inspect(staged, 'truncated.jpg')
      ).rejects.toMatchObject({
        code: 'INVALID_MEDIA'
      });
    });

    it('rejects images exceeding the pixel limit', async () => {
      const oversized = await sharp({
        create: {
          width: 6500,
          height: 6500,
          channels: 3,
          background: '#FFFFFF'
        }
      })
        .png()
        .toBuffer();

      const staged = await stageBytes(oversized);

      await expect(
        inspector.inspect(staged, 'oversized.png')
      ).rejects.toBeDefined();
    }, 15_000);
  });

  describe('Video inspection', () => {
    it('inspects H.264 video without audio', async () => {
      const result = await inspectFixture('video.mp4');

      expect(result.metadata).toMatchObject({
        mediaType: 'VIDEO',
        format: 'MP4',
        width: 64,
        height: 48,
        durationMs: expect.any(Number),
        videoCodec: 'h264',
        audioCodec: null
      });

      if (result.metadata.mediaType !== 'VIDEO') {
        throw new Error('Expected video metadata');
      }

      expect(result.metadata.durationMs).toBeGreaterThan(0);
    });

    it('inspects H.264 video with AAC audio', async () => {
      const result = await inspectFixture('video-with-audio.mp4');

      expect(result.metadata).toMatchObject({
        mediaType: 'VIDEO',
        format: 'MP4',
        width: 64,
        height: 48,
        videoCodec: 'h264',
        audioCodec: 'aac'
      });
    });

    it('rejects unsupported video codecs', async () => {
      await expect(
        inspectFixture('unsupported-codec.mp4')
      ).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA'
      });
    });

    it('rejects truncated MP4 files', async () => {
      const valid = await readFile(join(workspace, 'video.mp4'));

      const staged = await stageBytes(valid.subarray(0, 12));

      await expect(
        inspector.inspect(staged, 'truncated.mp4')
      ).rejects.toMatchObject({
        code: 'INVALID_MEDIA'
      });
    });
  });

  describe('Audio inspection', () => {
    it.each([
      {
        fileName: 'audio.mp3',
        format: 'MP3',
        codec: 'mp3'
      },
      {
        fileName: 'audio.wav',
        format: 'WAV',
        codec: 'pcm_s16le'
      },
      {
        fileName: 'audio.m4a',
        format: 'M4A',
        codec: 'aac'
      }
    ])('inspects $format audio', async ({ fileName, format, codec }) => {
      const result = await inspectFixture(fileName);

      expect(result.metadata).toMatchObject({
        mediaType: 'AUDIO',
        format,
        durationMs: expect.any(Number),
        audioCodec: codec,
        sampleRate: 44100,
        channels: 1
      });

      if (result.metadata.mediaType !== 'AUDIO') {
        throw new Error('Expected audio metadata');
      }

      expect(result.metadata.durationMs).toBeGreaterThan(0);
    });

    it('rejects files with multiple audio streams', async () => {
      await expect(inspectFixture('multiple-audio.mp4')).rejects.toMatchObject({
        code: 'UNSUPPORTED_MEDIA'
      });
    });
  });

  describe('Unsupported formats', () => {
    it.each([
      {
        fileName: 'fake.png',
        content: 'This is not an image'
      },
      {
        fileName: 'fake.mp4',
        content: 'This is not a video'
      },
      {
        fileName: 'document.pdf',
        content: '%PDF-1.7'
      },
      {
        fileName: 'image.svg',
        content: '<svg xmlns="http://www.w3.org/2000/svg"/>'
      },
      {
        fileName: 'animation.gif',
        content: 'GIF89a'
      }
    ])(
      'rejects unsupported content in $fileName',
      async ({ fileName, content }) => {
        const staged = await stageBytes(Buffer.from(content));

        await expect(inspector.inspect(staged, fileName)).rejects.toMatchObject(
          {
            code: 'UNSUPPORTED_MEDIA'
          }
        );
      }
    );
  });

  describe('File descriptors and integrity', () => {
    it('preserves the original bytes and SHA-256 checksum', async () => {
      const bytes = await readFile(join(workspace, 'alpha.png'));

      const staged = await stageBytes(bytes);

      const result = await inspector.inspect(staged, 'Mi imagen.png');

      expect(result.originalFileName).toBe('Mi imagen.png');

      expect(result.sizeBytes).toBe(bytes.length);

      expect(result.checksum).toBe(
        createHash('sha256').update(bytes).digest('hex')
      );

      expect(await readFile(await storage.getStagedPath(staged.id))).toEqual(
        bytes
      );
    });

    it('rejects invalid original file names', async () => {
      const staged = await stageFixture('alpha.png');

      await expect(
        inspector.inspect(staged, '../image.png')
      ).rejects.toMatchObject({
        code: 'INVALID_DESCRIPTOR'
      });
    });

    it('rejects malformed staged checksums', async () => {
      const staged = await stageFixture('alpha.png');

      await expect(
        inspector.inspect(
          {
            ...staged,
            checksum: 'invalid'
          },
          'alpha.png'
        )
      ).rejects.toMatchObject({
        code: 'INVALID_DESCRIPTOR'
      });
    });

    it('rejects invalid staged sizes', async () => {
      const staged = await stageFixture('alpha.png');

      await expect(
        inspector.inspect(
          {
            ...staged,
            sizeBytes: 0
          },
          'alpha.png'
        )
      ).rejects.toMatchObject({
        code: 'INVALID_DESCRIPTOR'
      });
    });

    it('rejects files whose size changed after staging', async () => {
      const staged = await stageFixture('alpha.png');

      await writeFile(
        await storage.getStagedPath(staged.id),
        'Modified content'
      );

      await expect(
        inspector.inspect(staged, 'alpha.png')
      ).rejects.toMatchObject({
        code: 'FILE_CHANGED'
      });
    });

    it('rejects nonexistent staged files', async () => {
      await expect(
        inspector.inspect(
          {
            id: randomUUID(),
            sizeBytes: 1024,
            checksum: 'ab'.repeat(32)
          },
          'image.png'
        )
      ).rejects.toMatchObject({
        code: 'NOT_FOUND'
      });
    });

    it('does not require FFprobe for image inspection', async () => {
      const imageInspector = new LocalMediaFileInspector(
        storage,
        join(workspace, 'nonexistent-ffprobe')
      );

      const staged = await stageFixture('alpha.png');

      const result = await imageInspector.inspect(staged, 'alpha.png');

      expect(result.metadata.mediaType).toBe('IMAGE');
    });

    it('reports when FFprobe is unavailable', async () => {
      const unavailableInspector = new LocalMediaFileInspector(
        storage,
        join(workspace, 'nonexistent-ffprobe')
      );

      const staged = await stageFixture('video.mp4');

      await expect(
        unavailableInspector.inspect(staged, 'video.mp4')
      ).rejects.toMatchObject({
        code: 'MEDIA_TOOL_UNAVAILABLE'
      });
    });
  });
});
