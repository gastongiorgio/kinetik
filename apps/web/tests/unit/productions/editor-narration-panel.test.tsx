import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import type { NarrationResultSummary } from '@/lib/api/narration';
import { afterEach, describe, it, expect, vi } from 'vitest';
import type {
  CompositionSubtitleTrack,
  MediaAsset,
  TemporalCompositionDocument
} from '@kinetik/contracts';
import { apiClient } from '@/lib/api/client';
import { EditorResourcePanel } from '@/features/productions/editor/editor-resource-panel';
import {
  firstNarrationGap,
  prepareNarrationPlacement,
  insertAudioClip
} from '@/features/productions/editor-audio-tracks';
import { createInitialComposition } from '@/features/productions/create-initial-composition';
import { defaultSubtitleStyle } from '@/features/productions/editor-track-management';
import { asset, projectId, productionId } from '../resources/fixtures';

const mocks = vi.hoisted(() => ({ result: vi.fn(), media: vi.fn() }));
vi.mock('@/lib/api/narration', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/narration')>()),
  getNarrationResult: mocks.result
}));
vi.mock('@/lib/api/resources', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/resources')>()),
  getMediaAsset: mocks.media
}));

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

function createComposition(): TemporalCompositionDocument {
  const composition = createInitialComposition(
    {
      mode: 'TEMPORAL',
      contentType: 'REEL'
    },
    () => id(70)
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition.');
  }

  composition.scenes.push({
    id: id(71),
    name: 'Escena 2',
    durationMs: 5000,
    layers: []
  });

  return composition;
}

function createAudio(durationMs = 3000): MediaAsset {
  return {
    ...structuredClone(asset),
    id: id(80),
    name: 'Audio de prueba',
    file: {
      ...asset.file,
      id: id(81),
      originalFileName: 'audio.wav',
      metadata: {
        mediaType: 'AUDIO',
        format: 'WAV',
        durationMs,
        audioCodec: 'pcm_s16le',
        sampleRate: 44100,
        channels: 1
      }
    }
  };
}

const audio = createAudio();
const createdAt = '2026-12-24T12:00:00.000Z';
const done = {
  id: id(1),
  productionId,
  createdAt,
  startedAt: createdAt,
  finishedAt: createdAt,
  status: 'SUCCEEDED',
  resultId: id(2),
  reused: false,
  kind: 'SPEECH_SYNTHESIS'
};
const subtitles = {
  ...done,
  id: id(3),
  resultId: id(4),
  kind: 'SUBTITLE_GENERATION'
};
const voice = {
  id: 'sample',
  version: 1,
  locale: 'es-419',
  gender: 'FEMALE',
  name: 'Sample'
};
function setup(
  temporal = true,
  assets: MediaAsset[] = [],
  catalog: (typeof voice)[] = [voice],
  composition = createComposition()
) {
  const get = vi
    .spyOn(apiClient, 'get')
    .mockResolvedValueOnce({ data: catalog });
  const post = vi.spyOn(apiClient, 'post');
  const onInsert = vi.fn().mockReturnValue(null);
  const onStyle = vi.fn().mockReturnValue(null);
  const client = new QueryClient({
    defaultOptions: {
      queries: { gcTime: Infinity },
      mutations: { gcTime: Infinity }
    }
  });
  render(
    <QueryClientProvider client={client}>
      <EditorResourcePanel
        assets={assets}
        loading={false}
        failed={false}
        resourceActions={null}
        canRemoveResources={false}
        getInsertionBlockReason={() => null}
        onInsertAsset={vi.fn()}
        onRemove={vi.fn()}
        onStartMediaDrag={vi.fn()}
        onEndMediaDrag={vi.fn()}
        narration={
          temporal
            ? {
                productionId,
                composition,
                onStyle,
                canEdit: true,
                playheadMs: 450,
                onInsert
              }
            : undefined
        }
      />
    </QueryClientProvider>
  );
  return { get, post, onInsert, onStyle };
}
function tab(name: string) {
  fireEvent.mouseDown(screen.getByRole('tab', { name }), {
    button: 0,
    ctrlKey: false
  });
}
async function open() {
  tab('Narración');
  await screen.findByText(/Sample/);
  fireEvent.change(screen.getByPlaceholderText(/pegá tu guion/), {
    target: { value: 'Hola' }
  });
}
function savedResult(
  kind: NarrationResultSummary['kind'],
  resultId: string,
  recording = audio
): NarrationResultSummary {
  return {
    id: resultId,
    productionId,
    kind,
    createdAt,
    audioAssetId: recording.id,
    assetFileId: recording.file.id
  };
}

async function chooseSaved(
  get: ReturnType<typeof setup>['get'],
  rows: NarrationResultSummary[],
  resultId: string
) {
  get.mockResolvedValue({ data: rows });
  fireEvent.click(screen.getByRole('button', { name: 'Resultados guardados' }));
  const select = await screen.findByLabelText('Resultado guardado');
  fireEvent.change(select, { target: { value: resultId } });
  return select;
}

function incompatible(operation: typeof done) {
  return {
    id: operation.id,
    productionId,
    kind: operation.kind,
    createdAt,
    startedAt: createdAt,
    finishedAt: createdAt,
    status: 'FAILED',
    error: {
      code: 'RESULT_INCOMPATIBLE',
      message: 'El resultado no es compatible con la solicitud.',
      retryable: false
    }
  };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
describe('Editor narration', () => {
  it('keeps static productions resource-only', () => {
    const { get } = setup(false);
    expect(screen.queryByRole('tab')).toBeNull();
    expect(get).not.toHaveBeenCalled();
  });
  it('loads on demand and preserves search, script and subtitle preference', async () => {
    const { get } = setup();
    expect(get).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText('Nombre o archivo'), {
      target: { value: 'foto' }
    });
    await open();
    fireEvent.click(screen.getByRole('checkbox'));
    tab('Recursos');
    expect(screen.getByPlaceholderText('Nombre o archivo')).toHaveValue('foto');
    tab('Narración');
    expect(screen.getByDisplayValue('Hola')).toBeVisible();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
  it('toggles the three subtitle sections together and preserves their settings', async () => {
    setup(true, [audio]);
    await open();
    const labels = ['Estilo de subtítulos', 'Pausas', 'Inicio'];
    const toggle = screen.getByRole('checkbox', { name: 'Incluir subtítulos' });
    for (const label of labels) fireEvent.click(screen.getByText(label));
    fireEvent.change(await screen.findByLabelText('Tamaño (px)'), {
      target: { value: '72' }
    });
    fireEvent.change(screen.getByLabelText('Pausas'), {
      target: { value: '500' }
    });
    fireEvent.change(screen.getByLabelText('Inicio'), {
      target: { value: 'manual' }
    });
    fireEvent.click(toggle);
    for (const label of labels) expect(screen.queryByText(label)).toBeNull();
    expect(screen.getByText('Generar voz')).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Origen'), {
      target: { value: audio.id }
    });
    for (const label of labels) expect(screen.getByText(label)).toBeVisible();
    fireEvent.change(screen.getByLabelText('Origen'), {
      target: { value: '' }
    });
    for (const label of labels) expect(screen.queryByText(label)).toBeNull();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Incluir subtítulos' })
    );
    for (const label of labels) fireEvent.click(screen.getByText(label));
    expect(await screen.findByLabelText('Tamaño (px)')).toHaveValue(72);
    expect(screen.getByLabelText('Pausas')).toHaveValue('500');
    expect(screen.getByLabelText('Inicio')).toHaveValue('manual');
  });
  it('groups narration settings in three compact disclosures without permanent hints', async () => {
    setup();
    await open();
    const sections = ['Estilo de subtítulos', 'Pausas', 'Inicio'].map((name) =>
      screen.getByText(name)
    );
    for (const section of sections) {
      expect(section.tagName).toBe('SUMMARY');
      expect(section.className).toBe(sections[0]!.className);
      expect(section.closest('details')).not.toHaveAttribute('open');
      fireEvent.click(section);
    }
    expect(await screen.findByLabelText('Tamaño (px)')).toBeVisible();
    expect(screen.getByLabelText('Pausas')).toBeVisible();
    expect(screen.getByLabelText('Inicio')).toBeVisible();
    expect(
      screen.queryByText(
        /Solo para pruebas privadas|Pausas breves|El estilo se aplica|Opciones/
      )
    ).toBeNull();
    fireEvent.change(screen.getByLabelText('Pausas'), {
      target: { value: '500' }
    });
    expect(screen.queryByText(/Se conservan las pausas/)).toBeNull();
  });
  it('previews subtitle colors using the shared wheel and restores the sample on cancellation', async () => {
    setup();
    await open();
    fireEvent.click(screen.getByText('Estilo de subtítulos'));
    const edit = await screen.findByRole('button', {
      name: 'Editar color de subtítulos'
    });
    const sample = screen.getByText('Hola', { selector: 'span' }).parentElement;
    expect(sample).toHaveStyle({ color: 'rgb(255, 255, 255)' });
    expect(screen.getByLabelText('Tamaño (px)')).toHaveClass('max-w-16');
    fireEvent.click(edit);
    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de subtítulos'
    });
    expect(
      within(picker).getByRole('button', { name: 'Rueda cromática' })
    ).toBeVisible();
    expect(within(picker).getByLabelText('Brillo')).toBeVisible();
    expect(within(picker).getByText('Colores recientes')).toBeVisible();
    fireEvent.change(
      within(picker).getByRole('textbox', { name: 'Hexadecimal' }),
      {
        target: { value: '#336699' }
      }
    );
    expect(sample).toHaveStyle({ color: 'rgb(51, 102, 153)' });
    expect(screen.getByText('#FFFFFF')).toBeVisible();
    fireEvent.click(within(picker).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(picker).not.toBeInTheDocument());
    expect(sample).toHaveStyle({ color: 'rgb(255, 255, 255)' });
    expect(screen.getByText('#FFFFFF')).toBeVisible();
  });
  it('keeps the subtitle presentation and compact typography controls', async () => {
    setup();
    await open();
    fireEvent.click(screen.getByText('Estilo de subtítulos'));
    const font = await screen.findByRole('button', { name: 'Tipografía' });
    expect(screen.getByLabelText('Tamaño (px)')).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Editar color de subtítulos' })
    ).toBeEnabled();
    for (const name of ['Negrita', 'Cursiva', 'Posición', 'Alineación'])
      expect(screen.queryByLabelText(name)).toBeNull();
    fireEvent.click(font);
    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Seleccionar tipografía: Anton'
      })
    );
    expect(font).toHaveTextContent('Anton');
    expect(
      screen.getByText('Hola', { selector: 'span' }).parentElement
    ).toHaveStyle({
      fontFamily: 'Anton',
      fontWeight: '400',
      fontStyle: 'normal'
    });
  });
  it('offers the three approved modes and only shows the highlight color for karaoke', async () => {
    const { post, onInsert } = setup();
    await open();
    fireEvent.change(screen.getByPlaceholderText(/pegá tu guion/), {
      target: { value: 'Hola mundo' }
    });
    fireEvent.click(screen.getByText('Estilo de subtítulos'));
    const type = await screen.findByLabelText('Tipo de subtítulo');
    expect(type).toHaveValue('CLASSIC');
    expect(
      screen.queryByRole('button', { name: 'Editar color de resaltado' })
    ).toBeNull();
    fireEvent.change(type, { target: { value: 'KARAOKE' } });
    expect(
      screen.getByText('mundo', { selector: '[data-subtitle-highlight]' })
    ).toHaveStyle({ color: '#FACC15' });
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar color de resaltado' })
    );
    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de resaltado'
    });
    fireEvent.change(
      within(picker).getByRole('textbox', { name: 'Hexadecimal' }),
      { target: { value: '#ff0000' } }
    );
    fireEvent.click(within(picker).getByRole('button', { name: 'Confirmar' }));
    expect(
      screen.getByText('mundo', { selector: '[data-subtitle-highlight]' })
    ).toHaveStyle({ color: '#FF0000' });
    fireEvent.change(type, { target: { value: 'WORD_BY_WORD' } });
    expect(
      screen.queryByRole('button', { name: 'Editar color de resaltado' })
    ).toBeNull();
    expect(screen.getByText('mundo', { selector: 'span' })).toBeVisible();
    fireEvent.change(type, { target: { value: 'KARAOKE' } });
    expect(
      screen.getByText('mundo', { selector: '[data-subtitle-highlight]' })
    ).toHaveStyle({ color: '#FF0000' });
    expect(post).not.toHaveBeenCalled();
    expect(onInsert).not.toHaveBeenCalled();
  });
  it('changes an existing subtitle style without regenerating the narration', async () => {
    const composition = createComposition();
    const track: CompositionSubtitleTrack = {
      id: id(73),
      name: 'Subtítulos',
      type: 'SUBTITLE',
      enabled: true,
      style: defaultSubtitleStyle(composition.canvas, composition.safeArea),
      items: [
        {
          id: id(74),
          text: 'Frase manual',
          startMs: 0,
          durationMs: 1000,
          words: []
        }
      ]
    };
    composition.tracks.push(track);
    const { onStyle, post, onInsert } = setup(true, [], [voice], composition);
    await open();
    fireEvent.click(screen.getByText('Estilo de subtítulos'));
    fireEvent.change(await screen.findByLabelText('Tipo de subtítulo'), {
      target: { value: 'KARAOKE' }
    });
    expect(onStyle).toHaveBeenCalledWith(track.id, {
      ...track.style,
      presentation: 'KARAOKE'
    });
    expect(post).not.toHaveBeenCalled();
    expect(onInsert).not.toHaveBeenCalled();
  });
  it('blocks generation without an authorized voice', async () => {
    setup(true, [], []);
    tab('Narración');
    await screen.findByText(/No hay voces/);
    fireEvent.change(screen.getByPlaceholderText(/pegá tu guion/), {
      target: { value: 'Hola' }
    });
    expect(screen.getByText('Generar voz y subtítulos')).toBeDisabled();
  });
  it('chains speech and captions once and retries only placement', async () => {
    const { post, onInsert } = setup();
    post
      .mockResolvedValueOnce({ data: done })
      .mockResolvedValueOnce({ data: subtitles });
    mocks.result
      .mockResolvedValueOnce({
        kind: done.kind,
        audioAssetId: audio.id,
        assetFileId: audio.file.id
      })
      .mockResolvedValueOnce({ kind: subtitles.kind });
    mocks.media.mockResolvedValueOnce(audio);
    onInsert.mockReturnValueOnce('Sin espacio');
    await open();
    const style = screen.getByText('Estilo de subtítulos');
    expect(
      style.compareDocumentPosition(screen.getByLabelText('Pausas')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    fireEvent.click(style);
    fireEvent.change(await screen.findByLabelText('Tipo de subtítulo'), {
      target: { value: 'KARAOKE' }
    });
    fireEvent.change(await screen.findByLabelText('Tamaño (px)'), {
      target: { value: '72' }
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Editar color de subtítulos' })
    );
    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de subtítulos'
    });
    fireEvent.change(
      within(picker).getByRole('textbox', { name: 'Hexadecimal' }),
      {
        target: { value: '#ffcc00' }
      }
    );
    fireEvent.click(within(picker).getByRole('button', { name: 'Confirmar' }));

    fireEvent.click(screen.getByText('Generar voz y subtítulos'));
    await screen.findByText('Sin espacio');
    const toggle = screen.getByRole('checkbox', { name: 'Incluir subtítulos' });
    fireEvent.click(toggle);
    for (const label of ['Estilo de subtítulos', 'Pausas', 'Inicio'])
      expect(screen.queryByText(label)).toBeNull();
    fireEvent.click(toggle);
    expect(screen.queryByLabelText(/Finalidad/)).toBeNull();
    expect(screen.queryByText(/Solo para pruebas privadas/)).toBeNull();
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      input: { purpose: 'PRIVATE_EVALUATION' }
    });
    expect(onInsert).toHaveBeenCalledWith({
      asset: audio,
      at: 'AUTO',
      subtitleStyle: expect.objectContaining({
        presentation: 'KARAOKE',
        textStyle: expect.objectContaining({ fontSize: 72, color: '#FFCC00' })
      }),
      pause: 'AUTO',
      quiet: [],
      subtitles: { kind: subtitles.kind }
    });
    fireEvent.click(screen.getByText('Inicio'));
    fireEvent.change(screen.getByLabelText(/Inicio/), {
      target: { value: 'manual' }
    });
    fireEvent.click(screen.getByText('Reintentar inserción'));
    expect(onInsert).toHaveBeenLastCalledWith(
      expect.objectContaining({
        at: 450,
        subtitleStyle: expect.objectContaining({
          presentation: 'KARAOKE',
          textStyle: expect.objectContaining({ fontSize: 72 })
        })
      })
    );
    expect(post).toHaveBeenCalledTimes(2);
  });
  it('transcribes available audio directly', async () => {
    const { post, onInsert } = setup(true, [audio]);
    post.mockResolvedValueOnce({ data: subtitles });
    mocks.result.mockResolvedValueOnce({ kind: subtitles.kind });
    await open();
    fireEvent.change(screen.getByLabelText(/Origen/), {
      target: { value: audio.id }
    });
    fireEvent.click(screen.getByText('Pausas'));
    fireEvent.change(screen.getByLabelText('Pausas'), {
      target: { value: 'custom' }
    });
    fireEvent.change(screen.getByLabelText('Segundos'), {
      target: { value: '-1' }
    });
    expect(
      screen.getByText('Generar subtítulos').closest('button')
    ).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Segundos'), {
      target: { value: '0,45' }
    });
    fireEvent.click(screen.getByText('Generar subtítulos'));
    await waitFor(() => expect(onInsert).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
    expect(onInsert).toHaveBeenCalledWith(
      expect.objectContaining({ pause: 450 })
    );
    expect(mocks.media).not.toHaveBeenCalled();
  });
  it('keeps the script after cancellation without inserting', async () => {
    const { get, post, onInsert } = setup();
    const pending = {
      id: id(1),
      productionId,
      createdAt,
      status: 'PENDING',
      kind: done.kind
    };
    get.mockResolvedValue({ data: pending });
    post.mockResolvedValueOnce({ data: pending }).mockResolvedValueOnce({
      data: {
        ...pending,
        startedAt: createdAt,
        finishedAt: createdAt,
        status: 'CANCELLED'
      }
    });
    await open();
    fireEvent.click(screen.getByText('Generar voz y subtítulos'));
    const cancel = await screen.findByText('Cancelar generación');
    expect(screen.getByRole('timer')).toHaveTextContent(/^\d+:\d{2}$/);
    fireEvent.click(cancel);
    await screen.findByText('Generación cancelada.');
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByDisplayValue('Hola')).toBeVisible();
    expect(onInsert).not.toHaveBeenCalled();
  });
  it('loads saved results on demand and explicitly reuses speech without captions', async () => {
    const { get, post, onInsert } = setup(true, [audio]);
    post.mockResolvedValueOnce({ data: { ...done, reused: true } });
    mocks.result.mockResolvedValueOnce({
      kind: done.kind,
      audioAssetId: audio.id,
      assetFileId: audio.file.id
    });
    mocks.media.mockResolvedValueOnce(audio);
    await open();
    expect(get).toHaveBeenCalledTimes(1);
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Incluir subtítulos' })
    );
    await chooseSaved(
      get,
      [savedResult('SPEECH_SYNTHESIS', done.resultId)],
      done.resultId
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reutilizar voz' }));
    await waitFor(() =>
      expect(onInsert).toHaveBeenCalledWith({ asset: audio, at: 'AUTO' })
    );
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[1]).toEqual({
      kind: 'SPEECH_SYNTHESIS',
      input: {
        text: 'Hola',
        purpose: 'PRIVATE_EVALUATION',
        voiceProfile: { id: voice.id, version: voice.version }
      },
      reuseResultId: done.resultId
    });
  });

  it('reuses explicitly selected speech and subtitles in order', async () => {
    const { get, post, onInsert } = setup();
    post
      .mockResolvedValueOnce({ data: { ...done, reused: true } })
      .mockResolvedValueOnce({ data: { ...subtitles, reused: true } });
    mocks.result
      .mockResolvedValueOnce({
        kind: done.kind,
        audioAssetId: audio.id,
        assetFileId: audio.file.id
      })
      .mockResolvedValueOnce({ kind: subtitles.kind });
    mocks.media.mockResolvedValueOnce(audio);
    await open();
    const differentFile = { ...audio, file: { ...audio.file, id: id(82) } };
    await chooseSaved(
      get,
      [
        savedResult('SPEECH_SYNTHESIS', done.resultId),
        savedResult('SUBTITLE_GENERATION', subtitles.resultId),
        savedResult('SUBTITLE_GENERATION', id(5), differentFile)
      ],
      done.resultId
    );
    const select = await screen.findByLabelText('Subtítulos guardados');
    expect(within(select).getAllByRole('option')).toHaveLength(2);
    fireEvent.change(select, { target: { value: subtitles.resultId } });
    fireEvent.click(
      screen.getByRole('button', { name: 'Reutilizar voz y subtítulos' })
    );
    await waitFor(() => expect(onInsert).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      reuseResultId: done.resultId
    });
    expect(post.mock.calls[1]?.[1]).toEqual({
      kind: 'SUBTITLE_GENERATION',
      input: { audioAssetId: audio.id, language: 'es', method: 'DTW' },
      reuseResultId: subtitles.resultId
    });
    expect(onInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        asset: audio,
        subtitles: { kind: subtitles.kind }
      })
    );
  });

  it('generates new subtitles only from the explicit mixed action', async () => {
    const { get, post, onInsert } = setup();
    post
      .mockResolvedValueOnce({ data: { ...done, reused: true } })
      .mockResolvedValueOnce({ data: subtitles });
    mocks.result
      .mockResolvedValueOnce({
        kind: done.kind,
        audioAssetId: audio.id,
        assetFileId: audio.file.id
      })
      .mockResolvedValueOnce({ kind: subtitles.kind });
    mocks.media.mockResolvedValueOnce(audio);
    await open();
    await chooseSaved(
      get,
      [savedResult('SPEECH_SYNTHESIS', done.resultId)],
      done.resultId
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reutilizar voz y generar subtítulos'
      })
    );
    await waitFor(() => expect(onInsert).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      reuseResultId: done.resultId
    });
    expect(post.mock.calls[1]?.[1]).toEqual({
      kind: 'SUBTITLE_GENERATION',
      input: { audioAssetId: audio.id, language: 'es', method: 'DTW' }
    });
  });

  it('offers only subtitle results for the selected audio and file', async () => {
    const composition = createComposition();
    const sharedStyle = {
      ...defaultSubtitleStyle(composition.canvas, composition.safeArea),
      presentation: 'KARAOKE' as const,
      highlightColor: '#FF0000'
    };
    composition.tracks.push({
      id: id(73),
      name: 'Subtítulos',
      type: 'SUBTITLE',
      enabled: true,
      style: sharedStyle,
      items: []
    });
    const { get, post, onInsert } = setup(true, [audio], [voice], composition);
    post.mockResolvedValueOnce({ data: { ...subtitles, reused: true } });
    mocks.result.mockResolvedValueOnce({ kind: subtitles.kind });
    await open();
    fireEvent.change(screen.getByLabelText('Origen'), {
      target: { value: audio.id }
    });
    const select = await chooseSaved(
      get,
      [
        savedResult('SPEECH_SYNTHESIS', done.resultId),
        savedResult('SUBTITLE_GENERATION', subtitles.resultId),
        savedResult('SUBTITLE_GENERATION', id(5), { ...audio, id: id(82) }),
        savedResult('SUBTITLE_GENERATION', id(6), {
          ...audio,
          file: { ...audio.file, id: id(83) }
        })
      ],
      subtitles.resultId
    );
    expect(within(select).getAllByRole('option')).toHaveLength(2);
    fireEvent.click(
      screen.getByRole('button', { name: 'Reutilizar subtítulos' })
    );
    await waitFor(() => expect(onInsert).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]?.[1]).toEqual({
      kind: 'SUBTITLE_GENERATION',
      input: { audioAssetId: audio.id, language: 'es', method: 'DTW' },
      reuseResultId: subtitles.resultId
    });
    expect(mocks.media).not.toHaveBeenCalled();
    expect(onInsert).toHaveBeenCalledWith(
      expect.objectContaining({ subtitleStyle: sharedStyle })
    );
  });

  it('keeps the script and never falls back automatically after incompatible speech', async () => {
    const { get, post, onInsert } = setup();
    post.mockResolvedValueOnce({ data: incompatible(done) });
    await open();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Incluir subtítulos' })
    );
    await chooseSaved(
      get,
      [savedResult('SPEECH_SYNTHESIS', done.resultId)],
      done.resultId
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reutilizar voz' }));
    await screen.findByText(/El resultado no es compatible con la solicitud/);
    expect(onInsert).not.toHaveBeenCalled();
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('Hola')).toBeVisible();
    expect(mocks.result).not.toHaveBeenCalled();
    post.mockResolvedValueOnce({
      data: { ...done, id: id(12), resultId: id(13) }
    });
    mocks.result.mockResolvedValueOnce({
      kind: done.kind,
      audioAssetId: audio.id,
      assetFileId: audio.file.id
    });
    mocks.media.mockResolvedValueOnce(audio);
    fireEvent.click(screen.getByRole('button', { name: 'Generar voz' }));
    await waitFor(() => expect(onInsert).toHaveBeenCalledTimes(1));
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]?.[1]).not.toHaveProperty('reuseResultId');
  });

  it('does not generate or insert anything when selected saved subtitles fail after reused speech', async () => {
    const { get, post, onInsert } = setup();
    post
      .mockResolvedValueOnce({ data: { ...done, reused: true } })
      .mockResolvedValueOnce({ data: incompatible(subtitles) });
    mocks.result.mockResolvedValueOnce({
      kind: done.kind,
      audioAssetId: audio.id,
      assetFileId: audio.file.id
    });
    mocks.media.mockResolvedValueOnce(audio);
    await open();
    await chooseSaved(
      get,
      [
        savedResult('SPEECH_SYNTHESIS', done.resultId),
        savedResult('SUBTITLE_GENERATION', subtitles.resultId)
      ],
      done.resultId
    );
    fireEvent.change(await screen.findByLabelText('Subtítulos guardados'), {
      target: { value: subtitles.resultId }
    });
    fireEvent.click(
      screen.getByRole('button', { name: 'Reutilizar voz y subtítulos' })
    );
    await screen.findByText(/El resultado no es compatible con la solicitud/);
    expect(post).toHaveBeenCalledTimes(2);
    expect(onInsert).not.toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Generar subtítulos nuevos' })
    ).toBeEnabled();
    expect(
      screen.getByRole('button', { name: 'Insertar solo voz' })
    ).toBeEnabled();
  });

  it('rejects a response that does not confirm explicit reuse of the chosen result', async () => {
    const { get, post, onInsert } = setup();
    post.mockResolvedValueOnce({ data: done });
    await open();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Incluir subtítulos' })
    );
    await chooseSaved(
      get,
      [savedResult('SPEECH_SYNTHESIS', done.resultId)],
      done.resultId
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reutilizar voz' }));
    await screen.findByText(/No se pudo confirmar la reutilización/);
    expect(post).toHaveBeenCalledTimes(1);
    expect(onInsert).not.toHaveBeenCalled();
    expect(mocks.result).not.toHaveBeenCalled();
  });

  it('finds room for the entire recording and ignores music', () => {
    const doc = createComposition();
    const length = doc.scenes.reduce((sum, s) => sum + s.durationMs, 0);
    expect(firstNarrationGap(doc, length)).toBe(0);
    for (const purpose of ['NARRATION', 'MUSIC'] as const) {
      const next = insertAudioClip(doc, {
        asset: audio,
        projectId,
        productionId,
        trackId: id(90),
        clipId: id(91),
        resourceId: id(92),
        purpose,
        startMs: 500
      });
      if (!next.ok) throw Error(next.message);
      expect(firstNarrationGap(next.composition, 500, 300)).toBe(
        purpose === 'MUSIC' ? 300 : 3500
      );
      expect(firstNarrationGap(next.composition, 500)).toBe(0);
      expect(firstNarrationGap(next.composition, 501)).toBe(
        purpose === 'MUSIC' ? 0 : 3500
      );
      expect(firstNarrationGap(next.composition, length)).toBe(
        purpose === 'MUSIC' ? 0 : null
      );
    }
  });

  it('extends only the last scene after explicit confirmation', () => {
    const doc = createComposition();
    const before = structuredClone(doc);
    const total = doc.scenes.reduce((n, s) => n + s.durationMs, 0);
    const plan = prepareNarrationPlacement(doc, total + 13240, 'AUTO');
    if (typeof plan === 'string' || !('extraMs' in plan))
      throw Error('Expected extension');
    expect(plan.extraMs).toBe(13240);
    const result = prepareNarrationPlacement(doc, total + 13240, 'AUTO', plan);
    if (typeof result === 'string' || !('composition' in result))
      throw Error('Expected composition');
    expect(result.composition.scenes[0]).toEqual(before.scenes[0]);
    expect(result.composition.scenes.at(-1)?.durationMs).toBe(18240);
    expect(doc).toEqual(before);
    doc.scenes[1]!.durationMs += 1000;
    expect(
      prepareNarrationPlacement(doc, total + 13240, 'AUTO', plan)
    ).toMatchObject({ extraMs: 12240 });
  });
  it('preserves fixed starts and never offers extension for an overlap', () => {
    const doc = createComposition();
    const total = doc.scenes.reduce((n, s) => n + s.durationMs, 0);
    const result = insertAudioClip(doc, {
      asset: audio,
      projectId,
      productionId,
      trackId: id(90),
      clipId: id(91),
      resourceId: id(92),
      purpose: 'NARRATION',
      startMs: 500
    });
    if (!result.ok) throw Error(result.message);
    expect(prepareNarrationPlacement(result.composition, total, 500)).toMatch(
      /otra voz/
    );
    expect(
      prepareNarrationPlacement(result.composition, total, 'AUTO')
    ).toMatchObject({ startMs: 3500, extraMs: 3500 });
    expect(prepareNarrationPlacement(doc, total, 500)).toMatchObject({
      startMs: 500,
      extraMs: 500
    });
    expect(prepareNarrationPlacement(doc, total, 0)).toMatchObject({
      composition: doc,
      startMs: 0
    });
  });
  it('reuses both results when accepting a duration change', async () => {
    const { post, onInsert } = setup(true, [audio]);
    post.mockResolvedValueOnce({ data: subtitles });
    mocks.result.mockResolvedValueOnce({ kind: subtitles.kind });
    const extension = {
      durationMs: 3000,
      extraMs: 1240,
      totalMs: 1760,
      startMs: 0,
      sceneId: id(71)
    };
    onInsert.mockReturnValueOnce(extension);
    await open();
    fireEvent.change(screen.getByLabelText(/Origen/), {
      target: { value: audio.id }
    });
    fireEvent.click(screen.getByText('Generar subtítulos'));
    const accept = await screen.findByText('Ampliar e insertar');
    expect(screen.getByText(/última escena en/)).toHaveTextContent('1,24 s');
    fireEvent.click(accept);
    expect(onInsert).toHaveBeenLastCalledWith({
      asset: audio,
      pause: 'AUTO',
      quiet: [],
      subtitles: { kind: subtitles.kind },
      at: 'AUTO',
      extension
    });
    expect(post).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Ampliar e insertar')).toBeNull();
  });
});
