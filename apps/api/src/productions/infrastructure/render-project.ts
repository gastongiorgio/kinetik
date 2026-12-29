import {
  getCompositionSubtitleDisplay,
  getSceneTimeRanges,
  type CompositionTextProperties,
  type CompositionTransform,
  type CompositionTemporalLayer,
  type CompositionSubtitleDisplay
} from '@kinetik/contracts';
import type { LocalRenderInputs } from './local-render-inputs.js';

export type RenderInputs = Awaited<ReturnType<LocalRenderInputs['prepare']>>;
type AudioPart = {
  filename: string;
  start: number;
  offset: number;
  duration: number;
  gain: number;
};
export type RenderFont = {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
};
// Explicit local faces prevent HyperFrames from substituting system families
// (for example Arial -> Inter), which changes line breaks in tight text boxes.
const systemFontFamilies = new Map<string, readonly string[]>([
  ['Arial', ['Arial', 'Arial Bold', 'Arial Italic', 'Arial Bold Italic']],
  [
    'Calibri',
    ['Calibri', 'Calibri Bold', 'Calibri Italic', 'Calibri Bold Italic']
  ],
  [
    'Georgia',
    ['Georgia', 'Georgia Bold', 'Georgia Italic', 'Georgia Bold Italic']
  ],
  ['Tahoma', ['Tahoma', 'Tahoma Bold']],
  [
    'Times New Roman',
    [
      'Times New Roman',
      'Times New Roman Bold',
      'Times New Roman Italic',
      'Times New Roman Bold Italic'
    ]
  ],
  [
    'Trebuchet MS',
    [
      'Trebuchet MS',
      'Trebuchet MS Bold',
      'Trebuchet MS Italic',
      'Trebuchet MS Bold Italic'
    ]
  ],
  [
    'Verdana',
    ['Verdana', 'Verdana Bold', 'Verdana Italic', 'Verdana Bold Italic']
  ],
  [
    'Courier New',
    [
      'Courier New',
      'Courier New Bold',
      'Courier New Italic',
      'Courier New Bold Italic'
    ]
  ],
  ['Impact', ['Impact']]
]);

export function isSystemRenderFont(family: string) {
  return systemFontFamilies.has(family);
}

function renderFontFamily(family: string) {
  return isSystemRenderFont(family) ? 'Kinetik Local ' + family : family;
}

function systemFontCss(fonts: Iterable<RenderFont>) {
  const used = new Set([...fonts].map((font) => font.family));
  const rules: string[] = [];
  for (const family of used) {
    const faces = systemFontFamilies.get(family);
    if (!faces) continue;
    faces.forEach((name, index) => {
      const weight = index % 2 === 0 ? 400 : 700;
      const style = index < 2 ? 'normal' : 'italic';
      rules.push(
        `@font-face{font-family:'${renderFontFamily(family)}';src:local('${name}');font-weight:${weight};font-style:${style}}`
      );
    });
  }
  return rules.join('\n');
}
const escapeText = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
const seconds = (ms: number) => String(ms / 1000);

export function buildRenderProject({
  composition,
  assets,
  durationMs,
  frameCount
}: RenderInputs) {
  const { canvas, scenes, tracks, timing } = composition;
  const clips: string[] = [],
    audio: AudioPart[] = [];
  const fonts = new Map<string, RenderFont>();
  function asset(id: string) {
    const input = assets.get(id.toLowerCase());
    if (
      !input ||
      !/^[0-9a-f-]{36}\.(png|jpeg|webp|mp4|mp3|wav|m4a)$/.test(input.filename)
    )
      throw new Error('INVALID_RENDER_MEDIA');
    return input;
  }
  function attrs(
    start: number,
    duration: number,
    t: CompositionTransform,
    opacity: number,
    extra = ''
  ) {
    const index = clips.length;
    return `id="item-${index}" class="clip" data-start="${seconds(start)}" data-duration="${seconds(duration)}" data-track-index="${index}" style="left:${t.x}px;top:${t.y}px;width:${t.width}px;height:${t.height}px;transform:rotate(${t.rotation}deg);opacity:${opacity};z-index:${index};${extra}"`;
  }
  function text(
    p: CompositionTextProperties,
    highlight?: CompositionSubtitleDisplay['highlight']
  ) {
    if (!/^[a-zA-Z0-9 -]+$/.test(p.fontFamily)) throw new Error('INVALID_FONT');
    const style = p.fontStyle === 'ITALIC' ? 'italic' : 'normal';
    fonts.set([p.fontFamily, p.fontWeight, style].join(':'), {
      family: p.fontFamily,
      weight: p.fontWeight,
      style
    });
    const content = highlight
      ? escapeText(p.text.slice(0, highlight.start)) +
        '<span style="color:' +
        highlight.color +
        '">' +
        escapeText(p.text.slice(highlight.start, highlight.end)) +
        '</span>' +
        escapeText(p.text.slice(highlight.end))
      : escapeText(p.text);
    const align = { TOP: 'flex-start', MIDDLE: 'center', BOTTOM: 'flex-end' }[
      p.verticalAlignment
    ];
    return `<div class="text" style="justify-content:${align};font-family:'${renderFontFamily(p.fontFamily)}';font-weight:${p.fontWeight};font-style:${style};font-size:${p.fontSize}px;text-align:${p.alignment.toLowerCase()};letter-spacing:${p.letterSpacing}px;color:${p.color};line-height:${p.lineHeight}"><span>${content}${p.text.endsWith('\n') ? '&#8203;' : ''}</span></div>`;
  }
  function draw(layer: CompositionTemporalLayer, base: number) {
    const { element: e, durationMs: duration } = layer;
    if (!e.visible) return;
    const start = base + layer.startMs;
    const attributes = (css = '') =>
      attrs(start, duration, e.transform, e.opacity, css);
    if (e.type === 'TEXT')
      clips.push(`<div ${attributes()}>${text(e.properties)}</div>`);
    else if (e.type === 'SHAPE') {
      const p = e.properties;
      clips.push(
        `<div ${attributes(`background:${p.fillColor ?? 'transparent'};border-radius:${p.shape === 'ELLIPSE' ? '50%' : p.cornerRadius + 'px'};border:${p.stroke ? p.stroke.width + 'px solid ' + p.stroke.color : 'none'}`)}></div>`
      );
    } else {
      const { filename, metadata } = asset(e.properties.resourceId);
      const fit = { COVER: 'cover', CONTAIN: 'contain', STRETCH: 'fill' }[
        e.properties.fit
      ];
      const media = attributes('object-fit:' + fit) + ' src="' + filename + '"';
      if (e.type === 'IMAGE') clips.push('<img ' + media + ' alt="">');
      else {
        const { sourceStartMs: offset, audioGain: gain } = e.properties;
        clips.push(
          `<video ${media} data-media-start="${seconds(offset)}" muted playsinline preload="auto"></video>`
        );
        if (gain > 0 && metadata.mediaType === 'VIDEO' && metadata.audioCodec)
          audio.push({ filename, start, duration, offset, gain });
      }
    }
  }
  const ranges = getSceneTimeRanges(scenes);
  scenes.forEach((scene, i) =>
    scene.layers.forEach((layer) => draw(layer, ranges[i].startMs))
  );
  for (const track of tracks) {
    if (!track.enabled) continue;
    if (track.type === 'OVERLAY')
      track.items.forEach((layer) => draw(layer, 0));
    if (track.type === 'AUDIO')
      for (const c of track.items)
        if (c.gain > 0)
          audio.push({
            filename: asset(c.resourceId).filename,
            start: c.startMs,
            duration: c.durationMs,
            offset: c.sourceStartMs,
            gain: c.gain
          });
  }
  // Cada intervalo comparte la regla de presentación de la vista previa.
  for (const track of tracks) {
    if (!track.enabled || track.type !== 'SUBTITLE') continue;
    const style = track.style;
    for (const block of track.items) {
      const emit = (start: number, end: number, index: number | null) => {
        if (end <= start) return;
        const display = getCompositionSubtitleDisplay(block, style, index);
        if (display.text)
          clips.push(
            `<div ${attrs(block.startMs + start, end - start, style.transform, style.opacity)}>${text({ ...style.textStyle, text: display.text }, display.highlight)}</div>`
          );
      };
      let cursor = 0;
      if (style.presentation && style.presentation !== 'CLASSIC')
        block.words.forEach((word, index) => {
          emit(cursor, word.startMs, null);
          cursor = word.startMs + word.durationMs;
          emit(word.startMs, cursor, index);
        });
      emit(cursor, block.durationMs, null);
    }
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="fonts.css"><style>${systemFontCss(fonts.values())}
 *{box-sizing:border-box}html,body,#main{margin:0;width:${canvas.width}px;height:${canvas.height}px;overflow:hidden;background:${canvas.backgroundColor}}
 #main{position:relative}.clip{position:absolute;overflow:hidden}.text{display:flex;flex-direction:column;height:100%;width:100%;font-synthesis:none}.text>span{white-space:pre-wrap;overflow-wrap:break-word;width:100%;flex-shrink:0}
 </style></head><body><div id="main" data-composition-id="main" data-no-timeline data-start="0" data-duration="${frameCount / timing.fps}" data-width="${canvas.width}" data-height="${canvas.height}" data-fps="${timing.fps}">${clips.join('\n')}</div></body></html>`;
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-n',
    '-i',
    'visual.mp4'
  ];
  const filters = audio.map((part, i) => {
    args.push('-i', part.filename);
    return `[${i + 1}:a:0]atrim=start=${seconds(part.offset)}:duration=${seconds(part.duration)},asetpts=PTS-STARTPTS,aresample=48000,volume=${part.gain},adelay=${part.start}:all=1[a${i}]`;
  });
  if (audio.length) {
    filters.push(
      audio.map((_, i) => '[a' + i + ']').join('') +
        `amix=inputs=${audio.length}:normalize=0:duration=longest,asetpts=N/SR/TB,apad=whole_len=${durationMs * 48},atrim=end_sample=${durationMs * 48},asetpts=N/SR/TB[mix]`
    );
    args.push(
      '-filter_complex',
      filters.join(';'),
      '-map',
      '0:v:0',
      '-map',
      '[mix]',
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-b:a',
      '192k'
    );
  } else args.push('-map', '0:v:0', '-an');
  args.push('-c:v', 'copy', '-movflags', '+faststart', 'result.mp4');
  return { html, fonts: [...fonts.values()], args, hasAudio: audio.length > 0 };
}
