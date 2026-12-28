import { randomUUID } from 'node:crypto';
import { describe, it, expect } from 'vitest';
import { compositionDocumentSchema } from '@kinetik/contracts';
import {
  buildRenderProject,
  type RenderInputs
} from '../../../src/productions/infrastructure/render-project.js';
import { checkRenderOutput } from '../../../src/productions/infrastructure/render-mp4.js';

export function example(directory: string): RenderInputs {
  const video = randomUUID(),
    image = randomUUID(),
    audio = randomUUID();
  const transform = { x: 0, y: 0, width: 360, height: 640, rotation: 0 };
  const base = { name: 'Demo', visible: true, opacity: 1, transform };
  const textStyle = {
    fontFamily: 'DM Sans',
    fontSize: 26,
    fontWeight: 400,
    fontStyle: 'NORMAL',
    color: '#FFFFFF',
    alignment: 'CENTER',
    verticalAlignment: 'MIDDLE',
    lineHeight: 1.2,
    letterSpacing: 0
  };
  const composition = compositionDocumentSchema.parse({
    schemaVersion: 1,
    contentType: 'REEL',
    mode: 'TEMPORAL',
    canvas: { width: 360, height: 640, backgroundColor: '#111827' },
    safeArea: {
      enabled: false,
      margins: { top: 0, left: 0, right: 0, bottom: 0 }
    },
    timing: { fps: 30 },
    output: { format: 'MP4' },
    resources: [
      { id: video, mediaType: 'VIDEO', durationMs: 3000 },
      { id: image, mediaType: 'IMAGE' },
      { id: audio, mediaType: 'AUDIO', durationMs: 3000 }
    ].map((r) => ({
      ...r,
      name: 'Demo',
      assetFileId: r.id,
      checksum: 'a'.repeat(64)
    })),
    scenes: [
      {
        id: randomUUID(),
        name: 'Escena',
        durationMs: 2000,
        layers: [
          {
            startMs: 0,
            durationMs: 1000,
            element: {
              ...base,
              id: randomUUID(),
              type: 'IMAGE',
              properties: { resourceId: image, fit: 'COVER' }
            }
          },
          {
            startMs: 1000,
            durationMs: 1000,
            element: {
              ...base,
              id: randomUUID(),
              type: 'VIDEO',
              properties: {
                resourceId: video,
                fit: 'COVER',
                sourceStartMs: 500,
                audioGain: 0.25
              }
            }
          },
          {
            startMs: 0,
            durationMs: 2000,
            element: {
              ...base,
              id: randomUUID(),
              transform: { ...transform, y: 40, height: 80 },
              type: 'TEXT',
              properties: { ...textStyle, text: 'Kinetik & vos' }
            }
          }
        ]
      }
    ],
    tracks: [
      {
        id: randomUUID(),
        type: 'AUDIO',
        purpose: 'NARRATION',
        enabled: true,
        name: 'Voz',
        items: [
          {
            id: randomUUID(),
            resourceId: audio,
            startMs: 250,
            durationMs: 1500,
            sourceStartMs: 100,
            gain: 0.5
          }
        ]
      },
      {
        id: randomUUID(),
        enabled: true,
        type: 'SUBTITLE',
        name: 'Sub',
        style: {
          transform: { ...transform, y: 400, height: 100 },
          opacity: 1,
          presentation: 'KARAOKE',
          textStyle
        },
        items: [
          {
            id: randomUUID(),
            text: 'Hola mundo',
            startMs: 0,
            durationMs: 2000,
            words: [
              { text: 'Hola', startMs: 0, durationMs: 1000 },
              { text: 'mundo', startMs: 1000, durationMs: 1000 }
            ]
          }
        ]
      }
    ]
  });
  if (composition.mode !== 'TEMPORAL') throw new Error();
  const assets: RenderInputs['assets'] = new Map();
  assets.set(video, {
    filename: video + '.mp4',
    metadata: {
      mediaType: 'VIDEO',
      format: 'MP4',
      width: 360,
      height: 640,
      videoCodec: 'h264',
      audioCodec: 'aac',
      durationMs: 3000
    }
  });
  assets.set(image, {
    filename: image + '.png',
    metadata: {
      mediaType: 'IMAGE',
      format: 'PNG',
      width: 360,
      height: 640,
      hasAlpha: false
    }
  });
  assets.set(audio, {
    filename: audio + '.wav',
    metadata: {
      mediaType: 'AUDIO',
      format: 'WAV',
      durationMs: 3000,
      sampleRate: 48000,
      channels: 1,
      audioCodec: 'pcm_s16le'
    }
  });
  return {
    assets,
    composition,
    directory,
    durationMs: 2000,
    frameCount: 60,
    dispose: async () => {}
  };
}

describe('Render project', () => {
  it('places clips, escapes text and preserves offsets and volume', () => {
    const { html, args } = buildRenderProject(example(''));
    expect(html).toContain('Kinetik &amp; vos');
    expect(html).toContain('data-media-start="0.5"');
    expect(html).toContain('>Hola</span> mundo');
    expect(html).toContain('Hola <span');
    expect(args.join(' ')).toContain('volume=0.25,adelay=1000');
    expect(args.join(' ')).toContain('atrim=start=0.1:duration=1.5');
    expect(args.join(' ')).toContain('volume=0.5,adelay=250');
  });
  it('omits disabled audio and mutes silent videos', () => {
    const input = example('');
    input.composition.tracks[0].enabled = false;
    for (const asset of input.assets.values())
      if (asset.metadata.mediaType === 'VIDEO')
        asset.metadata.audioCodec = null;
    expect(buildRenderProject(input).args).toContain('-an');
  });
  it('rejects media outside the prepared directory', () => {
    const input = example('');
    for (const asset of input.assets.values()) asset.filename = '../other';
    expect(() => buildRenderProject(input)).toThrow('INVALID_RENDER_MEDIA');
  });
  it('rejects missing streams, wrong dimensions and truncated video', () => {
    const input = example('');
    const video = {
      codec_type: 'video',
      codec_name: 'h264',
      width: 360,
      height: 640,
      nb_read_frames: '60',
      duration: '2',
      avg_frame_rate: '30/1',
      pix_fmt: 'yuv420p'
    };
    const probe = {
      format: { format_name: 'mov,mp4', duration: '2' },
      streams: [video]
    };
    expect(() => checkRenderOutput(probe, input, false)).not.toThrow();
    expect(() => checkRenderOutput(probe, input, true)).toThrow();
    video.width = 720;
    expect(() => checkRenderOutput(probe, input, false)).toThrow();
    video.width = 360;
    video.nb_read_frames = '59';
    expect(() => checkRenderOutput(probe, input, false)).toThrow();
  });
});
