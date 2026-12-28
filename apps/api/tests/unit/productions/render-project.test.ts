import { describe, it, expect } from 'vitest';
import { buildRenderProject } from '../../../src/productions/infrastructure/render-project.js';
import { checkRenderOutput } from '../../../src/productions/infrastructure/render-mp4.js';

import { example } from '../../fixtures/productions/render-example.js';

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
