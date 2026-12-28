import { copyFile, writeFile, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { runLocalProcess } from '../../shared/infrastructure/process/run-local-process.js';
import { buildRenderProject, type RenderInputs } from './render-project.js';

export type LocalEngines = {
  hyperframesCli: string;
  ffmpeg: string;
  ffprobe: string;
  fontRoot: string;
};
type Stream = {
  codec_type: string;
  codec_name: string;
  width?: number;
  height?: number;
  nb_read_frames?: string;
  avg_frame_rate?: string;
  duration?: string;
  pix_fmt?: string;
};

export function checkRenderOutput(
  probe: {
    streams: Stream[];
    format: { duration: string; format_name: string };
  },
  input: RenderInputs,
  hasAudio: boolean
) {
  const { canvas, timing } = input.composition;
  const video = probe.streams.find((s) => s.codec_type === 'video');
  const audio = probe.streams.find((s) => s.codec_type === 'audio');
  const [num, den] = (video?.avg_frame_rate ?? '').split('/').map(Number);
  const close = (value?: string) =>
    Math.abs(Number(value) - input.frameCount / timing.fps) <=
    1 / timing.fps + 0.005;
  if (
    !probe.format.format_name.split(',').includes('mp4') ||
    !close(probe.format.duration) ||
    probe.streams.length !== (hasAudio ? 2 : 1) ||
    !video ||
    video.codec_name !== 'h264' ||
    video.pix_fmt !== 'yuv420p' ||
    video.width !== canvas.width ||
    video.height !== canvas.height ||
    Number(video.nb_read_frames) !== input.frameCount ||
    num / den !== timing.fps ||
    !close(video.duration) ||
    (hasAudio &&
      (!audio || audio.codec_name !== 'aac' || !close(audio.duration)))
  )
    throw new Error('INVALID_RENDER_OUTPUT');
}

export async function renderMp4(
  input: RenderInputs,
  engines: LocalEngines,
  signal: AbortSignal,
  progress: (percent: number) => Promise<void>
) {
  const { directory, composition } = input;
  const run = (executable: string, args: string[]) =>
    runLocalProcess({
      directory,
      executable,
      args,
      signal,
      timeoutMs: 1800000,
      maxOutputBytes: 8388608
    });
  signal.throwIfAborted();
  const project = buildRenderProject(input);
  const css: string[] = [];
  const system = [
    'Arial',
    'Calibri',
    'Georgia',
    'Tahoma',
    'Times New Roman',
    'Trebuchet MS',
    'Verdana',
    'Courier New',
    'Impact'
  ];
  for (const { family, weight, style } of project.fonts) {
    signal.throwIfAborted();
    if (system.includes(family)) continue;
    const slug = family.toLowerCase().replaceAll(' ', '-');
    const filename = slug + '-latin-' + weight + '-' + style + '.woff2';
    await copyFile(
      join(engines.fontRoot, slug, 'files', filename),
      join(directory, filename),
      constants.COPYFILE_EXCL
    );
    css.push(
      `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url("./${filename}") format("woff2")}`
    );
  }
  await writeFile(join(directory, 'fonts.css'), css.join('\n'), { flag: 'wx' });
  await writeFile(join(directory, 'index.html'), project.html, { flag: 'wx' });
  await progress(10);
  await run(process.execPath, [
    engines.hyperframesCli,
    'render',
    directory,
    '--output',
    join(directory, 'visual.mp4'),
    '--fps',
    String(composition.timing.fps),
    '--workers',
    '2',
    '--format',
    'mp4',
    '--strict',
    '--no-best-effort',
    '--no-browser-gpu'
  ]);
  await progress(75);
  await run(engines.ffmpeg, project.args);
  await progress(90);
  const result = join(directory, 'result.mp4');
  if (!(await stat(result)).size) throw new Error('EMPTY_RENDER_OUTPUT');
  const probe = await run(engines.ffprobe, [
    '-v',
    'error',
    '-count_frames',
    '-show_streams',
    '-show_format',
    '-of',
    'json',
    result
  ]);
  checkRenderOutput(
    JSON.parse(probe.stdout.toString('utf8')),
    input,
    project.hasAudio
  );
  await run(engines.ffmpeg, [
    '-nostdin',
    '-v',
    'error',
    '-xerror',
    '-i',
    result,
    '-map',
    '0',
    '-f',
    'null',
    '-'
  ]);
  signal.throwIfAborted();
  await progress(99);
  return result;
}
