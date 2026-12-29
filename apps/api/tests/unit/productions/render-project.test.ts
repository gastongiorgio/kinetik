import { describe, it, expect } from 'vitest';
import { retimeSubtitleWords } from '@kinetik/contracts';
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
  it.each(['CLASSIC', 'KARAOKE', 'WORD_BY_WORD'] as const)(
    'renders the corrected words in %s instead of the original transcript',
    (presentation) => {
      const input = example('');
      const track = input.composition.tracks[1];
      if (track?.type !== 'SUBTITLE')
        throw new Error('Missing subtitle fixture');
      const block = track.items[0]!;
      block.text = 'Ahorrar no cuesta';
      block.words = retimeSubtitleWords(
        [
          { text: 'Ahorrarnos', startMs: 0, durationMs: 1000 },
          { text: 'cuesta', startMs: 1000, durationMs: 1000 }
        ],
        block.text.split(' ')
      )!;
      track.style.presentation = presentation;
      const { html } = buildRenderProject(input);
      expect(html).not.toContain('Ahorrarnos');
      expect(html).toContain('Ahorrar');
      expect(html).toContain('no');
      expect(html).toContain('cuesta');
      if (presentation === 'CLASSIC')
        expect(html).toContain('Ahorrar no cuesta');
      if (presentation === 'KARAOKE') expect(html).toContain('>no</span>');
      if (presentation === 'WORD_BY_WORD') expect(html).toContain('>no<');
    }
  );
  it('keeps the exact installed system fonts in tight text boxes instead of allowing substitutions', () => {
    const input = example('');
    const text = input.composition.scenes[0].layers.find(
      (layer) => layer.element.type === 'TEXT'
    )?.element;
    if (!text || text.type !== 'TEXT') throw new Error('Missing text fixture');
    text.transform = {
      x: 273.6079717342876,
      y: 832.4784347102752,
      width: 429,
      height: 78,
      rotation: 0
    };
    text.properties = {
      ...text.properties,
      fontFamily: 'Arial',
      fontSize: 64.8,
      text: 'Escribí tu texto',
      widthMode: 'AUTO'
    };
    const { html, fonts } = buildRenderProject(input);
    expect(html).toContain(
      "font-family:'Kinetik Local Arial';src:local('Arial');font-weight:400;font-style:normal"
    );
    expect(html).toContain(
      "font-family:'Kinetik Local Arial';src:local('Arial Bold');font-weight:700;font-style:normal"
    );
    expect(html).toContain(
      "font-family:'Kinetik Local Arial';src:local('Arial Italic');font-weight:400;font-style:italic"
    );
    expect(html).toContain(
      "font-family:'Kinetik Local Arial';src:local('Arial Bold Italic');font-weight:700;font-style:italic"
    );
    expect(html).toContain(
      "justify-content:center;font-family:'Kinetik Local Arial';font-weight:400;font-style:normal;font-size:64.8px"
    );
    expect(html).toContain('width:429px;height:78px');
    expect(html).toContain('Escribí tu texto');
    expect(fonts).toContainEqual({
      family: 'Arial',
      weight: 400,
      style: 'normal'
    });
    expect(html).toContain("font-family:'DM Sans'");
    expect(html).not.toContain("font-family:'Arial';");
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
