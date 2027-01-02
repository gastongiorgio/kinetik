import { NotificationProvider } from '@/components/ui/notification-toast';

import { useReducer, type ComponentProps } from 'react';

import type {
  CompositionShapeElement,
  CompositionDocument,
  MediaAsset,
  StaticCompositionDocument
} from '@kinetik/contracts';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  createEditorState,
  editorReducer
} from '@/features/productions/editor-state';

import * as editorState from '@/features/productions/editor-state';
import { EditorWorkspace } from '@/features/productions/editor/editor-workspace';

import { mockMedia } from './mock-composition-video';
import * as audioMixer from '@/features/productions/editor/composition-audio-mixer';
import * as audioController from '@/features/productions/editor/composition-audio-controller';

import { EDITOR_MEDIA_DRAG_TYPE } from '@/features/productions/editor/editor-media-drag';

import { apiClient } from '@/lib/api/client';
import { getMediaAssetContentUrl } from '@/lib/api/resources';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

const productionId = id(1);
const projectId = id(2);
const firstPageId = id(3);
const secondPageId = id(4);
const shapeId = id(5);
const hiddenShapeId = id(6);
const imageElementId = id(7);
const imageResourceId = id(8);
const textElementId = id(9);

const date = '2026-12-09T12:00:00.000Z';

const checksum = 'a'.repeat(64);

const shape: CompositionShapeElement = {
  id: shapeId,
  name: 'Rectángulo',
  type: 'SHAPE',
  transform: {
    x: 108,
    y: 135,
    width: 216,
    height: 270,
    rotation: 15
  },
  visible: true,
  opacity: 0.75,
  properties: {
    shape: 'RECTANGLE',
    fillColor: '#336699',
    stroke: null,
    cornerRadius: 0
  }
};

const imageAsset: MediaAsset = {
  id: id(10),
  name: 'Fotografía del producto',
  description: null,
  scope: {
    type: 'GLOBAL'
  },
  originType: 'IMPORTED',
  licenseInfo: null,
  createdAt: date,
  updatedAt: date,
  file: {
    id: id(11),
    originalFileName: 'producto.png',
    sizeBytes: 1024,
    checksum,
    availability: 'AVAILABLE',
    createdAt: date,
    metadata: {
      mediaType: 'IMAGE',
      format: 'PNG',
      width: 640,
      height: 480,
      hasAlpha: false
    }
  }
};

const audioAsset: MediaAsset = {
  ...imageAsset,
  id: id(12),
  name: 'Narración comercial',
  scope: {
    type: 'PROJECT',
    projectId
  },
  file: {
    ...imageAsset.file,
    id: id(13),
    originalFileName: 'narracion.wav',
    metadata: {
      mediaType: 'AUDIO',
      format: 'WAV',
      durationMs: 5000,
      audioCodec: 'pcm_s16le',
      sampleRate: 44100,
      channels: 1
    }
  }
};

const videoAsset: MediaAsset = {
  ...imageAsset,
  id: id(14),
  name: 'Video exclusivo',
  scope: {
    type: 'PRODUCTION',
    projectId,
    productionId
  },
  file: {
    ...imageAsset.file,
    id: id(15),
    originalFileName: 'video.mp4',
    metadata: {
      mediaType: 'VIDEO',
      format: 'MP4',
      width: 1080,
      height: 1920,
      durationMs: 5000,
      videoCodec: 'h264',
      audioCodec: null
    }
  }
};

function createComposition(): StaticCompositionDocument {
  const composition = createInitialComposition(
    {
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    },
    () => firstPageId
  );

  if (composition.mode !== 'STATIC') {
    throw new Error('Expected static composition');
  }

  return {
    ...composition,

    resources: [
      {
        id: imageResourceId,
        assetFileId: imageAsset.file.id,
        name: imageAsset.name,
        checksum,
        mediaType: 'IMAGE'
      }
    ],

    pages: [
      {
        id: firstPageId,
        name: 'Página 1',
        layers: [
          {
            element: structuredClone(shape)
          },
          {
            element: {
              ...structuredClone(shape),
              id: hiddenShapeId,
              name: 'Forma oculta',
              visible: false
            }
          },
          {
            element: {
              id: imageElementId,
              name: 'Imagen de producto',
              type: 'IMAGE',
              transform: {
                x: 0,
                y: 400,
                width: 400,
                height: 300,
                rotation: 0
              },
              visible: true,
              opacity: 1,
              properties: {
                resourceId: imageResourceId,
                fit: 'CONTAIN'
              }
            }
          },
          {
            element: {
              id: textElementId,
              name: 'Título',
              type: 'TEXT',
              transform: {
                x: 0,
                y: 0,
                width: 400,
                height: 100,
                rotation: 0
              },
              visible: true,
              opacity: 1,
              properties: {
                text: 'Aprendé a organizar tus finanzas',
                fontFamily: 'Arial',
                fontSize: 48,
                fontWeight: 600,
                fontStyle: 'NORMAL',
                color: '#123456',
                alignment: 'CENTER',
                verticalAlignment: 'MIDDLE',
                lineHeight: 1.2,
                letterSpacing: 0
              }
            }
          }
        ]
      },
      {
        id: secondPageId,
        name: 'Página 2',
        layers: []
      }
    ]
  };
}

type WorkspaceSave = NonNullable<
  ComponentProps<typeof EditorWorkspace>['save']
>;

function WorkspaceHarness({
  composition,
  canEdit = true,
  save
}: {
  composition: CompositionDocument;
  canEdit?: boolean;
  save?: WorkspaceSave;
}) {
  const [state, dispatch] = useReducer(editorReducer, composition, (document) =>
    createEditorState(productionId, document, 1)
  );

  return (
    <NotificationProvider>
      <EditorWorkspace
        state={state}
        projectId={projectId}
        canEdit={canEdit}
        dispatch={dispatch}
        {...(save ? { save } : {})}
      />
    </NotificationProvider>
  );
}

describe('EditorWorkspace', () => {
  let queryClient: QueryClient;
  let restoreFontSet: (() => void) | undefined;
  let storedAssets: MediaAsset[];
  let workspaceAssetIds: string[];

  const selectionEndpoint = `/productions/${productionId}/resources`;

  function mockWorkspaceAssets(
    assets: MediaAsset[],
    selectedIds = assets.map((asset) => asset.id)
  ) {
    storedAssets = [...assets];
    workspaceAssetIds = [...selectedIds];

    vi.mocked(apiClient.get).mockImplementation(async (url) => {
      if (url === '/assets') {
        return { data: storedAssets };
      }

      if (url === selectionEndpoint) {
        return {
          data: { assetIds: workspaceAssetIds }
        };
      }

      if (url === '/assets/capabilities') {
        return {
          data: { maxImportBytes: 1_048_576 }
        };
      }

      throw new Error(`Unexpected request: ${url}`);
    });
  }

  beforeEach(() => {
    localStorage.removeItem('kinetik.editor.guidesVisible.v1');
    localStorage.removeItem('kinetik.editor.rulersVisible.v1');
    localStorage.removeItem('kinetik.editor.snappingEnabled.v1');
    localStorage.removeItem('kinetik.editor.timelineCollapsed.v1');
    localStorage.removeItem('kinetik.editor.safeAreaShading.v1');
    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0
        }
      }
    });

    vi.spyOn(apiClient, 'get');

    mockWorkspaceAssets([imageAsset, audioAsset, videoAsset]);

    vi.spyOn(apiClient, 'post').mockImplementation(async (url, input) => {
      if (url !== selectionEndpoint) {
        throw new Error(`Unexpected request: ${url}`);
      }

      const data = input as { assetIds: string[] };

      workspaceAssetIds = [
        ...new Set([...workspaceAssetIds, ...data.assetIds])
      ];

      return {
        data: { assetIds: workspaceAssetIds }
      };
    });

    vi.spyOn(apiClient, 'delete').mockImplementation(async (url) => {
      if (!url.startsWith(`${selectionEndpoint}/`)) {
        throw new Error(`Unexpected request: ${url}`);
      }

      const assetId = url.slice(selectionEndpoint.length + 1);

      workspaceAssetIds = workspaceAssetIds.filter((id) => id !== assetId);

      return {
        data: { assetIds: workspaceAssetIds }
      };
    });
  });

  afterEach(() => {
    cleanup();

    localStorage.removeItem('kinetik.editor.guidesVisible.v1');
    localStorage.removeItem('kinetik.editor.rulersVisible.v1');
    localStorage.removeItem('kinetik.editor.snappingEnabled.v1');
    localStorage.removeItem('kinetik.editor.timelineCollapsed.v1');
    localStorage.removeItem('kinetik.editor.safeAreaShading.v1');
    restoreFontSet?.();
    restoreFontSet = undefined;
    queryClient.clear();
    vi.restoreAllMocks();
  });

  function renderWorkspace(
    composition: CompositionDocument = createComposition(),
    canEdit = true
  ) {
    return render(
      <QueryClientProvider client={queryClient}>
        <WorkspaceHarness composition={composition} canEdit={canEdit} />
      </QueryClientProvider>
    );
  }

  function mockNativeFullscreen() {
    const originalRequest = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'requestFullscreen'
    );

    const originalElement = Object.getOwnPropertyDescriptor(
      document,
      'fullscreenElement'
    );

    const originalExit = Object.getOwnPropertyDescriptor(
      document,
      'exitFullscreen'
    );

    let fullscreenElement: Element | null = null;

    function changeFullscreen(element: Element | null) {
      fullscreenElement = element;

      document.dispatchEvent(new Event('fullscreenchange'));
    }

    const requestFullscreen = vi.fn(function (this: HTMLElement) {
      changeFullscreen(this);

      return Promise.resolve();
    });

    const exitFullscreen = vi.fn(() => {
      changeFullscreen(null);

      return Promise.resolve();
    });

    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreen
    });

    Object.defineProperty(document, 'fullscreenElement', {
      configurable: true,
      get: () => fullscreenElement
    });

    Object.defineProperty(document, 'exitFullscreen', {
      configurable: true,
      value: exitFullscreen
    });

    function restoreProperty(
      target: object,
      key: string,
      descriptor: PropertyDescriptor | undefined
    ) {
      if (descriptor) {
        Object.defineProperty(target, key, descriptor);
      } else {
        Reflect.deleteProperty(target, key);
      }
    }

    return {
      requestFullscreen,
      exitFullscreen,

      externalExit: () => changeFullscreen(null),

      restore: () => {
        restoreProperty(
          HTMLElement.prototype,
          'requestFullscreen',
          originalRequest
        );

        restoreProperty(document, 'fullscreenElement', originalElement);

        restoreProperty(document, 'exitFullscreen', originalExit);
      }
    };
  }

  it('renders static compositions in fullscreen and navigates pages', () => {
    const native = mockNativeFullscreen();

    try {
      renderWorkspace();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Pantalla completa'
        })
      );

      const fullscreen = screen.getByRole('region', {
        name: 'Pantalla completa'
      });

      expect(document.fullscreenElement).toBe(fullscreen.parentElement);

      expect(within(fullscreen).getByText('1 / 2')).toBeVisible();

      expect(
        within(fullscreen).queryByTestId('safe-area-guides')
      ).not.toBeInTheDocument();

      expect(
        within(fullscreen).queryByTestId('canvas-rulers')
      ).not.toBeInTheDocument();

      expect(
        within(fullscreen).getByRole('button', {
          name: 'Página anterior'
        })
      ).toBeDisabled();

      fireEvent.click(
        within(fullscreen).getByRole('button', {
          name: 'Página siguiente'
        })
      );

      expect(within(fullscreen).getByText('2 / 2')).toBeVisible();

      expect(
        within(fullscreen).getByRole('button', {
          name: 'Página siguiente'
        })
      ).toBeDisabled();

      fireEvent.click(
        within(fullscreen).getByRole('button', {
          name: 'Página anterior'
        })
      );

      expect(within(fullscreen).getByText('1 / 2')).toBeVisible();

      act(() => {
        native.externalExit();
      });

      expect(
        screen.queryByRole('region', {
          name: 'Pantalla completa'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Pantalla completa'
        })
      ).toBeEnabled();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      cleanup();
      native.restore();
    }
  });

  it('preserves the editor when fullscreen is rejected', async () => {
    const native = mockNativeFullscreen();

    native.requestFullscreen.mockRejectedValueOnce(
      new Error('Fullscreen denied.')
    );

    try {
      renderWorkspace();

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Pantalla completa'
        })
      );

      await waitFor(() => {
        expect(
          screen.getByText('No se pudo abrir la pantalla completa.')
        ).toBeInTheDocument();
      });

      expect(document.fullscreenElement).toBeNull();

      expect(
        screen.queryByRole('region', {
          name: 'Pantalla completa'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Pantalla completa'
        })
      ).toBeEnabled();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      cleanup();
      native.restore();
    }
  });

  describe('composition playback integration', () => {
    let nowMs: number;
    let nextFrameId: number;
    let frames: Map<number, FrameRequestCallback>;

    beforeEach(() => {
      nowMs = 0;
      nextFrameId = 0;
      frames = new Map();

      vi.spyOn(performance, 'now').mockImplementation(() => nowMs);

      vi.stubGlobal(
        'requestAnimationFrame',
        vi.fn((callback: FrameRequestCallback) => {
          const frameId = ++nextFrameId;

          frames.set(frameId, callback);

          return frameId;
        })
      );

      vi.stubGlobal(
        'cancelAnimationFrame',
        vi.fn((frameId: number) => {
          frames.delete(frameId);
        })
      );
    });

    afterEach(() => {
      cleanup();
      vi.unstubAllGlobals();
    });

    function advancePlaybackClock(elapsedMs: number) {
      act(() => {
        nowMs += elapsedMs;

        const scheduled = [...frames.values()];

        frames.clear();

        for (const callback of scheduled) {
          callback(nowMs);
        }
      });
    }

    function getPlaybackPosition() {
      return screen.getByTestId('playback-position');
    }

    function getPlaybackButton(name: string) {
      return screen.getByRole('button', { name });
    }

    function getPreviewElementIds() {
      const preview = screen.queryByRole('region', {
        name: 'Previsualización de la composición'
      });

      if (preview) {
        return Array.from(
          preview.querySelectorAll('[data-composition-preview-element]'),
          (element) => element.getAttribute('data-composition-preview-element')
        );
      }

      const canvas = screen.getByTestId('composition-content-clip');

      return Array.from(
        canvas.querySelectorAll('[data-editor-element-selection]'),
        (element) => element.getAttribute('data-editor-element-selection')
      );
    }

    function createVideoPlaybackComposition() {
      const composition = createLayerTimelineComposition();

      const resourceId = id(190);

      composition.resources.push({
        id: resourceId,
        assetFileId: videoAsset.file.id,
        name: videoAsset.name,
        checksum: videoAsset.file.checksum,
        mediaType: 'VIDEO',
        durationMs: 5000
      });

      composition.scenes[0].layers.push({
        startMs: 0,
        durationMs: 3000,
        element: {
          id: id(192),
          name: 'Video de prueba',
          type: 'VIDEO',
          transform: structuredClone(shape.transform),
          visible: true,
          opacity: 1,
          properties: {
            resourceId,
            fit: 'COVER',
            sourceStartMs: 500,
            audioGain: 1
          }
        }
      });

      return composition;
    }

    async function findCompositionVideo(container: HTMLElement) {
      return waitFor(() => {
        const video = container.querySelector('video');

        if (!video) {
          throw new Error('Expected a composition video.');
        }

        return video;
      });
    }

    it('synchronizes video playback in the editable canvas', async () => {
      renderWorkspace(createVideoPlaybackComposition());

      const canvas = screen.getByTestId('composition-content-clip');

      const video = await findCompositionVideo(canvas);

      const media = mockMedia(video);

      media.loadMetadata();

      expect(media.seek).toHaveBeenLastCalledWith(0.5);

      expect(media.play).not.toHaveBeenCalled();

      await act(async () => {
        fireEvent.click(getPlaybackButton('Reproducir'));
      });

      expect(media.play).toHaveBeenCalledTimes(1);

      expect(canvas.querySelector('video')).toBe(video);

      advancePlaybackClock(1500);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

      expect(media.seek).toHaveBeenLastCalledWith(2);

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(media.pause).toHaveBeenCalledTimes(1);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

      expect(canvas.querySelector('video')).toBe(video);

      await act(async () => {
        fireEvent.click(getPlaybackButton('Reproducir'));
      });

      advancePlaybackClock(1600);

      expect(getPlaybackPosition()).toHaveTextContent('00:03.1');

      expect(canvas.querySelector('video')).toBeNull();

      expect(media.pause).toHaveBeenCalledTimes(2);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('pauses composition video when the editor becomes hidden', async () => {
      const visibility = vi
        .spyOn(document, 'visibilityState', 'get')
        .mockReturnValue('visible');

      renderWorkspace(createVideoPlaybackComposition());

      const canvas = screen.getByTestId('composition-content-clip');

      const video = await findCompositionVideo(canvas);
      const media = mockMedia(video);

      media.loadMetadata();

      await act(async () => {
        fireEvent.click(getPlaybackButton('Reproducir'));
      });

      expect(media.play).toHaveBeenCalledTimes(1);

      advancePlaybackClock(1500);

      nowMs += 100;

      visibility.mockReturnValue('hidden');

      fireEvent(document, new Event('visibilitychange'));

      expect(getPlaybackPosition()).toHaveTextContent('00:01.6');

      expect(media.pause).toHaveBeenCalledTimes(1);
      expect(media.state.paused).toBe(true);
      expect(media.seek).toHaveBeenLastCalledWith(2.1);
      expect(getPlaybackButton('Reproducir')).toBeVisible();

      advancePlaybackClock(5000);

      visibility.mockReturnValue('visible');

      fireEvent(document, new Event('visibilitychange'));

      expect(getPlaybackPosition()).toHaveTextContent('00:01.6');

      expect(media.play).toHaveBeenCalledTimes(1);
      expect(media.state.paused).toBe(true);
      expect(canvas.querySelector('video')).toBe(video);

      await act(async () => {
        fireEvent.click(getPlaybackButton('Reproducir'));
      });

      advancePlaybackClock(200);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.8');

      expect(media.play).toHaveBeenCalledTimes(2);
      expect(media.state.paused).toBe(false);
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('synchronizes video and its original audio between the editor and fullscreen', async () => {
      const native = mockNativeFullscreen();
      const connections = Array.from({ length: 3 }, () => ({
        setGain: vi.fn(() => true),
        dispose: vi.fn()
      }));
      const mixer = {
        resume: vi.fn(async () => true),
        isRunning: vi.fn(() => true),
        connect: vi
          .fn()
          .mockReturnValueOnce(connections[0])
          .mockReturnValueOnce(connections[1])
          .mockReturnValueOnce(connections[2]),
        dispose: vi.fn(async () => true)
      };
      const createMixer = vi
        .spyOn(audioMixer, 'createCompositionAudioMixer')
        .mockReturnValue(mixer);
      const createController = vi.spyOn(
        audioController,
        'createCompositionAudioController'
      );

      try {
        if (videoAsset.file.metadata.mediaType !== 'VIDEO') {
          throw new Error('Expected video metadata.');
        }

        mockWorkspaceAssets([
          imageAsset,
          audioAsset,
          {
            ...videoAsset,
            file: {
              ...videoAsset.file,
              metadata: { ...videoAsset.file.metadata, audioCodec: 'aac' }
            }
          }
        ]);

        renderWorkspace(createVideoPlaybackComposition());

        const editorVideo = await findCompositionVideo(
          screen.getByTestId('composition-content-clip')
        );

        const editorMedia = mockMedia(editorVideo);

        editorMedia.loadMetadata();

        expect(editorVideo.muted).toBe(true);
        expect(mixer.resume).not.toHaveBeenCalled();
        expect(mixer.connect).not.toHaveBeenCalled();

        await act(async () => {
          fireEvent.click(getPlaybackButton('Reproducir'));
        });

        expect(mixer.resume).toHaveBeenCalledTimes(1);
        expect(createController).toHaveBeenCalledWith(
          mixer,
          expect.objectContaining({ onFailure: expect.any(Function) })
        );
        expect(mixer.connect).toHaveBeenCalledExactlyOnceWith(editorVideo);
        expect(connections[0].setGain).toHaveBeenLastCalledWith(1);
        expect(editorVideo.muted).toBe(false);

        advancePlaybackClock(1500);

        expect(editorMedia.seek).toHaveBeenLastCalledWith(2);

        fireEvent.click(getPlaybackButton('Pantalla completa'));

        expect(editorMedia.pause).toHaveBeenCalledTimes(1);
        expect(editorVideo.muted).toBe(true);
        expect(editorVideo).not.toHaveAttribute('src');
        expect(editorMedia.load).toHaveBeenCalledTimes(1);
        expect(connections[0].dispose).toHaveBeenCalledTimes(1);

        const fullscreen = screen.getByRole('region', {
          name: 'Pantalla completa'
        });

        const fullscreenVideo = await findCompositionVideo(fullscreen);

        expect(fullscreenVideo).not.toBe(editorVideo);

        const fullscreenMedia = mockMedia(fullscreenVideo);

        await act(async () => {
          fullscreenMedia.loadMetadata();
        });

        expect(fullscreenMedia.seek).toHaveBeenLastCalledWith(2);
        expect(fullscreenMedia.play).toHaveBeenCalledTimes(1);
        expect(mixer.connect).toHaveBeenNthCalledWith(2, fullscreenVideo);
        expect(fullscreenVideo.muted).toBe(false);
        expect(connections[1].setGain).toHaveBeenLastCalledWith(1);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

        advancePlaybackClock(500);

        expect(fullscreenMedia.seek).toHaveBeenLastCalledWith(2.5);

        fireEvent.click(
          within(fullscreen).getByRole('button', {
            name: 'Salir de pantalla completa'
          })
        );

        expect(fullscreenMedia.pause).toHaveBeenCalledTimes(1);
        expect(fullscreenVideo.muted).toBe(true);
        expect(fullscreenVideo).not.toHaveAttribute('src');
        expect(fullscreenMedia.load).toHaveBeenCalledTimes(1);
        expect(connections[1].dispose).toHaveBeenCalledTimes(1);

        const restoredVideo = await findCompositionVideo(
          screen.getByTestId('composition-content-clip')
        );

        const restoredMedia = mockMedia(restoredVideo);

        await act(async () => {
          restoredMedia.loadMetadata();
        });

        expect(restoredMedia.seek).toHaveBeenLastCalledWith(2.5);
        expect(restoredMedia.play).toHaveBeenCalledTimes(1);
        expect(mixer.connect).toHaveBeenNthCalledWith(3, restoredVideo);
        expect(restoredVideo.muted).toBe(false);
        expect(connections[2].setGain).toHaveBeenLastCalledWith(1);
        expect(createMixer).toHaveBeenCalledTimes(1);
        expect(createController).toHaveBeenCalledTimes(1);
        expect(mixer.resume).toHaveBeenCalledTimes(1);
        expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

        fireEvent.click(getPlaybackButton('Pausar'));

        expect(restoredMedia.pause).toHaveBeenCalledTimes(1);
        expect(restoredVideo.muted).toBe(true);
        expect(connections[2].setGain).toHaveBeenLastCalledWith(0);
        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }

      expect(connections[2].dispose).toHaveBeenCalledTimes(1);
      expect(mixer.dispose).toHaveBeenCalledTimes(1);
    });

    it('keeps audio tracks synchronized across editor and fullscreen playback', async () => {
      const native = mockNativeFullscreen();
      const mixer = {
        resume: vi.fn(async () => true),
        isRunning: vi.fn(() => true),
        connect: vi.fn(() => null),
        dispose: vi.fn(async () => true)
      };
      const controller = {
        update: vi.fn(),
        dispose: vi.fn()
      };
      const createMixer = vi
        .spyOn(audioMixer, 'createCompositionAudioMixer')
        .mockReturnValue(mixer);
      const createController = vi
        .spyOn(audioController, 'createCompositionAudioController')
        .mockReturnValue(controller);

      const composition = createLayerTimelineComposition();
      const resourceId = id(193);
      const clipResourceId = resourceId.toUpperCase();
      const firstClipId = id(194);
      const secondClipId = id(195);
      const lastClipId = id(196);

      composition.resources.push({
        id: resourceId,
        assetFileId: audioAsset.file.id,
        name: audioAsset.name,
        checksum: audioAsset.file.checksum,
        mediaType: 'AUDIO',
        durationMs: 5000
      });

      composition.tracks.push(
        {
          id: id(197),
          name: 'Música',
          type: 'AUDIO',
          purpose: 'MUSIC',
          enabled: true,
          items: [
            {
              id: firstClipId,
              resourceId: clipResourceId,
              startMs: 0,
              durationMs: 5000,
              sourceStartMs: 0,
              gain: 0.5
            },
            {
              id: lastClipId,
              resourceId: clipResourceId,
              startMs: 5000,
              durationMs: 5000,
              sourceStartMs: 0,
              gain: 1
            }
          ]
        },
        {
          id: id(198),
          name: 'Narración',
          type: 'AUDIO',
          purpose: 'NARRATION',
          enabled: true,
          items: [
            {
              id: secondClipId,
              resourceId: clipResourceId,
              startMs: 1000,
              durationMs: 3000,
              sourceStartMs: 500,
              gain: 2
            }
          ]
        }
      );

      const sources = new Map([
        [clipResourceId, getMediaAssetContentUrl(audioAsset.id)]
      ]);

      function target(sourceTimeMs: number, gain: number, isPlaying = true) {
        return { resourceId: clipResourceId, sourceTimeMs, gain, isPlaying };
      }

      try {
        renderWorkspace(composition);
        await screen.findByText(imageAsset.name);

        expect(mixer.resume).not.toHaveBeenCalled();
        expect(controller.update).not.toHaveBeenCalled();

        fireEvent.click(getPlaybackButton('Reproducir'));

        expect(mixer.resume).toHaveBeenCalledTimes(1);
        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([[firstClipId, target(0, 0.5)]]),
          sources
        );

        advancePlaybackClock(2000);

        const simultaneous = new Map([
          [firstClipId, target(2000, 0.5)],
          [secondClipId, target(1500, 2)]
        ]);

        expect(controller.update).toHaveBeenLastCalledWith(
          simultaneous,
          sources
        );

        fireEvent.click(getPlaybackButton('Pantalla completa'));

        expect(controller.update).toHaveBeenLastCalledWith(
          simultaneous,
          sources
        );
        expect(createMixer).toHaveBeenCalledTimes(1);
        expect(createController).toHaveBeenCalledTimes(1);
        expect(controller.dispose).not.toHaveBeenCalled();

        const fullscreen = screen.getByRole('region', {
          name: 'Pantalla completa'
        });

        fireEvent.click(
          within(fullscreen).getByRole('button', { name: 'Pausar' })
        );

        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([
            [firstClipId, target(2000, 0.5, false)],
            [secondClipId, target(1500, 2, false)]
          ]),
          sources
        );

        fireEvent.click(
          within(fullscreen).getByRole('button', { name: 'Reproducir' })
        );

        const visibility = vi
          .spyOn(document, 'visibilityState', 'get')
          .mockReturnValue('hidden');

        fireEvent(document, new Event('visibilitychange'));

        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([
            [firstClipId, target(2000, 0.5, false)],
            [secondClipId, target(1500, 2, false)]
          ]),
          sources
        );

        advancePlaybackClock(1000);

        visibility.mockReturnValue('visible');

        fireEvent(document, new Event('visibilitychange'));

        expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([
            [firstClipId, target(2000, 0.5, false)],
            [secondClipId, target(1500, 2, false)]
          ]),
          sources
        );

        fireEvent.click(
          within(fullscreen).getByRole('button', { name: 'Reproducir' })
        );

        visibility.mockRestore();

        advancePlaybackClock(3000);

        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([[lastClipId, target(0, 1)]]),
          sources
        );

        fireEvent.click(
          within(fullscreen).getByRole('button', {
            name: 'Salir de pantalla completa'
          })
        );

        expect(createController).toHaveBeenCalledTimes(1);
        expect(controller.dispose).not.toHaveBeenCalled();

        advancePlaybackClock(5000);

        expect(getPlaybackPosition()).toHaveTextContent('00:10.0');
        expect(controller.update).toHaveBeenLastCalledWith(
          new Map(),
          new Map()
        );

        fireEvent.click(getPlaybackButton('Ir al inicio'));

        expect(controller.update).toHaveBeenLastCalledWith(
          new Map([[firstClipId, target(0, 0.5, false)]]),
          sources
        );

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }

      expect(controller.dispose).toHaveBeenCalledTimes(1);
      expect(mixer.dispose).toHaveBeenCalledTimes(1);
    });

    it('synchronizes subtitles during playback, pause and fullscreen', () => {
      const native = mockNativeFullscreen();

      try {
        renderWorkspace(createSubtitleWorkspaceComposition());

        const getCanvas = () =>
          within(screen.getByTestId('composition-content-clip'));

        expect(getCanvas().queryByText('Hola a todos')).not.toBeInTheDocument();

        fireEvent.click(getPlaybackButton('Reproducir'));

        advancePlaybackClock(1000);

        expect(getCanvas().getByText('Hola a todos')).toBeVisible();

        fireEvent.click(getPlaybackButton('Pausar'));

        advancePlaybackClock(1000);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
        expect(getCanvas().getByText('Hola a todos')).toBeVisible();

        fireEvent.click(getPlaybackButton('Pantalla completa'));

        const fullscreen = screen.getByRole('region', {
          name: 'Previsualización de la composición'
        });

        expect(within(fullscreen).getByText('Hola a todos')).toBeVisible();

        fireEvent.click(getPlaybackButton('Reproducir'));

        advancePlaybackClock(2000);

        expect(
          within(fullscreen).queryByText('Hola a todos')
        ).not.toBeInTheDocument();

        advancePlaybackClock(1000);

        expect(
          within(fullscreen).getByText('Bienvenidos a Kinetik')
        ).toBeVisible();

        fireEvent.click(getPlaybackButton('Pausar'));

        act(() => native.externalExit());

        expect(getPlaybackPosition()).toHaveTextContent('00:04.0');

        expect(getCanvas().getByText('Bienvenidos a Kinetik')).toBeVisible();

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('keeps the new subtitle position when seeking to another phrase without editing its text', () => {
      const doc = createSubtitleWorkspaceComposition();
      renderWorkspace(doc);
      fireEvent.click(getPlaybackButton('Escena 2'));
      const clip = screen.getByTestId('composition-content-clip');
      const btn = within(clip).getByRole('button', {
        name: 'Mover subtítulos'
      });
      vi.spyOn(btn.parentElement!, 'getBoundingClientRect').mockReturnValue({
        width: doc.canvas.width,
        height: doc.canvas.height
      } as DOMRect);
      elementPointer(btn, 'pointerdown', 150, 200);
      elementPointer(btn, 'pointermove', 165, 100);
      elementPointer(btn, 'pointerup', 165, 100);
      expect(screen.getByText('Cambios sin guardar')).toBeVisible();
      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });
      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
        left: 100
      } as DOMRect);
      elementPointer(slider, 'pointerdown', 140, 10);
      elementPointer(slider, 'pointerup', 140, 10);
      const block = within(clip)
        .getByText('Hola a todos')
        .closest<HTMLElement>('[data-composition-subtitle-block-id]')!;
      expect(parseFloat(block.style.top)).toBeCloseTo(
        (1400 / doc.canvas.height) * 100
      );
      expect(parseFloat(block.style.left)).toBeCloseTo(
        (105 / doc.canvas.width) * 100
      );
      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
    });
    it('renders subtitles at the selected scene start and during temporal seeking', () => {
      renderWorkspace(createSubtitleWorkspaceComposition());

      const canvas = within(screen.getByTestId('composition-content-clip'));

      fireEvent.click(getPlaybackButton('Escena 2'));

      expect(canvas.getByText('Bienvenidos a Kinetik')).toBeVisible();

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
        left: 100
      } as DOMRect);

      elementPointer(slider, 'pointerdown', 140, 10);
      elementPointer(slider, 'pointerup', 140, 10);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
      expect(canvas.getByText('Hola a todos')).toBeVisible();

      expect(
        canvas.queryByText('Bienvenidos a Kinetik')
      ).not.toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('excludes disabled subtitle tracks from the composition canvas', () => {
      renderWorkspace(createSubtitleWorkspaceComposition(false));

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      const canvas = within(screen.getByTestId('composition-content-clip'));

      expect(canvas.queryByText('Hola a todos')).not.toBeInTheDocument();

      const timeline = screen.getByRole('group', {
        name: 'Pistas de subtítulos'
      });

      expect(within(timeline).getByText('Hola a todos')).toBeInTheDocument();
    });

    it('centers playback controls above the scrollable timeline', () => {
      renderWorkspace(createLayerTimelineComposition());

      const controls = screen.getByRole('group', {
        name: 'Controles de reproducción'
      });

      const viewport = screen.getByRole('group', {
        name: 'Lista de escenas'
      });

      expect(controls.parentElement).toBe(viewport.parentElement);

      expect(viewport).not.toContainElement(controls);

      expect(controls).toHaveClass('grid-cols-[1fr_auto_1fr]', 'shrink-0');

      expect(
        controls.compareDocumentPosition(viewport) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      expect(screen.getByTestId('playback-duration')).toHaveTextContent(
        '00:10.0'
      );

      expect(getPlaybackButton('Ir al inicio')).toBeDisabled();
      expect(getPlaybackButton('Reproducir')).toBeEnabled();
    });

    it('collapses the timeline while keeping a single playback control group', () => {
      renderWorkspace(createLayerTimelineComposition());

      const viewport = screen.getByRole('group', {
        name: 'Lista de escenas'
      });

      const controls = screen.getByRole('group', {
        name: 'Controles de reproducción'
      });

      const toggle = getPlaybackButton('Ocultar línea temporal');

      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(viewport).toBeVisible();

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(toggle).toHaveAccessibleName('Mostrar línea temporal');
      expect(viewport).not.toBeVisible();

      expect(
        screen.queryByRole('group', {
          name: 'Lista de escenas'
        })
      ).not.toBeInTheDocument();

      expect(controls).toBeVisible();

      expect(
        screen.getAllByRole('group', {
          name: 'Controles de reproducción'
        })
      ).toHaveLength(1);

      expect(getPlaybackButton('Reproducir')).toBeEnabled();

      expect(
        screen.queryByRole('separator', {
          name: 'Ajustar altura del panel inferior'
        })
      ).not.toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      fireEvent.click(toggle);

      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(viewport).toBeVisible();
      expect(controls).toBeVisible();
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('continues playback when the timeline is collapsed', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1200);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

      fireEvent.click(getPlaybackButton('Ocultar línea temporal'));

      expect(getPlaybackButton('Pausar')).toBeEnabled();

      advancePlaybackClock(500);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.7');
      expect(getPreviewElementIds()).toEqual([shapeId]);

      fireEvent.click(getPlaybackButton('Mostrar línea temporal'));

      expect(getPlaybackButton('Pausar')).toBeEnabled();

      advancePlaybackClock(500);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.2');

      fireEvent.click(getPlaybackButton('Pausar'));

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.2');
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('supports playback boundary navigation with the timeline collapsed', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Ocultar línea temporal'));

      fireEvent.click(getPlaybackButton('Ir al final'));

      expect(getPlaybackPosition()).toHaveTextContent('00:10.0');
      expect(getPlaybackButton('Ir al final')).toBeDisabled();

      fireEvent.click(getPlaybackButton('Ir al inicio'));

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');
      expect(getPlaybackButton('Ir al inicio')).toBeDisabled();

      fireEvent.click(getPlaybackButton('Mostrar línea temporal'));

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('preserves canvas and temporal zoom when collapsing the timeline', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: '150' }
        }
      );

      fireEvent.click(getPlaybackButton('Cambiar zoom a línea de tiempo'));

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom temporal'
        }),
        {
          target: { value: '200' }
        }
      );

      fireEvent.click(getPlaybackButton('Ocultar línea temporal'));

      expect(
        screen.queryByRole('slider', {
          name: 'Zoom temporal'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        })
      ).toHaveValue('150');

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: '125' }
        }
      );

      fireEvent.click(getPlaybackButton('Mostrar línea temporal'));

      expect(
        screen.getByRole('slider', {
          name: 'Zoom temporal'
        })
      ).toHaveValue('200');

      fireEvent.click(getPlaybackButton('Cambiar zoom a lienzo'));

      expect(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        })
      ).toHaveValue('125');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('restores the selected scene and preferred panel height', () => {
      const storageKey = 'kinetik.editor.structureHeight.v1';

      localStorage.setItem(storageKey, '212');

      try {
        renderWorkspace(createLayerTimelineComposition());

        const structure = document.getElementById('editor-structure-panel');

        const workspace = structure?.parentElement;

        fireEvent.click(getPlaybackButton('Escena 2'));

        expect(getPlaybackButton('Escena 2')).toHaveAttribute(
          'aria-pressed',
          'true'
        );

        expect(
          workspace?.style.getPropertyValue('--editor-structure-height')
        ).toBe('212px');

        fireEvent.click(getPlaybackButton('Ocultar línea temporal'));

        expect(
          workspace?.style.getPropertyValue('--editor-structure-height')
        ).toBe('auto');

        expect(localStorage.getItem(storageKey)).toBe('212');

        fireEvent.click(getPlaybackButton('Mostrar línea temporal'));

        expect(
          workspace?.style.getPropertyValue('--editor-structure-height')
        ).toBe('212px');

        expect(getPlaybackButton('Escena 2')).toHaveAttribute(
          'aria-pressed',
          'true'
        );

        expect(
          screen.getByRole('separator', {
            name: 'Ajustar altura del panel inferior'
          })
        ).toHaveAttribute('aria-valuenow', '212');

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        localStorage.removeItem(storageKey);
      }
    });

    it('persists timeline visibility without affecting static compositions', () => {
      const storageKey = 'kinetik.editor.timelineCollapsed.v1';

      const first = renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Ocultar línea temporal'));

      expect(localStorage.getItem(storageKey)).toBe('true');

      first.unmount();

      const second = renderWorkspace(createLayerTimelineComposition());

      expect(getPlaybackButton('Mostrar línea temporal')).toBeVisible();

      expect(
        screen.queryByRole('group', {
          name: 'Lista de escenas'
        })
      ).not.toBeInTheDocument();

      second.unmount();

      renderWorkspace();

      expect(
        screen.getByRole('group', {
          name: 'Lista de páginas'
        })
      ).toBeVisible();

      expect(
        screen.queryByRole('button', {
          name: /^(Mostrar|Ocultar) línea temporal$/
        })
      ).not.toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('preserves visible guides and rulers during temporal playback', () => {
      localStorage.setItem('kinetik.editor.guidesVisible.v1', 'true');
      localStorage.setItem('kinetik.editor.rulersVisible.v1', 'true');
      localStorage.setItem('kinetik.editor.safeAreaShading.v1', 'true');

      const composition = createLayerTimelineComposition();

      composition.safeArea = {
        ...composition.safeArea,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.05,
          right: 0.15
        }
      };

      renderWorkspace(composition);

      expect(screen.getByTestId('safe-area-guides')).toBeVisible();
      expect(screen.getByTestId('canvas-rulers')).toBeVisible();
      expect(screen.getByTestId('safe-area-shading')).toBeVisible();

      const canvas = screen.getByTestId('composition-canvas');
      const stage = screen.getByTestId('composition-stage');
      const rulers = screen.getByTestId('canvas-rulers');
      const textTool = getPlaybackButton('Textos');

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(screen.getByTestId('composition-canvas')).toBe(canvas);
      expect(screen.getByTestId('composition-stage')).toBe(stage);
      expect(screen.getByTestId('canvas-rulers')).toBe(rulers);
      expect(getPlaybackButton('Textos')).toBe(textTool);

      expect(canvas).toContainElement(screen.getByTestId('safe-area-guides'));

      expect(screen.getByTestId('canvas-rulers')).toBeVisible();
      expect(screen.getByTestId('safe-area-shade-top')).toHaveStyle({
        height: '10%'
      });

      expect(getPlaybackButton('Mostrar guías de zona segura')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(getPlaybackButton('Mostrar reglas del lienzo')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(
        screen.queryByRole('button', {
          name: 'Mover guía de margen superior'
        })
      ).not.toBeInTheDocument();

      expect(getPlaybackButton('Alineación magnética')).toBeEnabled();
      expect(getPlaybackButton('Textos')).toBeDisabled();
      expect(getPlaybackButton('Formas')).toBeDisabled();

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
      expect(getPreviewElementIds()).toEqual([shapeId]);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('toggles magnetic snapping preference while playing and paused', () => {
      const storageKey = 'kinetik.editor.snappingEnabled.v1';

      localStorage.setItem(storageKey, 'true');

      renderWorkspace(createLayerTimelineComposition());

      const snapping = getPlaybackButton('Alineación magnética');

      expect(snapping).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(snapping).toBeEnabled();

      fireEvent.click(snapping);

      expect(snapping).toHaveAttribute('aria-pressed', 'false');
      expect(localStorage.getItem(storageKey)).toBe('false');

      fireEvent.click(snapping);

      expect(snapping).toHaveAttribute('aria-pressed', 'true');
      expect(localStorage.getItem(storageKey)).toBe('true');

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
      expect(getPlaybackButton('Pausar')).toBeVisible();

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(snapping).toBeEnabled();

      fireEvent.click(snapping);

      expect(snapping).toHaveAttribute('aria-pressed', 'false');
      expect(localStorage.getItem(storageKey)).toBe('false');

      expect(getPlaybackButton('Textos')).toBeEnabled();

      expect(snapping).toBeEnabled();
      expect(snapping).toHaveAttribute('aria-pressed', 'false');
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('toggles visual aids independently without interrupting playback', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

      expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

      const guides = getPlaybackButton('Mostrar guías de zona segura');
      const rulers = getPlaybackButton('Mostrar reglas del lienzo');

      fireEvent.click(guides);

      expect(screen.getByTestId('safe-area-guides')).toBeVisible();

      expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      fireEvent.click(rulers);

      expect(screen.getByTestId('canvas-rulers')).toBeVisible();
      expect(screen.getByTestId('safe-area-guides')).toBeVisible();

      fireEvent.click(guides);

      expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

      expect(screen.getByTestId('canvas-rulers')).toBeVisible();

      advancePlaybackClock(500);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
      expect(getPlaybackButton('Pausar')).toBeVisible();

      fireEvent.click(rulers);

      expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

      expect(getPlaybackButton('Pausar')).toBeVisible();

      expect(localStorage.getItem('kinetik.editor.guidesVisible.v1')).toBe(
        'false'
      );

      expect(localStorage.getItem('kinetik.editor.rulersVisible.v1')).toBe(
        'false'
      );

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('preserves the playback clock when entering and exiting fullscreen', () => {
      const native = mockNativeFullscreen();

      localStorage.setItem('kinetik.editor.guidesVisible.v1', 'true');

      localStorage.setItem('kinetik.editor.rulersVisible.v1', 'true');

      try {
        renderWorkspace(createLayerTimelineComposition());

        fireEvent.click(getPlaybackButton('Reproducir'));

        advancePlaybackClock(1000);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

        fireEvent.click(getPlaybackButton('Pantalla completa'));

        const fullscreen = screen.getByRole('region', {
          name: 'Pantalla completa'
        });

        expect(document.fullscreenElement).toBe(fullscreen.parentElement);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

        expect(getPreviewElementIds()).toEqual([shapeId]);

        expect(
          screen.queryByTestId('composition-canvas')
        ).not.toBeInTheDocument();

        expect(
          within(fullscreen).queryByTestId('safe-area-guides')
        ).not.toBeInTheDocument();

        expect(
          within(fullscreen).queryByTestId('canvas-rulers')
        ).not.toBeInTheDocument();

        expect(screen.getAllByTestId('playback-position')).toHaveLength(1);

        advancePlaybackClock(500);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

        fireEvent.click(
          within(fullscreen).getByRole('button', {
            name: 'Salir de pantalla completa'
          })
        );

        expect(native.exitFullscreen).toHaveBeenCalledTimes(1);

        expect(
          screen.queryByRole('region', {
            name: 'Pantalla completa'
          })
        ).not.toBeInTheDocument();

        expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

        expect(getPlaybackButton('Pausar')).toBeVisible();

        expect(screen.getByTestId('safe-area-guides')).toBeVisible();

        expect(screen.getByTestId('canvas-rulers')).toBeVisible();

        advancePlaybackClock(500);

        expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('opens fullscreen paused and preserves playback controls when the timeline is collapsed', () => {
      const native = mockNativeFullscreen();

      localStorage.setItem('kinetik.editor.timelineCollapsed.v1', 'true');

      try {
        renderWorkspace(createLayerTimelineComposition());

        fireEvent.click(getPlaybackButton('Pantalla completa'));

        const fullscreen = screen.getByRole('region', {
          name: 'Pantalla completa'
        });

        expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

        expect(
          within(fullscreen).getByRole('button', {
            name: 'Reproducir'
          })
        ).toBeVisible();

        fireEvent.click(getPlaybackButton('Reproducir'));

        advancePlaybackClock(1200);

        fireEvent.click(getPlaybackButton('Pausar'));

        expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

        advancePlaybackClock(500);

        expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

        act(() => {
          native.externalExit();
        });

        expect(
          screen.queryByRole('region', {
            name: 'Pantalla completa'
          })
        ).not.toBeInTheDocument();

        expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

        expect(getPlaybackButton('Mostrar línea temporal')).toBeVisible();

        expect(getPlaybackButton('Reproducir')).toBeVisible();

        expect(
          localStorage.getItem('kinetik.editor.timelineCollapsed.v1')
        ).toBe('true');

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('activates preview automatically and renders temporal frames while playing', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(
        screen.queryByRole('button', {
          name: 'Vista previa'
        })
      ).not.toBeInTheDocument();

      expect(getPlaybackButton('Pausar')).toBeInTheDocument();

      expect(getPreviewElementIds()).toEqual([]);

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
      expect(getPreviewElementIds()).toEqual([shapeId]);

      advancePlaybackClock(2000);

      expect(getPreviewElementIds()).toEqual([]);

      advancePlaybackClock(2500);

      expect(getPlaybackPosition()).toHaveTextContent('00:05.5');
      expect(getPreviewElementIds()).toEqual([id(91)]);

      expect(getPlaybackButton('Escena 1')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('pauses and resumes with the current editable frame', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1200);

      fireEvent.click(getPlaybackButton('Pausar'));

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

      expect(getPreviewElementIds()).toEqual([shapeId]);

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(500);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.7');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('stops at the end and preserves the final renderable frame', () => {
      const composition = createLayerTimelineComposition();

      composition.scenes[1].layers[0].durationMs = 4500;

      renderWorkspace(composition);

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(11000);

      expect(getPlaybackPosition()).toHaveTextContent('00:10.0');

      expect(getPreviewElementIds()).toEqual([id(91)]);

      expect(getPlaybackButton('Ir al final')).toBeDisabled();

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      expect(getPlaybackButton('Pausar')).toBeInTheDocument();
    });

    it('supports seeking to both composition boundaries', () => {
      const composition = createLayerTimelineComposition();

      composition.scenes[1].layers[0].durationMs = 4500;

      renderWorkspace(composition);

      fireEvent.click(getPlaybackButton('Ir al final'));

      expect(getPlaybackPosition()).toHaveTextContent('00:10.0');

      expect(getPreviewElementIds()).toEqual([id(91)]);

      fireEvent.click(getPlaybackButton('Ir al inicio'));

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      expect(getPreviewElementIds()).toEqual([]);

      expect(getPlaybackButton('Reproducir')).toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('starts from the selected scene when playing from editing mode', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Escena 2'));

      expect(getPlaybackPosition()).toHaveTextContent('00:05.0');

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(500);

      expect(getPlaybackPosition()).toHaveTextContent('00:05.5');

      expect(getPreviewElementIds()).toEqual([id(91)]);
    });

    it('pauses playback when explicitly selecting another scene', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      fireEvent.click(getPlaybackButton('Escena 2'));

      expect(getPlaybackPosition()).toHaveTextContent('00:05.0');

      expect(getPlaybackButton('Reproducir')).toBeInTheDocument();

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:05.0');
    });

    it('reuses the saved-state comparison during playback and invalidates it after editing', () => {
      const dirtyCheck = vi.spyOn(editorState, 'hasUnsavedChanges');

      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      dirtyCheck.mockClear();

      for (let index = 0; index < 3; index++) {
        advancePlaybackClock(500);
      }

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
      expect(dirtyCheck).not.toHaveBeenCalled();
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      fireEvent.click(getPlaybackButton('Pausar'));

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      fireEvent.click(element);
      dirtyCheck.mockClear();

      fireEvent.keyDown(element, { key: 'ArrowRight' });

      expect(dirtyCheck).toHaveBeenCalled();
      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
    });

    it('restores editing after pausing without losing the playback position', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1500);

      const canvas = screen.getByTestId('composition-canvas');

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(screen.getByTestId('composition-canvas')).toBe(canvas);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

      expect(getPlaybackButton('Textos')).toBeEnabled();

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      fireEvent.click(element);

      expect(element).toHaveAttribute('aria-pressed', 'true');

      fireEvent.keyDown(element, {
        key: 'ArrowRight'
      });

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
    });

    it('synchronizes the selected scene when playback pauses in another scene', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(5500);

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(getPlaybackPosition()).toHaveTextContent('00:05.5');

      expect(getPlaybackButton('Escena 2')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(getPreviewElementIds()).toEqual([id(91)]);

      expect(
        screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Segunda forma'
        })
      ).toBeVisible();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('selects an inactive timeline layer without moving the playback position', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1200);

      const layer = screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
      });

      fireEvent.click(layer);

      expect(getPlaybackButton('Reproducir')).toBeVisible();
      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');
      expect(layer).toHaveAttribute('aria-pressed', 'true');

      expect(getPlaybackButton('Escena 2')).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(getPreviewElementIds()).toEqual([shapeId]);

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(300);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('starts a timeline layer drag during playback without seeking', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));
      advancePlaybackClock(1200);

      const layer = screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
      });

      elementPointer(layer, 'pointerdown', 220, 100);

      expect(getPlaybackButton('Reproducir')).toBeVisible();
      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');

      elementPointer(layer, 'pointermove', 260, 100);
      elementPointer(layer, 'pointerup', 260, 100);

      expect(layer).toHaveAttribute('data-start-ms', '6500');
      expect(getPlaybackPosition()).toHaveTextContent('00:01.2');
      expect(getPreviewElementIds()).toEqual([shapeId]);
      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    });

    it('starts a canvas drag during playback and retains the current frame', () => {
      renderWorkspace(createLayerTimelineComposition());

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 480)
      );

      fireEvent.click(getPlaybackButton('Reproducir'));
      advancePlaybackClock(1500);

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      elementPointer(element, 'pointerdown', 135, 95);

      expect(getPlaybackButton('Reproducir')).toBeVisible();
      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');

      elementPointer(element, 'pointermove', 155, 95);
      elementPointer(element, 'pointerup', 155, 95);

      expect(screen.getByTestId('composition-canvas')).toBe(canvas);
      expect(getPlaybackPosition()).toHaveTextContent('00:01.5');
      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    });

    it('closes insertion popovers during playback without remounting controls', () => {
      renderWorkspace(createLayerTimelineComposition());

      const shapesTool = getPlaybackButton('Formas');

      fireEvent.click(shapesTool);

      expect(
        screen.getByRole('dialog', { name: 'Insertar formas' })
      ).toBeVisible();

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(
        screen.queryByRole('dialog', { name: 'Insertar formas' })
      ).not.toBeInTheDocument();

      expect(getPlaybackButton('Formas')).toBe(shapesTool);
      expect(shapesTool).toBeDisabled();

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(getPlaybackButton('Formas')).toBe(shapesTool);
      expect(shapesTool).toBeEnabled();

      expect(
        screen.queryByRole('dialog', { name: 'Insertar formas' })
      ).not.toBeInTheDocument();

      fireEvent.click(shapesTool);

      expect(
        screen.getByRole('dialog', { name: 'Insertar formas' })
      ).toBeVisible();
    });

    it('keeps resource cards and insertion controls stable during playback', async () => {
      renderWorkspace(createLayerTimelineComposition());

      const resource = await screen.findByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      });

      const card = resource.closest('li');

      if (!card) {
        throw new Error('Expected resource card.');
      }

      const indicator = card.querySelector(
        '[data-resource-insertion-indicator]'
      );
      const textTool = getPlaybackButton('Textos');

      expect(indicator).not.toBeNull();
      expect(resource).toBeEnabled();

      fireEvent.click(getPlaybackButton('Reproducir'));

      expect(resource).toBeDisabled();
      expect(resource).toHaveAttribute('title', 'Edición no disponible');
      expect(
        within(card).queryByText('Edición no disponible')
      ).not.toBeInTheDocument();
      expect(card.querySelector('[data-resource-insertion-indicator]')).toBe(
        indicator
      );
      expect(getPlaybackButton('Textos')).toBe(textTool);
      expect(textTool).toBeDisabled();

      fireEvent.click(getPlaybackButton('Pausar'));

      expect(resource).toBeEnabled();
      expect(getPlaybackButton('Textos')).toBe(textTool);
      expect(textTool).toBeEnabled();
    });

    it('keeps precise frames while seeking and restores scene editing on explicit scene selection', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Ir al final'));
      fireEvent.click(getPlaybackButton('Ir al inicio'));

      expect(getPreviewElementIds()).toEqual([]);

      fireEvent.click(getPlaybackButton('Escena 1'));

      expect(getPreviewElementIds()).toEqual([shapeId]);

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      expect(getPlaybackButton('Textos')).toBeEnabled();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('allows playback in read-only mode', () => {
      renderWorkspace(createLayerTimelineComposition(), false);

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      expect(getPreviewElementIds()).toEqual([shapeId]);

      expect(getPlaybackButton('Pausar')).toBeInTheDocument();
    });

    it('synchronizes the playhead and its marker with playback', () => {
      renderWorkspace(createLayerTimelineComposition());

      const playhead = screen.getByTestId('timeline-playhead');
      const marker = screen.getByTestId('timeline-playhead-marker');

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      expect(playhead).toHaveStyle({ left: '0px' });

      expect(marker).toHaveStyle({ left: '0px' });

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      expect(playhead).toHaveStyle({ left: '40px' });

      expect(marker).toHaveStyle({ left: '40px' });

      expect(slider).toHaveAttribute('aria-valuenow', '1000');

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      expect(getPreviewElementIds()).toEqual([shapeId]);
    });

    it('aligns the playhead with physical pixels without rounding playback time', () => {
      vi.stubGlobal('devicePixelRatio', 1.25);

      renderWorkspace(createLayerTimelineComposition());

      const playhead = screen.getByTestId('timeline-playhead');

      const marker = screen.getByTestId('timeline-playhead-marker');

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(113);

      expect(slider).toHaveAttribute('aria-valuenow', '113');

      expect(playhead).toHaveStyle({ left: '4.8px' });

      expect(marker).toHaveStyle({ left: '4.8px' });

      advancePlaybackClock(101);

      expect(slider).toHaveAttribute('aria-valuenow', '214');

      expect(playhead).toHaveStyle({ left: '8.8px' });

      expect(marker).toHaveStyle({ left: '8.8px' });
    });

    it('seeks by pressing the ruler and dragging the playhead', () => {
      renderWorkspace(createLayerTimelineComposition());

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
        left: 100
      } as DOMRect);

      elementPointer(slider, 'pointerdown', 140, 10);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      expect(getPreviewElementIds()).toEqual([shapeId]);

      elementPointer(slider, 'pointermove', 200, 10);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.5');

      elementPointer(slider, 'pointerup', 220, 10);

      expect(getPlaybackPosition()).toHaveTextContent('00:03.0');

      expect(getPreviewElementIds()).toEqual([]);

      expect(screen.getByTestId('timeline-playhead')).toHaveStyle({
        left: '120px'
      });

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('pauses playback when manually seeking on the ruler', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
        left: 100
      } as DOMRect);

      elementPointer(slider, 'pointerdown', 180, 10);
      elementPointer(slider, 'pointerup', 180, 10);

      expect(getPlaybackButton('Reproducir')).toBeInTheDocument();

      expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.0');
    });

    it('seeks correctly with temporal zoom and a scrolled ruler', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Cambiar zoom a línea de tiempo'));

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom temporal'
        }),
        {
          target: { value: '200' }
        }
      );

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      vi.spyOn(slider, 'getBoundingClientRect').mockReturnValue({
        left: -40
      } as DOMRect);

      elementPointer(slider, 'pointerdown', 120, 10);
      elementPointer(slider, 'pointerup', 120, 10);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

      expect(screen.getByTestId('timeline-playhead')).toHaveStyle({
        left: '160px'
      });

      expect(getPreviewElementIds()).toEqual([shapeId]);
    });

    it('allows seeking with keyboard controls and clamps the position', () => {
      renderWorkspace(createLayerTimelineComposition());

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      fireEvent.keyDown(slider, { key: 'ArrowRight' });

      expect(getPlaybackPosition()).toHaveTextContent('00:00.1');

      fireEvent.keyDown(slider, {
        key: 'ArrowRight',
        shiftKey: true
      });

      expect(getPlaybackPosition()).toHaveTextContent('00:01.1');

      fireEvent.keyDown(slider, { key: 'End' });

      expect(getPlaybackPosition()).toHaveTextContent('00:10.0');

      expect(slider).toHaveAttribute('aria-valuenow', '10000');

      fireEvent.keyDown(slider, { key: 'Home' });

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      fireEvent.keyDown(slider, { key: 'ArrowLeft' });

      expect(getPlaybackPosition()).toHaveTextContent('00:00.0');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('follows the playhead horizontally while playing', () => {
      renderWorkspace(createLayerTimelineComposition());

      const viewport = screen.getByRole('group', {
        name: 'Lista de escenas'
      });

      Object.defineProperty(viewport, 'clientWidth', {
        configurable: true,
        value: 100
      });

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(3500);

      expect(viewport.scrollLeft).toBeGreaterThan(0);

      fireEvent.click(getPlaybackButton('Pausar'));

      const pausedScrollLeft = viewport.scrollLeft;

      advancePlaybackClock(1000);

      expect(viewport.scrollLeft).toBe(pausedScrollLeft);
    });

    it('allows dragging the entire playhead with a narrow interactive area', () => {
      renderWorkspace(createLayerTimelineComposition());

      const playhead = screen.getByTestId('timeline-playhead');

      const line = screen.getByTestId('timeline-playhead-line');

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      expect(playhead).toHaveClass('w-2', 'cursor-col-resize');

      expect(line).toHaveClass('w-px', 'group-hover/playhead:w-[3px]');

      fireEvent.keyDown(slider, {
        key: 'ArrowRight',
        shiftKey: true
      });

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      elementPointer(playhead, 'pointerdown', 200, 350);

      expect(playhead).toHaveAttribute('data-dragging', 'true');

      expect(line).toHaveClass('w-[3px]');

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      elementPointer(playhead, 'pointermove', 240, 350);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

      expect(playhead).toHaveStyle({ left: '80px' });

      expect(getPreviewElementIds()).toEqual([shapeId]);

      elementPointer(playhead, 'pointerup', 240, 350);

      expect(playhead).not.toHaveAttribute('data-dragging');

      expect(line).toHaveClass('w-px');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('preserves the drag position with temporal zoom and horizontal scrolling', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Cambiar zoom a línea de tiempo'));

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom temporal'
        }),
        {
          target: { value: '200' }
        }
      );

      const slider = screen.getByRole('slider', {
        name: 'Posición de reproducción'
      });

      fireEvent.keyDown(slider, {
        key: 'ArrowRight',
        shiftKey: true
      });

      const playhead = screen.getByTestId('timeline-playhead');

      const viewport = screen.getByRole('group', {
        name: 'Lista de escenas'
      });

      viewport.scrollLeft = 20;

      elementPointer(playhead, 'pointerdown', 200, 400);

      viewport.scrollLeft = 60;

      elementPointer(playhead, 'pointermove', 240, 400);

      expect(getPlaybackPosition()).toHaveTextContent('00:02.0');

      expect(playhead).toHaveStyle({ left: '160px' });

      elementPointer(playhead, 'pointerup', 240, 400);

      expect(playhead).not.toHaveAttribute('data-dragging');
    });

    it('ends playhead dragging when the pointer is cancelled', () => {
      renderWorkspace(createLayerTimelineComposition());

      const playhead = screen.getByTestId('timeline-playhead');

      const line = screen.getByTestId('timeline-playhead-line');

      elementPointer(playhead, 'pointerdown', 200, 350);

      elementPointer(playhead, 'pointermove', 240, 350);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      elementPointer(playhead, 'pointercancel', 240, 350);

      expect(playhead).not.toHaveAttribute('data-dragging');

      expect(line).toHaveClass('w-px');

      elementPointer(playhead, 'pointermove', 320, 350);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');
    });

    it('pauses playback when grabbing the body of the playhead', () => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(getPlaybackButton('Reproducir'));

      advancePlaybackClock(1000);

      const playhead = screen.getByTestId('timeline-playhead');

      elementPointer(playhead, 'pointerdown', 200, 350);

      expect(getPlaybackButton('Reproducir')).toBeInTheDocument();

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      advancePlaybackClock(1000);

      expect(getPlaybackPosition()).toHaveTextContent('00:01.0');

      elementPointer(playhead, 'pointerup', 200, 350);
    });

    it('does not show playback controls in static compositions', () => {
      renderWorkspace();

      expect(screen.queryByTestId('timeline-playhead')).not.toBeInTheDocument();

      expect(
        screen.queryByRole('slider', {
          name: 'Posición de reproducción'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole('group', {
          name: 'Controles de reproducción'
        })
      ).not.toBeInTheDocument();
    });
  });

  describe('composition visualization integration', () => {
    it('preserves selection zoom and visual preferences when returning from fullscreen', () => {
      const native = mockNativeFullscreen();

      try {
        renderWorkspace();

        const selectionLabel = 'Seleccionar en lienzo: Rectángulo';

        fireEvent.click(
          screen.getByRole('button', {
            name: selectionLabel
          })
        );

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Mostrar guías de zona segura'
          })
        );

        fireEvent.change(
          screen.getByRole('slider', {
            name: 'Zoom del lienzo'
          }),
          {
            target: {
              value: '150'
            }
          }
        );

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Pantalla completa'
          })
        );

        const fullscreen = screen.getByRole('region', {
          name: 'Pantalla completa'
        });

        expect(
          within(fullscreen).getByRole('region', {
            name: 'Previsualización de la composición'
          })
        ).toBeVisible();

        expect(
          screen.queryByTestId('composition-canvas')
        ).not.toBeInTheDocument();

        expect(
          screen.queryByTestId('safe-area-guides')
        ).not.toBeInTheDocument();

        expect(
          screen.getByRole('button', {
            name: 'Agregar página'
          })
        ).toBeDisabled();

        fireEvent.click(
          within(fullscreen).getByRole('button', {
            name: 'Salir de pantalla completa'
          })
        );

        expect(
          screen.getByRole('button', {
            name: selectionLabel
          })
        ).toHaveAttribute('aria-pressed', 'true');

        expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

        expect(
          screen
            .getByTestId('composition-canvas')
            .style.getPropertyValue('--editor-zoom')
        ).toBe('1.5');

        expect(
          screen.getByRole('button', {
            name: 'Agregar página'
          })
        ).toBeEnabled();

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('allows visual shading changes but prevents safe area editing during playback', async () => {
      const user = userEvent.setup();

      renderWorkspace(createLayerTimelineComposition());

      await user.click(
        screen.getByRole('button', {
          name: 'Reproducir'
        })
      );

      expect(screen.getByTestId('composition-canvas')).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: 'Configurar zona segura'
        })
      );

      expect(
        screen.getByRole('checkbox', {
          name: 'Activar zona segura'
        })
      ).toBeDisabled();

      expect(
        screen.getByRole('combobox', {
          name: 'Perfil de márgenes'
        })
      ).toBeDisabled();

      expect(
        screen.getByRole('button', {
          name: 'Editar margen superior'
        })
      ).toBeDisabled();

      expect(
        screen.getByRole('combobox', {
          name: 'Regla general de zona segura'
        })
      ).toBeDisabled();

      const shading = screen.getByRole('checkbox', {
        name: 'Sombrear márgenes'
      });

      expect(shading).toBeEnabled();

      await user.click(shading);

      expect(shading).toBeChecked();

      expect(screen.getByTestId('safe-area-guides')).toBeVisible();

      expect(screen.getByTestId('safe-area-shading')).toBeVisible();

      await user.click(shading);

      expect(screen.queryByTestId('safe-area-shading')).not.toBeInTheDocument();

      expect(screen.getByTestId('safe-area-guides')).toBeVisible();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('renders static page content when navigating in fullscreen', () => {
      const native = mockNativeFullscreen();

      try {
        renderWorkspace();

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Pantalla completa'
          })
        );

        const preview = screen.getByRole('region', {
          name: 'Previsualización de la composición'
        });

        expect(
          within(preview).getByText('Aprendé a organizar tus finanzas')
        ).toBeInTheDocument();

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Página siguiente'
          })
        );

        expect(
          preview.querySelectorAll('[data-composition-preview-element]')
        ).toHaveLength(0);

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('renders the exact initial instant of the selected temporal scene in fullscreen', () => {
      const native = mockNativeFullscreen();

      const composition = createLayerTimelineComposition();

      composition.scenes[1].layers[0].startMs = 0;

      composition.tracks = [
        {
          id: id(93),
          name: 'Superposición global',
          type: 'OVERLAY',
          enabled: true,
          items: [
            {
              element: {
                ...structuredClone(shape),
                id: id(94),
                name: 'Forma global'
              },
              startMs: 4500,
              durationMs: 1000
            }
          ]
        }
      ];

      try {
        renderWorkspace(composition);

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Pantalla completa'
          })
        );

        expect(
          screen
            .getByRole('region', {
              name: 'Previsualización de la composición'
            })
            .querySelectorAll('[data-composition-preview-element]')
        ).toHaveLength(0);

        act(() => native.externalExit());

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Escena 2'
          })
        );

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Pantalla completa'
          })
        );

        const preview = screen.getByRole('region', {
          name: 'Previsualización de la composición'
        });

        expect(
          Array.from(
            preview.querySelectorAll('[data-composition-preview-element]'),
            (element) =>
              element.getAttribute('data-composition-preview-element')
          )
        ).toEqual([id(91), id(94)]);

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('allows fullscreen visualization of a read-only composition', () => {
      const native = mockNativeFullscreen();

      try {
        renderWorkspace(createComposition(), false);

        const fullscreenButton = screen.getByRole('button', {
          name: 'Pantalla completa'
        });

        expect(fullscreenButton).toBeEnabled();

        fireEvent.click(fullscreenButton);

        expect(
          screen.getByRole('region', {
            name: 'Previsualización de la composición'
          })
        ).toBeVisible();

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } finally {
        cleanup();
        native.restore();
      }
    });

    it('preserves unsaved changes when entering and leaving fullscreen', () => {
      const native = mockNativeFullscreen();

      try {
        renderWorkspace();

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Agregar página'
          })
        );

        expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

        fireEvent.click(
          screen.getByRole('button', {
            name: 'Pantalla completa'
          })
        );

        expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

        act(() => native.externalExit());

        expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

        expect(
          screen.getByRole('button', {
            name: 'Página 3'
          })
        ).toHaveAttribute('aria-pressed', 'true');
      } finally {
        cleanup();
        native.restore();
      }
    });
  });

  it.each([
    {
      contentType: 'REEL',
      mode: 'TEMPORAL',
      height: 1920
    },
    {
      contentType: 'STORY',
      mode: 'STATIC',
      height: 1920
    },
    {
      contentType: 'STORY',
      mode: 'TEMPORAL',
      height: 1920
    },
    {
      contentType: 'CAROUSEL',
      mode: 'STATIC',
      height: 1350
    }
  ] as const)(
    'preserves the aspect ratio for $contentType $mode',
    ({ contentType, mode, height }) => {
      const composition = createInitialComposition({
        contentType,
        mode
      } as Parameters<typeof createInitialComposition>[0]);

      renderWorkspace(composition);

      const canvas = screen.getByTestId('composition-canvas');

      expect(canvas.style.aspectRatio).toBe(`1080 / ${height}`);

      expect(canvas).toHaveStyle({
        backgroundColor: '#FFFFFF'
      });
    }
  );

  it.each([
    { contentType: 'REEL', mode: 'TEMPORAL' },
    { contentType: 'STORY', mode: 'STATIC' },
    { contentType: 'STORY', mode: 'TEMPORAL' },
    { contentType: 'CAROUSEL', mode: 'STATIC' }
  ] as const)(
    'adds and selects an empty container for $contentType $mode',
    async ({ contentType, mode }) => {
      const user = userEvent.setup();

      const composition = createInitialComposition({
        contentType,
        mode
      } as Parameters<typeof createInitialComposition>[0]);

      renderWorkspace(composition);

      const isStatic = mode === 'STATIC';

      const firstName = isStatic ? 'Página 1' : 'Escena 1';

      const secondName = isStatic ? 'Página 2' : 'Escena 2';

      expect(screen.getByRole('button', { name: firstName })).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: isStatic ? 'Agregar página' : 'Agregar escena'
        })
      );

      expect(screen.getByRole('button', { name: secondName })).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(screen.getByRole('button', { name: firstName })).toHaveAttribute(
        'aria-pressed',
        'false'
      );

      expect(
        screen.getByRole('heading', {
          name: `Elementos de ${secondName}`
        })
      ).toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it.each([
    { contentType: 'REEL', mode: 'TEMPORAL' },
    { contentType: 'STORY', mode: 'TEMPORAL' },
    { contentType: 'STORY', mode: 'STATIC' },
    { contentType: 'CAROUSEL', mode: 'STATIC' }
  ] as const)(
    'inserts text and shapes into the active container for $contentType $mode',
    async (profile) => {
      const user = userEvent.setup();

      renderWorkspace(createInitialComposition(profile, () => firstPageId));

      const isStatic = profile.mode === 'STATIC';
      const firstName = isStatic ? 'Página 1' : 'Escena 1';
      const secondName = isStatic ? 'Página 2' : 'Escena 2';

      const canvas = within(screen.getByTestId('composition-canvas'));

      const tools = within(
        screen.getByRole('group', {
          name: 'Herramientas de inserción'
        })
      );

      await user.click(
        screen.getByRole('button', {
          name: isStatic ? 'Agregar página' : 'Agregar escena'
        })
      );

      await user.click(tools.getByRole('button', { name: 'Textos' }));

      const textPanel = within(
        await screen.findByRole('dialog', {
          name: 'Insertar textos'
        })
      );

      await user.click(
        textPanel.getByRole('button', { name: 'Agregar texto' })
      );

      expect(
        canvas.getByRole('button', {
          name: 'Seleccionar en lienzo: Texto 1'
        })
      ).toHaveAttribute('aria-pressed', 'true');

      expect(canvas.getByText('Escribí tu texto')).toBeInTheDocument();

      expect(
        screen.getByRole('heading', {
          name: 'Ajustes del texto'
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('dialog', { name: 'Insertar textos' })
      ).not.toBeInTheDocument();

      for (const shape of [
        { action: 'Agregar rectángulo', name: 'Rectángulo 1' },
        { action: 'Agregar elipse', name: 'Elipse 1' }
      ]) {
        await user.click(tools.getByRole('button', { name: 'Formas' }));

        const shapePanel = within(
          await screen.findByRole('dialog', {
            name: 'Insertar formas'
          })
        );

        await user.click(
          shapePanel.getByRole('button', {
            name: shape.action
          })
        );

        expect(
          canvas.getByRole('button', {
            name: `Seleccionar en lienzo: ${shape.name}`
          })
        ).toHaveAttribute('aria-pressed', 'true');

        expect(
          screen.getByRole('heading', {
            name: 'Ajustes de la forma'
          })
        ).toBeInTheDocument();
      }

      if (!isStatic) {
        const timeline = screen.getByRole('group', {
          name: 'Elementos de la línea de tiempo'
        });

        const tracks = timeline.querySelectorAll(
          '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
        );

        expect(tracks).toHaveLength(3);

        const blocks = timeline.querySelectorAll(
          'button[data-timeline-element-id]'
        );

        expect(blocks).toHaveLength(3);

        for (const block of blocks) {
          expect(block).toHaveAttribute('data-start-ms', '5000');

          expect(block).toHaveAttribute('data-duration-ms', '5000');

          expect(block).toHaveAttribute('data-timeline-track-id');
        }
      }

      const layers = within(
        screen.getByRole('group', {
          name: `Elementos de ${secondName}`
        })
      );

      expect(
        layers
          .getAllByRole('button')
          .filter((button) => button.hasAttribute('aria-pressed'))
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual(['Elipse 1', 'Rectángulo 1', 'Texto 1']);

      expect(layers.getByRole('button', { name: 'Elipse 1' })).toHaveAttribute(
        'aria-pressed',
        'true'
      );

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: firstName }));

      expect(
        canvas.queryByRole('button', {
          name: 'Seleccionar en lienzo: Texto 1'
        })
      ).not.toBeInTheDocument();

      expect(
        canvas.queryByRole('button', {
          name: 'Seleccionar en lienzo: Elipse 1'
        })
      ).not.toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: secondName }));

      expect(
        canvas.getByRole('button', {
          name: 'Seleccionar en lienzo: Texto 1'
        })
      ).toBeInTheDocument();
    }
  );

  it('activates the safe area and marks the composition as modified', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = await openGeneralSafeAreaMenu(user);

    const toggle = panel.getByRole('checkbox', {
      name: 'Activar zona segura'
    });

    expect(toggle).not.toBeChecked();

    await user.click(toggle);

    expect(toggle).toBeChecked();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).not.toBeChecked();
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('edits a safe area margin in pixels and converts its display to percentages', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = await openGeneralSafeAreaMenu(user);

    await user.click(
      panel.getByRole('button', { name: 'Editar margen superior' })
    );

    const input = panel.getByRole('textbox', {
      name: 'Margen superior'
    });

    await user.clear(input);
    await user.type(input, '135{Enter}');

    expect(panel.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '135 px'
    );

    await user.selectOptions(
      panel.getByRole('combobox', { name: 'Unidad' }),
      'PERCENT'
    );

    expect(panel.getByTestId('safe-area-margin-top')).toHaveTextContent('10 %');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('edits a margin using a decimal comma', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = await openGeneralSafeAreaMenu(user);

    await user.selectOptions(
      panel.getByRole('combobox', { name: 'Unidad' }),
      'PERCENT'
    );

    await user.click(
      panel.getByRole('button', { name: 'Editar margen izquierdo' })
    );

    const input = panel.getByRole('textbox', {
      name: 'Margen izquierdo'
    });

    await user.clear(input);
    await user.type(input, '12,5');

    await user.click(
      panel.getByRole('button', { name: 'Confirmar margen izquierdo' })
    );

    expect(panel.getByTestId('safe-area-margin-left')).toHaveTextContent(
      '12,5 %'
    );

    await user.selectOptions(
      panel.getByRole('combobox', { name: 'Unidad' }),
      'PX'
    );

    expect(panel.getByTestId('safe-area-margin-left')).toHaveTextContent(
      '135 px'
    );
  });

  it('rejects margins that eliminate the usable area', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = await openGeneralSafeAreaMenu(user);

    await user.click(
      panel.getByRole('button', { name: 'Editar margen superior' })
    );

    const input = panel.getByRole('textbox', {
      name: 'Margen superior'
    });

    await user.clear(input);
    await user.type(input, '1350{Enter}');

    expect(panel.getByRole('alert')).toHaveTextContent(
      'Los márgenes deben conservar un área útil positiva.'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(panel.getByTestId('safe-area-margin-top')).toHaveTextContent('0 px');
  });

  it('changes the displayed safe area unit without modifying the document', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = await openGeneralSafeAreaMenu(user);

    await user.selectOptions(
      panel.getByRole('combobox', { name: 'Unidad' }),
      'PERCENT'
    );

    expect(panel.getByTestId('safe-area-margin-top')).toHaveTextContent('0 %');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves configured margins when disabling the safe area', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.1,
          right: 0.1
        }
      }
    });

    const panel = await openGeneralSafeAreaMenu(user);

    await user.click(
      panel.getByRole('checkbox', { name: 'Activar zona segura' })
    );

    expect(panel.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '135 px'
    );

    expect(panel.getByTestId('safe-area-margin-bottom')).toHaveTextContent(
      '270 px'
    );
  });

  it('prevents safe area modifications in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    const panel = await openGeneralSafeAreaMenu(user);

    expect(
      panel.getByRole('checkbox', { name: 'Activar zona segura' })
    ).toBeDisabled();

    expect(
      panel.getByRole('button', { name: 'Editar margen superior' })
    ).toBeDisabled();
  });

  it('renders safe area guides at their proportional canvas positions', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.15,
          right: 0.25
        }
      }
    });

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    const guides = screen.getByTestId('safe-area-guides');

    expect(guides).not.toHaveAttribute('aria-hidden', 'true');
    expect(guides).toHaveClass('pointer-events-none');

    expect(screen.getByTestId('safe-area-guide-top')).toHaveStyle({
      top: '10%'
    });

    expect(screen.getByTestId('safe-area-guide-bottom')).toHaveStyle({
      bottom: '20%'
    });

    expect(screen.getByTestId('safe-area-guide-left')).toHaveStyle({
      left: '15%'
    });

    expect(screen.getByTestId('safe-area-guide-right')).toHaveStyle({
      right: '25%'
    });

    expect(screen.getByTestId('composition-canvas')).toContainElement(guides);

    expect(screen.getByTestId('composition-content-clip')).not.toContainElement(
      guides
    );
  });

  it('keeps safe area guide visibility independent of activation', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const visibility = screen.getByRole('button', {
      name: 'Mostrar guías de zona segura'
    });

    expect(visibility).toHaveAttribute('aria-pressed', 'false');

    await user.click(visibility);

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    const menu = await openGeneralSafeAreaMenu(user);

    const toggle = menu.getByRole('checkbox', {
      name: 'Activar zona segura'
    });

    expect(toggle).not.toBeChecked();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(toggle);

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    await user.click(toggle);

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    await user.click(visibility);

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('changes safe area guide visibility without modifying the document', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.1,
          right: 0.1
        }
      }
    });

    const visibility = screen.getByRole('button', {
      name: 'Mostrar guías de zona segura'
    });

    expect(visibility).toHaveAttribute('aria-pressed', 'false');

    await user.click(visibility);

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();
    expect(visibility).toHaveAttribute('aria-pressed', 'true');

    await user.click(visibility);

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    const menu = await openGeneralSafeAreaMenu(user);

    expect(
      menu.getByRole('checkbox', { name: 'Activar zona segura' })
    ).toBeChecked();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('updates safe area guide positions after editing a margin', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    const menu = await openGeneralSafeAreaMenu(user);

    await user.click(
      menu.getByRole('button', { name: 'Editar margen superior' })
    );

    const input = screen.getByRole('textbox', {
      name: 'Margen superior'
    });

    await user.clear(input);
    await user.type(input, '270{Enter}');

    expect(screen.getByTestId('safe-area-guide-top')).toHaveStyle({
      top: '20%'
    });

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('allows inspecting safe area guides in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      {
        ...createComposition(),
        safeArea: {
          enabled: true,
          margins: {
            top: 0.1,
            bottom: 0.1,
            left: 0.1,
            right: 0.1
          }
        }
      },
      false
    );

    const visibility = screen.getByRole('button', {
      name: 'Mostrar guías de zona segura'
    });

    expect(visibility).toBeEnabled();

    await user.click(visibility);

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    await user.click(visibility);

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('renders safe area guides in temporal compositions', async () => {
    const user = userEvent.setup();

    const composition = createInitialComposition({
      contentType: 'REEL',
      mode: 'TEMPORAL'
    });

    renderWorkspace({
      ...composition,
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.1,
          right: 0.1
        }
      }
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    expect(screen.getByTestId('safe-area-guide-top')).toHaveStyle({
      top: '10%'
    });
  });

  it('keeps canvas settings and layers in the same scrollable panel', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const content = screen.getByTestId('editor-properties-content');

    expect(content).toHaveClass('desktop:block', 'desktop:overflow-y-auto');

    expect(content).not.toHaveClass('desktop:flex');

    expect(
      within(content).queryByRole('region', { name: 'Zona segura' })
    ).not.toBeInTheDocument();

    expect(content).toContainElement(
      screen.getByRole('region', { name: 'Capas' })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(content).toHaveClass('desktop:flex', 'desktop:overflow-hidden');

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(content).toHaveClass('desktop:block', 'desktop:overflow-y-auto');
  });
  it('shows and hides both spatial canvas rulers without modifying the document', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const toggle = screen.getByRole('button', {
      name: 'Mostrar reglas del lienzo'
    });

    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

    await user.click(toggle);

    const horizontal = screen.getByTestId('canvas-ruler-horizontal');
    const vertical = screen.getByTestId('canvas-ruler-vertical');

    expect(horizontal).toBeInTheDocument();
    expect(vertical).toBeInTheDocument();

    expect(
      horizontal.querySelector('[data-ruler-value="0"]')
    ).toBeInTheDocument();
    expect(
      vertical.querySelector('[data-ruler-value="0"]')
    ).toBeInTheDocument();

    expect(
      horizontal.querySelector('[data-major-tick="false"]')
    ).toBeInTheDocument();

    expect(screen.getByTestId('composition-content-clip')).not.toContainElement(
      screen.getByTestId('canvas-rulers')
    );

    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    await user.click(toggle);

    expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps ruler and safe area guide visibility independent', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const rulers = screen.getByRole('button', {
      name: 'Mostrar reglas del lienzo'
    });

    const guides = screen.getByRole('button', {
      name: 'Mostrar guías de zona segura'
    });

    await user.click(rulers);

    expect(screen.getByTestId('canvas-rulers')).toBeInTheDocument();

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    await user.click(guides);

    expect(screen.getByTestId('canvas-rulers')).toBeInTheDocument();
    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    await user.click(rulers);

    expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps ruler and guide controls available while an element is selected', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    expect(screen.getByTestId('canvas-rulers')).toBeInTheDocument();
    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('restores ruler and guide visibility preferences across editor sessions', async () => {
    const user = userEvent.setup();

    const first = renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    expect(localStorage.getItem('kinetik.editor.rulersVisible.v1')).toBe(
      'true'
    );

    expect(localStorage.getItem('kinetik.editor.guidesVisible.v1')).toBe(
      'true'
    );

    first.unmount();

    renderWorkspace();

    expect(screen.getByTestId('canvas-rulers')).toBeInTheDocument();
    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('allows inspecting spatial canvas rulers in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    const toggle = screen.getByRole('button', {
      name: 'Mostrar reglas del lienzo'
    });

    expect(toggle).toBeEnabled();

    await user.click(toggle);

    expect(screen.getByTestId('canvas-rulers')).toBeInTheDocument();
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it.each([
    { side: 'top', label: 'superior', dx: 0, dy: 33.75 },
    { side: 'bottom', label: 'inferior', dx: 0, dy: -33.75 },
    { side: 'left', label: 'izquierdo', dx: 27, dy: 0 },
    { side: 'right', label: 'derecho', dx: -27, dy: 0 }
  ])(
    'drags the $side safe area guide and commits its margin on release',
    async ({ side, label, dx, dy }) => {
      const user = userEvent.setup();

      renderWorkspace({
        ...createComposition(),
        safeArea: {
          enabled: false,
          margins: {
            top: 0.1,
            bottom: 0.1,
            left: 0.1,
            right: 0.1
          }
        }
      });

      vi.spyOn(
        screen.getByTestId('composition-canvas'),
        'getBoundingClientRect'
      ).mockReturnValue(new DOMRect(100, 50, 270, 337.5));

      await user.click(
        screen.getByRole('button', {
          name: 'Mostrar guías de zona segura'
        })
      );

      const handle = screen.getByRole('button', {
        name: `Mover guía de margen ${label}`
      });

      const guide = screen.getByTestId(`safe-area-guide-${side}`);

      elementPointer(handle, 'pointerdown', 180, 150);
      elementPointer(handle, 'pointermove', 180 + dx, 150 + dy);

      expect(parseFloat(guide.style.getPropertyValue(side))).toBeCloseTo(20);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(handle, 'pointerup', 180 + dx, 150 + dy);

      expect(parseFloat(guide.style.getPropertyValue(side))).toBeCloseTo(20);

      expectSafeAreaMargin(
        `safe-area-margin-${side}`,
        side === 'top' || side === 'bottom' ? '270 px' : '216 px'
      );

      const safeAreaTrigger = screen.getByRole('button', {
        name: 'Configurar zona segura'
      });

      fireEvent.click(safeAreaTrigger);

      const safeAreaMenu = within(
        screen.getByRole('dialog', {
          name: 'Configuración general de zona segura'
        })
      );

      expect(
        safeAreaMenu.getByRole('checkbox', {
          name: 'Activar zona segura'
        })
      ).not.toBeChecked();

      fireEvent.click(safeAreaTrigger);

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it.each([75, 300])(
    'drags a safe area guide accurately at %i percent zoom',
    async (zoom) => {
      const user = userEvent.setup();

      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', { name: 'Zoom del lienzo' }),
        { target: { value: String(zoom) } }
      );

      const scale = zoom / 100;

      vi.spyOn(
        screen.getByTestId('composition-canvas'),
        'getBoundingClientRect'
      ).mockReturnValue(new DOMRect(100, 50, 270 * scale, 337.5 * scale));

      await user.click(
        screen.getByRole('button', {
          name: 'Mostrar guías de zona segura'
        })
      );

      const handle = screen.getByRole('button', {
        name: 'Mover guía de margen superior'
      });

      elementPointer(handle, 'pointerdown', 180, 50);
      elementPointer(handle, 'pointerup', 180, 50 + 33.75 * scale);

      expectSafeAreaMargin('safe-area-margin-top', '135 px');
    }
  );

  it.each(['Escape', 'pointercancel'])(
    'cancels a safe area guide drag using %s',
    async (cancellation) => {
      const user = userEvent.setup();

      renderWorkspace();

      vi.spyOn(
        screen.getByTestId('composition-canvas'),
        'getBoundingClientRect'
      ).mockReturnValue(new DOMRect(100, 50, 270, 337.5));

      await user.click(
        screen.getByRole('button', {
          name: 'Mostrar guías de zona segura'
        })
      );

      const handle = screen.getByRole('button', {
        name: 'Mover guía de margen superior'
      });

      elementPointer(handle, 'pointerdown', 180, 50);
      elementPointer(handle, 'pointermove', 180, 100);

      expect(
        parseFloat(screen.getByTestId('safe-area-guide-top').style.top)
      ).toBeGreaterThan(0);

      if (cancellation === 'Escape') {
        fireEvent.keyDown(handle, { key: 'Escape' });
      } else {
        elementPointer(handle, 'pointercancel', 180, 100);
      }

      elementPointer(handle, 'pointerup', 180, 100);

      expect(screen.getByTestId('safe-area-guide-top')).toHaveStyle({
        top: '0%'
      });

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('limits a safe area guide before the opposite margin', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0,
          right: 0
        }
      }
    });

    vi.spyOn(
      screen.getByTestId('composition-canvas'),
      'getBoundingClientRect'
    ).mockReturnValue(new DOMRect(100, 50, 270, 337.5));

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Mover guía de margen superior'
    });

    elementPointer(handle, 'pointerdown', 180, 80);
    elementPointer(handle, 'pointerup', 180, 900);

    expectSafeAreaMargin('safe-area-margin-top', '1079 px');

    expectSafeAreaMargin('safe-area-margin-bottom', '270 px');
  });

  it('moves a safe area guide using keyboard increments', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Mover guía de margen superior'
    });

    fireEvent.keyDown(handle, { key: 'ArrowDown' });

    expectSafeAreaMargin('safe-area-margin-top', '1 px');

    fireEvent.keyDown(handle, {
      key: 'ArrowDown',
      shiftKey: true
    });

    expectSafeAreaMargin('safe-area-margin-top', '11 px');
  });

  it('does not expose draggable safe area guides in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    expect(screen.getByTestId('safe-area-guides')).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Mover guía de margen superior'
      })
    ).not.toBeInTheDocument();
  });

  it('places the spatial rulers outside the canvas and follows workspace scrolling', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const stage = screen.getByTestId('composition-stage');
    const canvas = screen.getByTestId('composition-canvas');
    const overlay = screen.getByTestId('canvas-workspace-overlay');

    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 800, 600)
    );

    vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(76, 26, 824, 624)
    );

    const canvasBounds = vi
      .spyOn(canvas, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(300, 100, 270, 337.5));

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    fireEvent.scroll(stage);

    const horizontal = screen.getByTestId('canvas-ruler-horizontal');
    const vertical = screen.getByTestId('canvas-ruler-vertical');

    expect(canvas).not.toContainElement(horizontal);
    expect(canvas).not.toContainElement(vertical);

    expect(horizontal).toHaveStyle({
      left: '24px',
      width: '800px'
    });

    expect(vertical).toHaveStyle({
      top: '24px',
      height: '600px'
    });

    expect(horizontal.querySelector('[data-ruler-value="0"]')).toHaveStyle({
      left: '200px'
    });

    expect(vertical.querySelector('[data-ruler-value="0"]')).toHaveStyle({
      top: '50px'
    });

    canvasBounds.mockReturnValue(new DOMRect(240, 80, 270, 337.5));

    fireEvent.scroll(stage);

    expect(horizontal.querySelector('[data-ruler-value="0"]')).toHaveStyle({
      left: '140px'
    });

    expect(vertical.querySelector('[data-ruler-value="0"]')).toHaveStyle({
      top: '30px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('extends a safe area guide only while it is hovered', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.1,
          right: 0.1
        }
      }
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Mover guía de margen superior'
    });

    expect(
      screen.queryByTestId('active-safe-area-guide-extension')
    ).not.toBeInTheDocument();

    await user.hover(handle);

    expect(
      screen.getByTestId('active-safe-area-guide-extension')
    ).toHaveAttribute('data-guide-side', 'top');

    expect(screen.getByTestId('canvas-ruler-guide-marker')).toHaveTextContent(
      '135'
    );

    expect(screen.getByTestId('canvas-ruler-vertical')).toContainElement(
      screen.getByTestId('canvas-ruler-guide-marker')
    );

    await user.unhover(handle);

    expect(
      screen.queryByTestId('active-safe-area-guide-extension')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('canvas-ruler-guide-marker')
    ).not.toBeInTheDocument();

    expect(screen.getByTestId('safe-area-guide-top')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('shows the absolute canvas coordinate of a right guide on the horizontal ruler', async () => {
    const user = userEvent.setup();

    renderWorkspace({
      ...createComposition(),
      safeArea: {
        enabled: false,
        margins: {
          top: 0.1,
          bottom: 0.1,
          left: 0.1,
          right: 0.2
        }
      }
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    await user.hover(
      screen.getByRole('button', {
        name: 'Mover guía de margen derecho'
      })
    );

    expect(screen.getByTestId('canvas-ruler-guide-marker')).toHaveTextContent(
      '864'
    );

    expect(screen.getByTestId('canvas-ruler-horizontal')).toContainElement(
      screen.getByTestId('canvas-ruler-guide-marker')
    );

    expectSafeAreaMargin('safe-area-margin-right', '216 px');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('extends hovered guides independently of ruler visibility', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      })
    );

    await user.hover(
      screen.getByRole('button', {
        name: 'Mover guía de margen superior'
      })
    );

    expect(
      screen.getByTestId('active-safe-area-guide-extension')
    ).toBeInTheDocument();

    expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('canvas-ruler-guide-marker')
    ).not.toBeInTheDocument();
  });

  it('persists magnetic alignment independently of rulers and guides', async () => {
    const user = userEvent.setup();

    const first = renderWorkspace();

    const toggle = screen.getByRole('button', {
      name: 'Alineación magnética'
    });

    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem('kinetik.editor.snappingEnabled.v1')).toBe(
      'true'
    );

    expect(screen.queryByTestId('canvas-rulers')).not.toBeInTheDocument();

    expect(screen.queryByTestId('safe-area-guides')).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    first.unmount();

    renderWorkspace();

    expect(
      screen.getByRole('button', {
        name: 'Alineación magnética'
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('snaps a dragged element and removes the indicator after release', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Alineación magnética'
      })
    );

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 163.5, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((140 / 1080) * 100);

    expect(screen.getByTestId('element-snap-line-x')).toHaveStyle({
      left: '50%'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(image, 'pointerup', 163.5, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((140 / 1080) * 100);

    expect(
      screen.queryByTestId('element-snap-overlay')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('releases magnetic alignment when dragging away without releasing the pointer', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Alineación magnética'
      })
    );

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 163.5, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((140 / 1080) * 100);

    const line = screen.getByTestId('element-snap-line-x');

    expect(line).toHaveStyle({ left: '50%' });
    expect(line).toHaveClass('border-emerald-500');

    elementPointer(image, 'pointermove', 200, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((280 / 1080) * 100);

    expect(screen.queryByTestId('element-snap-line-x')).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(image, 'pointerup', 200, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((280 / 1080) * 100);

    expect(
      screen.queryByTestId('element-snap-overlay')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves free movement when magnetic alignment is disabled', () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 163.5, 180);
    elementPointer(image, 'pointerup', 163.5, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((134 / 1080) * 100);

    expect(screen.queryByTestId('element-snap-line-x')).not.toBeInTheDocument();
  });

  it('temporarily bypasses magnetic alignment using Alt', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Alineación magnética'
      })
    );

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);

    for (const type of ['pointermove', 'pointerup']) {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: 163.5,
        clientY: 180,
        button: 0,
        altKey: true
      });

      Object.defineProperties(event, {
        pointerId: { value: 1 },
        isPrimary: { value: true }
      });

      fireEvent(image, event);
    }

    expect(parseFloat(image.style.left)).toBeCloseTo((134 / 1080) * 100);

    expect(screen.queryByTestId('element-snap-line-x')).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Alineación magnética'
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it.each([true, false])(
    'aligns a dragged element only with a visible reference: %s',
    async (visible) => {
      const user = userEvent.setup();

      const composition = createComposition();

      renderWorkspace({
        ...composition,
        pages: composition.pages.map((page, index) =>
          index === 0
            ? {
                ...page,
                layers: page.layers
                  .filter(
                    (layer) =>
                      layer.element.id === shapeId ||
                      layer.element.id === imageElementId
                  )
                  .map((layer) =>
                    layer.element.id === shapeId
                      ? {
                          ...layer,
                          element: {
                            ...layer.element,
                            visible,
                            locked: true,
                            transform: {
                              x: 250,
                              y: 800,
                              width: 150,
                              height: 100,
                              rotation: 0
                            }
                          }
                        }
                      : layer
                  )
              }
            : page
        )
      });

      await user.click(
        screen.getByRole('button', {
          name: 'Alineación magnética'
        })
      );

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 337.5)
      );

      const image = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      });

      elementPointer(image, 'pointerdown', 130, 180);
      elementPointer(image, 'pointermove', 191, 180);

      const expectedX = visible ? 250 : 244;

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      if (visible) {
        const line = screen.getByTestId('element-snap-line-x');

        expect(parseFloat(line.style.left)).toBeCloseTo((250 / 1080) * 100);

        expect(line).toHaveClass('border-emerald-500');

        const spacing = screen.getByTestId('element-spacing-y');

        expect(spacing).toHaveTextContent('100 px');
        expect(spacing).toHaveClass('border-emerald-500');

        expect(
          screen.getByTestId('composition-content-clip')
        ).not.toContainElement(spacing);
      } else {
        expect(
          screen.queryByTestId('element-snap-line-x')
        ).not.toBeInTheDocument();
      }

      if (!visible) {
        expect(
          screen.queryByTestId('element-spacing-overlay')
        ).not.toBeInTheDocument();
      }

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(image, 'pointercancel', 191, 180);

      expect(
        screen.queryByTestId('element-spacing-overlay')
      ).not.toBeInTheDocument();

      expect(parseFloat(image.style.left)).toBeCloseTo(0);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(image, 'pointerdown', 130, 180);
      elementPointer(image, 'pointermove', 191, 180);

      elementPointer(image, 'pointerup', 191, 180);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(
        screen.queryByTestId('element-spacing-overlay')
      ).not.toBeInTheDocument();

      expect(
        screen.queryByTestId('element-snap-overlay')
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('dismisses insertion tools without modifying the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const trigger = screen.getByRole('button', {
      name: 'Textos'
    });

    expect(
      screen.queryByRole('dialog', {
        name: 'Insertar textos'
      })
    ).not.toBeInTheDocument();

    trigger.focus();

    await user.keyboard('{Enter}');

    expect(
      await screen.findByRole('dialog', {
        name: 'Insertar textos'
      })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Insertar textos'
        })
      ).not.toBeInTheDocument();

      expect(trigger).toHaveFocus();
    });

    await user.click(screen.getByRole('button', { name: 'Formas' }));

    expect(
      await screen.findByRole('dialog', {
        name: 'Insertar formas'
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByRole('dialog', {
        name: 'Insertar formas'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('disables insertion tools in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(screen.getByRole('button', { name: 'Textos' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Formas' })).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeEnabled();
  });

  it('closes and disables insertion tools while saving', async () => {
    const user = userEvent.setup();
    const composition = createComposition();
    const onSave = vi.fn();

    function view(pending: boolean) {
      return (
        <QueryClientProvider client={queryClient}>
          <WorkspaceHarness
            composition={composition}
            save={{
              pending,
              blocked: false,
              error: null,
              onSave
            }}
          />
        </QueryClientProvider>
      );
    }

    const { rerender } = render(view(false));

    await user.click(screen.getByRole('button', { name: 'Formas' }));

    expect(
      await screen.findByRole('dialog', {
        name: 'Insertar formas'
      })
    ).toBeInTheDocument();

    rerender(view(true));

    expect(
      screen.queryByRole('dialog', {
        name: 'Insertar formas'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Textos' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Formas' })).toBeDisabled();

    rerender(view(false));

    expect(screen.getByRole('button', { name: 'Formas' })).toBeEnabled();

    expect(
      screen.queryByRole('dialog', {
        name: 'Insertar formas'
      })
    ).not.toBeInTheDocument();
  });

  it('disables adding containers in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', { name: 'Agregar página' })
    ).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Página 1' })).toBeEnabled();
  });

  it('places the add button after the containers and scrolls to new pages', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const list = screen.getByRole('group', {
      name: 'Lista de páginas'
    });

    Object.defineProperty(list, 'scrollWidth', {
      configurable: true,
      value: 1000
    });

    Object.defineProperty(list, 'clientWidth', {
      configurable: true,
      value: 400
    });

    const getButtonLabels = () =>
      within(list)
        .getAllByRole('button')
        .filter(
          (button) =>
            button.hasAttribute('aria-pressed') ||
            button.getAttribute('aria-label') === 'Agregar página'
        )
        .map((button) => button.getAttribute('aria-label'));

    expect(getButtonLabels()).toEqual([
      'Página 1',
      'Página 2',
      'Agregar página'
    ]);

    expect(list.scrollLeft).toBe(0);

    await user.click(
      within(list).getByRole('button', {
        name: 'Agregar página'
      })
    );

    expect(getButtonLabels()).toEqual([
      'Página 1',
      'Página 2',
      'Página 3',
      'Agregar página'
    ]);

    expect(list.scrollLeft).toBe(600);

    expect(
      within(list).getByRole('button', { name: 'Página 3' })
    ).toHaveAttribute('aria-pressed', 'true');

    list.scrollLeft = 0;

    await user.click(within(list).getByRole('button', { name: 'Página 1' }));

    expect(list.scrollLeft).toBe(0);
  });

  it('discards an obsolete structure panel height', () => {
    const storageKey = 'kinetik.editor.structureHeight.v1';

    localStorage.setItem(storageKey, '96');

    try {
      renderWorkspace();

      expect(
        screen.getByRole('separator', {
          name: 'Ajustar altura del panel inferior'
        })
      ).toHaveAttribute('aria-valuenow', '160');

      expect(localStorage.getItem(storageKey)).toBeNull();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      localStorage.removeItem(storageKey);
    }
  });

  it('duplicates a page with its visual elements from the contextual menu', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Duplicar página'
      })
    );

    const list = within(
      screen.getByRole('group', {
        name: 'Lista de páginas'
      })
    );

    expect(
      list
        .getAllByRole('button')
        .filter(
          (button) =>
            button.hasAttribute('aria-pressed') ||
            button.getAttribute('aria-label') === 'Agregar página'
        )
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Página 1', 'Página 2', 'Página 3', 'Agregar página']);

    expect(list.getByRole('button', { name: 'Página 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('group', {
        name: 'Elementos de Página 2'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('previews scene duration during dragging and commits it on release', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const scene = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-scene-id]');

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    expect(scene).toHaveStyle({ width: '200px' });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 320, 100);

    expect(scene).toHaveStyle({ width: '320px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:08.0'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(handle, 'pointerup', 320, 100);

    expect(scene).toHaveStyle({ width: '320px' });

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('reduces an empty scene by dragging its trailing edge', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 120, 100);
    elementPointer(handle, 'pointerup', 120, 100);

    expect(
      screen
        .getByRole('button', { name: 'Escena 1' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '120px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:03.0'
    );
  });

  it('cancels temporal resizing using Escape', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 320, 100);

    fireEvent.keyDown(handle, { key: 'Escape' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.0'
    );

    elementPointer(handle, 'pointerup', 320, 100);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('cancels a scene resize when the pointer is cancelled', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 320, 100);
    elementPointer(handle, 'pointercancel', 320, 100);

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.0'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('limits scene resizing to the existing layer intervals', () => {
    const composition = createInitialComposition({
      contentType: 'REEL',
      mode: 'TEMPORAL'
    });

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.scenes[0].layers = [
      {
        element: shape,
        startMs: 1000,
        durationMs: 3000
      }
    ];

    renderWorkspace(composition);

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 80, 100);

    expect(screen.getByText('Límite de duración')).toBeInTheDocument();

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:04.0'
    );

    elementPointer(handle, 'pointerup', 80, 100);

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:04.0'
    );
  });

  it('adjusts scene duration using keyboard controls', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    fireEvent.keyDown(handle, {
      key: 'ArrowRight',
      shiftKey: true
    });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:06.0'
    );

    fireEvent.keyDown(handle, {
      key: 'ArrowLeft'
    });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.9'
    );
  });

  it('hides scene resize handles in read-only mode', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      }),
      false
    );

    expect(
      screen.queryByRole('button', {
        name: 'Ajustar duración de Escena 1'
      })
    ).not.toBeInTheDocument();
  });

  function createLayerTimelineComposition() {
    const composition = createInitialComposition(
      {
        contentType: 'REEL',
        mode: 'TEMPORAL'
      },
      () => firstPageId
    );

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.scenes = [
      {
        id: firstPageId,
        name: 'Escena 1',
        durationMs: 5000,
        layers: [
          {
            element: structuredClone(shape),
            startMs: 1000,
            durationMs: 2000
          }
        ]
      },
      {
        id: secondPageId,
        name: 'Escena 2',
        durationMs: 5000,
        layers: [
          {
            element: {
              ...structuredClone(shape),
              id: id(91),
              name: 'Segunda forma'
            },
            startMs: 500,
            durationMs: 1500
          }
        ]
      }
    ];

    return composition;
  }

  it('places visual layers above the main scene row with a sticky ruler', () => {
    renderWorkspace(createLayerTimelineComposition());

    const viewport = screen.getByRole('group', {
      name: 'Lista de escenas'
    });

    const ruler = screen.getByRole('group', {
      name: 'Regla temporal'
    });

    const layers = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const mainRow = viewport.querySelector('[data-timeline-main-row]');

    if (!mainRow) {
      throw new Error('Expected main timeline row.');
    }

    const content = viewport.querySelector('[data-timeline-content]');

    expect(content?.parentElement).toBe(viewport);

    expect(ruler.parentElement).toBe(content);
    expect(layers.parentElement).toBe(content);
    expect(mainRow.parentElement).toBe(content);

    expect(content).toContainElement(screen.getByTestId('timeline-playhead'));

    expect(ruler).toHaveClass('sticky', 'top-0');
    expect(viewport).toHaveClass('overflow-auto');

    expect(
      ruler.compareDocumentPosition(layers) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(
      layers.compareDocumentPosition(mainRow) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(
      within(mainRow as HTMLElement).getByRole('button', {
        name: 'Escena 1'
      })
    ).toBeInTheDocument();

    expect(viewport).not.toContainElement(
      screen.getByRole('group', {
        name: 'Controles temporales'
      })
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps timeline rows extended beyond the composition interval', () => {
    renderWorkspace(createLayerTimelineComposition());

    const layers = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const row = layers.querySelector('[data-timeline-row="0"]');

    expect(row).toHaveClass('h-7');
    expect(layers).toHaveStyle({ minWidth: '448px' });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    );

    fireEvent.change(
      screen.getByRole('slider', {
        name: 'Zoom temporal'
      }),
      {
        target: { value: '200' }
      }
    );

    expect(layers).toHaveStyle({ minWidth: '848px' });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('supports mixed element types in the same visual timeline row', async () => {
    const user = userEvent.setup();

    const composition = createLayerTimelineComposition();

    const text = createComposition().pages[0].layers.find(
      (layer) => layer.element.type === 'TEXT'
    )?.element;

    if (!text || text.type !== 'TEXT') {
      throw new Error('Expected a text fixture.');
    }

    composition.scenes[1].layers[0].element = {
      ...structuredClone(text),
      name: 'Texto temporal'
    };

    renderWorkspace(composition);

    const shapeBlock = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Rectángulo, Escena 1'
    });

    const textBlock = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Texto temporal, Escena 2'
    });

    expect(shapeBlock.parentElement).toBe(textBlock.parentElement);

    expect(shapeBlock).toHaveAttribute('data-timeline-element-type', 'SHAPE');

    expect(textBlock).toHaveAttribute('data-timeline-element-type', 'TEXT');

    expect(shapeBlock).toHaveClass('bg-slate-200');
    expect(textBlock).toHaveClass('bg-cyan-100');

    await user.click(textBlock);

    expect(textBlock).toHaveAttribute('aria-pressed', 'true');

    expect(textBlock).toHaveClass('bg-cyan-100', 'ring-primary', 'ring-2');

    expect(shapeBlock).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function getFirstTimelineLayer() {
    return screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Rectángulo, Escena 1'
    });
  }

  it.each([100, 200, 400])(
    'moves a timeline layer precisely at %i percent temporal zoom',
    (zoom) => {
      renderWorkspace(createLayerTimelineComposition());

      fireEvent.click(
        screen.getByRole('button', {
          name: 'Cambiar zoom a línea de tiempo'
        })
      );

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom temporal'
        }),
        {
          target: { value: String(zoom) }
        }
      );

      const layer = getFirstTimelineLayer();
      const pixelsPerSecond = (40 * zoom) / 100;

      elementPointer(layer, 'pointerdown', 100, 100);

      elementPointer(layer, 'pointermove', 100 + pixelsPerSecond, 100);

      expect(layer).toHaveAttribute('data-start-ms', '2000');
      expect(layer).toHaveAttribute('data-duration-ms', '2000');
      expect(layer).toHaveAttribute('data-timeline-dragging', 'true');

      expect(layer).toHaveStyle({
        left: `${pixelsPerSecond * 2}px`,
        width: `${pixelsPerSecond * 2}px`
      });

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(layer, 'pointerup', 100 + pixelsPerSecond, 100);

      expect(layer).toHaveAttribute('data-start-ms', '2000');
      expect(layer).toHaveAttribute('aria-pressed', 'true');

      expect(layer).not.toHaveAttribute('data-timeline-dragging');

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('limits horizontal layer movement to its owning scene', () => {
    renderWorkspace(createLayerTimelineComposition());

    const layer = getFirstTimelineLayer();

    elementPointer(layer, 'pointerdown', 100, 100);
    elementPointer(layer, 'pointermove', 900, 100);

    expect(layer).toHaveAttribute('data-start-ms', '3000');
    expect(layer).toHaveAttribute('data-duration-ms', '2000');

    elementPointer(layer, 'pointermove', -500, 100);

    expect(layer).toHaveAttribute('data-start-ms', '0');

    elementPointer(layer, 'pointerup', -500, 100);

    expect(layer).toHaveAttribute('data-start-ms', '0');
    expect(layer).toHaveAttribute('data-duration-ms', '2000');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it.each(['Escape', 'pointercancel'])(
    'cancels provisional timeline movement using %s',
    (method) => {
      renderWorkspace(createLayerTimelineComposition());

      const layer = getFirstTimelineLayer();

      elementPointer(layer, 'pointerdown', 100, 100);
      elementPointer(layer, 'pointermove', 140, 100);

      expect(layer).toHaveAttribute('data-start-ms', '2000');

      if (method === 'Escape') {
        fireEvent.keyDown(layer, { key: 'Escape' });
      } else {
        elementPointer(layer, 'pointercancel', 140, 100);
      }

      expect(layer).toHaveAttribute('data-start-ms', '1000');

      elementPointer(layer, 'pointerup', 140, 100);

      expect(layer).toHaveAttribute('data-start-ms', '1000');

      expect(layer).not.toHaveAttribute('data-timeline-dragging');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('selects timeline elements without moving them on a simple click', () => {
    renderWorkspace(createLayerTimelineComposition());

    const layer = getFirstTimelineLayer();

    elementPointer(layer, 'pointerdown', 100, 100);
    elementPointer(layer, 'pointermove', 102, 100);
    elementPointer(layer, 'pointerup', 102, 100);

    expect(layer).toHaveAttribute('aria-pressed', 'true');
    expect(layer).toHaveAttribute('data-start-ms', '1000');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it.each(['locked', 'read-only'])(
    'prevents timeline movement when the element is %s',
    (restriction) => {
      const composition = createLayerTimelineComposition();

      if (restriction === 'locked') {
        composition.scenes[0].layers[0].element.locked = true;
      }

      renderWorkspace(composition, restriction !== 'read-only');

      const layer = getFirstTimelineLayer();

      elementPointer(layer, 'pointerdown', 100, 100);
      elementPointer(layer, 'pointermove', 140, 100);
      elementPointer(layer, 'pointerup', 140, 100);

      expect(layer).toHaveAttribute('data-start-ms', '1000');
      expect(layer).not.toHaveAttribute('data-timeline-dragging');

      fireEvent.click(layer);

      expect(layer).toHaveAttribute('aria-pressed', 'true');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('accounts for horizontal scrolling during timeline movement', () => {
    renderWorkspace(createLayerTimelineComposition());

    const layer = getFirstTimelineLayer();

    const viewport = screen.getByRole('group', {
      name: 'Lista de escenas'
    });

    viewport.scrollLeft = 0;

    elementPointer(layer, 'pointerdown', 100, 100);

    viewport.scrollLeft = 40;

    elementPointer(layer, 'pointermove', 100, 100);

    expect(layer).toHaveAttribute('data-start-ms', '2000');

    elementPointer(layer, 'pointerup', 100, 100);

    expect(layer).toHaveAttribute('data-start-ms', '2000');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('selects the owning scene when dragging a layer from another scene', () => {
    renderWorkspace(createLayerTimelineComposition());

    const layer = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
    });

    elementPointer(layer, 'pointerdown', 220, 100);
    elementPointer(layer, 'pointermove', 260, 100);
    elementPointer(layer, 'pointerup', 260, 100);

    expect(layer).toHaveAttribute('data-start-ms', '6500');
    expect(layer).toHaveAttribute('data-duration-ms', '1500');
    expect(layer).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Segunda forma'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('represents scene layers using their absolute composition intervals', () => {
    renderWorkspace(createLayerTimelineComposition());

    const timeline = within(
      screen.getByRole('group', {
        name: 'Elementos de la línea de tiempo'
      })
    );

    const first = timeline.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Rectángulo, Escena 1'
    });

    const second = timeline.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
    });

    expect(first).toHaveStyle({
      left: '40px',
      width: '80px'
    });

    expect(second).toHaveStyle({
      left: '220px',
      width: '60px'
    });

    expect(first).toHaveAttribute('data-start-ms', '1000');
    expect(second).toHaveAttribute('data-start-ms', '5500');

    expect(first.parentElement).toBe(second.parentElement);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    );

    fireEvent.change(
      screen.getByRole('slider', {
        name: 'Zoom temporal'
      }),
      {
        target: { value: '200' }
      }
    );

    expect(first).toHaveStyle({
      left: '80px',
      width: '160px'
    });

    expect(second).toHaveStyle({
      left: '440px',
      width: '120px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('synchronizes timeline, scene, canvas and layer selection', async () => {
    const user = userEvent.setup();

    renderWorkspace(createLayerTimelineComposition());

    const first = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Rectángulo, Escena 1'
    });

    const second = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
    });

    await user.click(second);

    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(first).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Segunda forma'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      within(screen.getByRole('region', { name: 'Capas' })).getByRole(
        'button',
        { name: 'Segunda forma' }
      )
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(first);

    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(second).toHaveAttribute('aria-pressed', 'false');

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(first).toHaveAttribute('aria-pressed', 'false');

    await user.click(
      within(screen.getByRole('region', { name: 'Capas' })).getByRole(
        'button',
        { name: 'Rectángulo' }
      )
    );

    expect(first).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('updates following layer positions during scene resize previews', () => {
    renderWorkspace(createLayerTimelineComposition());

    const second = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
    });

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    expect(second).toHaveStyle({
      left: '220px',
      width: '60px'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', 240, 100);

    expect(second).toHaveStyle({
      left: '260px',
      width: '60px'
    });

    fireEvent.keyDown(handle, {
      key: 'Escape'
    });

    expect(second).toHaveStyle({
      left: '220px',
      width: '60px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('allows timeline layer selection in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createLayerTimelineComposition(), false);

    const layer = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Segunda forma, Escena 2'
    });

    expect(layer).toBeEnabled();

    await user.click(layer);

    expect(layer).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves static pages without timeline layer rows', () => {
    renderWorkspace();

    expect(
      screen.getByRole('group', {
        name: 'Lista de páginas'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('group', {
        name: 'Elementos de la línea de tiempo'
      })
    ).not.toBeInTheDocument();
  });

  it('zooms the timeline and ruler independently of the canvas', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const scene = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-scene-id]');

    const canvas = screen.getByTestId('composition-canvas');

    function getCanvasZoom() {
      return screen.getByRole('slider', {
        name: 'Zoom del lienzo'
      });
    }

    function getTimelineZoom() {
      return screen.getByRole('slider', {
        name: 'Zoom temporal'
      });
    }

    function selectTimelineZoom() {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Cambiar zoom a línea de tiempo'
        })
      );
    }

    function selectCanvasZoom() {
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Cambiar zoom a lienzo'
        })
      );
    }

    expect(getCanvasZoom()).toHaveValue('100');

    expect(
      screen.queryByRole('slider', {
        name: 'Zoom temporal'
      })
    ).not.toBeInTheDocument();

    expect(scene).toHaveStyle({ width: '200px' });

    fireEvent.change(getCanvasZoom(), {
      target: { value: '150' }
    });

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1.5');

    expect(scene).toHaveStyle({ width: '200px' });

    selectTimelineZoom();

    expect(getTimelineZoom()).toHaveValue('100');

    expect(
      screen.queryByRole('slider', {
        name: 'Zoom del lienzo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getAllByRole('slider', {
        name: /^(Zoom del lienzo|Zoom temporal)$/
      })
    ).toHaveLength(1);

    fireEvent.change(getTimelineZoom(), {
      target: { value: '200' }
    });

    expect(scene).toHaveStyle({ width: '400px' });

    expect(
      screen
        .getByRole('group', {
          name: 'Regla temporal'
        })
        .querySelector('[data-time-ms="1000"]')
    ).toHaveStyle({ left: '80px' });

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1.5');

    selectCanvasZoom();

    expect(getCanvasZoom()).toHaveValue('150');
    expect(scene).toHaveStyle({ width: '400px' });

    selectTimelineZoom();

    expect(getTimelineZoom()).toHaveValue('200');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Restablecer zoom temporal'
      })
    );

    expect(getTimelineZoom()).toHaveValue('100');
    expect(scene).toHaveStyle({ width: '200px' });

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1.5');

    fireEvent.change(getTimelineZoom(), {
      target: { value: '300' }
    });

    selectCanvasZoom();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ajustar al espacio disponible'
      })
    );

    expect(getCanvasZoom()).toHaveValue('100');
    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1');
    expect(scene).toHaveStyle({ width: '600px' });

    selectTimelineZoom();

    expect(getTimelineZoom()).toHaveValue('300');

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.0'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('uses the current timeline scale when resizing scenes', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    );

    const zoom = screen.getByRole('slider', {
      name: 'Zoom temporal'
    });

    fireEvent.change(zoom, {
      target: { value: '200' }
    });

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 400, 100);

    expect(zoom).toBeDisabled();

    elementPointer(handle, 'pointermove', 480, 100);

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:06.0'
    );

    elementPointer(handle, 'pointerup', 480, 100);

    expect(zoom).toBeEnabled();

    expect(
      screen
        .getByRole('button', { name: 'Escena 1' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '480px' });
  });

  it('allows timeline inspection in read-only mode', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      }),
      false
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    );

    const zoom = screen.getByRole('slider', {
      name: 'Zoom temporal'
    });

    expect(zoom).toBeEnabled();

    fireEvent.change(zoom, {
      target: { value: '500' }
    });

    expect(
      screen
        .getByRole('button', { name: 'Escena 1' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '1000px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.0'
    );
  });

  it('does not expose timeline zoom for static compositions', () => {
    renderWorkspace();

    expect(
      screen.getByRole('slider', {
        name: 'Zoom del lienzo'
      })
    ).toHaveValue('100');

    expect(
      screen.queryByRole('slider', {
        name: 'Zoom temporal'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    ).not.toBeInTheDocument();
  });

  it('preserves proportional widths for very short scenes at high zoom', () => {
    const composition = createInitialComposition({
      contentType: 'REEL',
      mode: 'TEMPORAL'
    });

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.scenes[0].durationMs = 100;

    renderWorkspace(composition);

    const scene = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-scene-id]');

    expect(scene).toHaveStyle({ width: '4px' });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cambiar zoom a línea de tiempo'
      })
    );

    fireEvent.change(
      screen.getByRole('slider', {
        name: 'Zoom temporal'
      }),
      {
        target: { value: '1000' }
      }
    );

    expect(scene).toHaveStyle({ width: '40px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:00.1'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('renders major and minor ruler ticks using the timeline scale', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const ruler = screen.getByRole('group', {
      name: 'Regla temporal'
    });

    const firstTick = ruler.querySelector('[data-time-ms="0"]');

    const minorTick = ruler.querySelector('[data-time-ms="500"]');

    const majorTick = ruler.querySelector('[data-time-ms="2000"]');

    expect(firstTick).toHaveStyle({ left: '0px' });

    expect(minorTick).toHaveStyle({ left: '20px' });

    expect(minorTick).toHaveAttribute('data-major-tick', 'false');

    expect(majorTick).toHaveStyle({ left: '80px' });

    expect(majorTick).toHaveAttribute('data-major-tick', 'true');

    expect(firstTick).toHaveClass('w-px');

    expect(firstTick?.firstElementChild).toHaveTextContent('0s');

    expect(firstTick?.firstElementChild).toHaveClass('left-0');

    expect(firstTick?.firstElementChild).not.toHaveClass('-translate-x-1/2');

    expect(majorTick).toHaveClass('w-px');

    expect(majorTick?.firstElementChild).toHaveTextContent('2s');

    expect(majorTick?.firstElementChild).toHaveClass(
      'left-1/2',
      '-translate-x-1/2'
    );

    expect(majorTick?.lastElementChild).toHaveClass('left-0', 'w-px');

    expect(minorTick?.children).toHaveLength(1);

    expect(
      screen.queryByRole('heading', {
        name: 'Línea de tiempo'
      })
    ).not.toBeInTheDocument();
  });

  it('does not render a temporal ruler for static compositions', () => {
    renderWorkspace();

    expect(
      screen.queryByRole('group', {
        name: 'Regla temporal'
      })
    ).not.toBeInTheDocument();
  });

  it('allows resizing an empty scene down to 100 milliseconds', () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    elementPointer(handle, 'pointerdown', 200, 100);
    elementPointer(handle, 'pointermove', -100, 100);

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:00.1'
    );

    elementPointer(handle, 'pointerup', -100, 100);

    expect(
      screen
        .getByRole('button', { name: 'Escena 1' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '4px' });

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('rejects manually entered scene durations below 100 milliseconds', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(input);
    await user.type(input, '0.05');

    await user.click(
      screen.getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(
      screen.getByText('La duración mínima es de 0,1 segundos.')
    ).toBeInTheDocument();

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:05.0'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('represents scene durations with proportional timeline widths', () => {
    const composition = createInitialComposition(
      {
        contentType: 'REEL',
        mode: 'TEMPORAL'
      },
      () => firstPageId
    );

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    renderWorkspace({
      ...composition,
      scenes: [
        {
          id: firstPageId,
          name: 'Escena 1',
          durationMs: 5000,
          layers: []
        },
        {
          id: secondPageId,
          name: 'Escena 2',
          durationMs: 8000,
          layers: []
        },
        {
          id: id(100),
          name: 'Escena 3',
          durationMs: 3000,
          layers: []
        }
      ]
    });

    expect(
      screen
        .getByRole('button', { name: 'Escena 1' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '200px' });

    expect(
      screen
        .getByRole('button', { name: 'Escena 2' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '320px' });

    expect(
      screen
        .getByRole('button', { name: 'Escena 3' })
        .closest('[data-scene-id]')
    ).toHaveStyle({ width: '120px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:16.0'
    );
  });

  it('updates timeline width when a scene duration changes', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const scene = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-scene-id]');

    expect(scene).toHaveStyle({ width: '200px' });

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(input);
    await user.type(input, '8');

    await user.click(
      screen.getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(scene).toHaveStyle({ width: '320px' });

    expect(screen.getByTestId('playback-duration')).toHaveTextContent(
      '00:08.0'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves the static page layout without temporal blocks', () => {
    renderWorkspace();

    const page = screen.getByRole('button', {
      name: 'Página 1'
    });

    expect(page.closest('[data-scene-id]')).toBeNull();

    expect(screen.queryByTestId('playback-duration')).not.toBeInTheDocument();

    expect(
      screen.queryByRole('group', {
        name: 'Controles de reproducción'
      })
    ).not.toBeInTheDocument();
  });

  it('edits a scene duration using its contextual menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Duración (s)'
    });

    expect(input).toHaveValue('5');

    await user.clear(input);

    await user.type(input, '7,5');

    await user.click(
      screen.getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(
      within(
        screen.getByRole('button', {
          name: 'Escena 1'
        })
      ).getByText('7.5 s')
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('rejects an invalid scene duration without changing the draft', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(input);

    await user.type(input, '0');

    await user.click(
      screen.getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(
      screen.getByText('Ingresá una duración válida en segundos.')
    ).toBeInTheDocument();

    expect(
      within(
        screen.getByRole('button', {
          name: 'Escena 1'
        })
      ).getByText('5 s')
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('disables scene duration editing in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      }),
      false
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    expect(
      screen.getByRole('textbox', {
        name: 'Duración (s)'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Aplicar'
      })
    ).toBeDisabled();
  });

  it('does not expose temporal duration controls for static pages', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    expect(
      screen.queryByRole('textbox', {
        name: 'Duración (s)'
      })
    ).not.toBeInTheDocument();
  });

  it('duplicates a temporal scene with its original duration', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Duplicar escena'
      })
    );

    const copy = screen.getByRole('button', {
      name: 'Escena 2'
    });

    expect(copy).toHaveAttribute('aria-pressed', 'true');
    expect(within(copy).getByText('5 s')).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('prevents duplication in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Duplicar página'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('duplicates an unselected page directly from its own menu', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const list = within(
      screen.getByRole('group', {
        name: 'Lista de páginas'
      })
    );

    const firstPage = list.getByRole('button', {
      name: 'Página 1'
    });

    const secondPage = list.getByRole('button', {
      name: 'Página 2'
    });

    expect(firstPage).toHaveAttribute('aria-pressed', 'true');
    expect(secondPage).toHaveAttribute('aria-pressed', 'false');

    expect(
      list.getByRole('button', { name: 'Acciones de Página 1' })
    ).toBeInTheDocument();

    await user.click(
      list.getByRole('button', { name: 'Acciones de Página 2' })
    );

    expect(firstPage).toHaveAttribute('aria-pressed', 'true');
    expect(secondPage).toHaveAttribute('aria-pressed', 'false');

    await user.click(
      screen.getByRole('button', {
        name: 'Duplicar página'
      })
    );

    const copy = list.getByRole('button', {
      name: 'Página 3'
    });

    expect(copy).toHaveAttribute('aria-pressed', 'true');
    expect(firstPage).toHaveAttribute('aria-pressed', 'false');

    expect(
      screen.getByText('No hay elementos en esta composición.')
    ).toBeInTheDocument();

    expect(
      list
        .getAllByRole('button')
        .filter((button) => button.hasAttribute('aria-pressed'))
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(['Página 1', 'Página 2', 'Página 3']);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('derives page labels from position without modifying stored names', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    renderWorkspace({
      ...composition,
      pages: [
        {
          ...composition.pages[1],
          name: 'Página 1 (copia)'
        },
        {
          ...composition.pages[0],
          name: 'Nombre personalizado'
        }
      ]
    });

    const first = screen.getByRole('button', {
      name: 'Página 1'
    });

    const second = screen.getByRole('button', {
      name: 'Página 2'
    });

    expect(first).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('heading', {
        name: 'Elementos de Página 1'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText('No hay elementos en esta composición.')
    ).toBeInTheDocument();

    await user.click(second);

    expect(
      screen.getByRole('group', {
        name: 'Elementos de Página 2'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('deletes the selected page after confirmation', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Eliminar página'
      })
    );

    const dialog = within(screen.getByRole('dialog', { name: /^¿Eliminar / }));

    expect(dialog.getByText('¿Eliminar Página 1?')).toBeInTheDocument();

    await user.click(
      dialog.getByRole('button', {
        name: 'Eliminar página'
      })
    );

    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.queryByRole('button', { name: 'Página 2' })
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('No hay elementos en esta composición.')
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves the active page when deleting another page', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 2'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Eliminar página'
      })
    );

    await user.click(
      within(screen.getByRole('dialog', { name: /^¿Eliminar / })).getByRole(
        'button',
        {
          name: 'Eliminar página'
        }
      )
    );

    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Página 2' })
    ).not.toBeInTheDocument();
  });

  it('cancels deletion without modifying the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Eliminar página'
      })
    );

    await user.click(
      within(screen.getByRole('dialog', { name: /^¿Eliminar / })).getByRole(
        'button',
        {
          name: 'Cancelar'
        }
      )
    );

    expect(
      screen.queryByRole('dialog', { name: /^¿Eliminar / })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Página 1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', { name: 'Página 2' })
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents deleting the only remaining scene', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Escena 1'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Eliminar escena'
      })
    ).toBeDisabled();

    expect(
      screen.getByText('Debe quedar al menos una escena.')
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents deleting containers in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Eliminar página'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('reorders pages by dragging while preserving selection', () => {
    renderWorkspace();

    const first = screen.getByRole('button', {
      name: 'Página 1'
    });

    const second = screen.getByRole('button', {
      name: 'Página 2'
    });

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    expect(first).toHaveAttribute('draggable', 'true');

    fireEvent.dragStart(first, { dataTransfer });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.drop(second, { dataTransfer });
    fireEvent.dragEnd(first, { dataTransfer });

    expect(first).toHaveAccessibleName('Página 2');
    expect(second).toHaveAccessibleName('Página 1');

    expect(first).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('group', {
        name: 'Elementos de Página 2'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('does not modify the composition when dragging is cancelled', () => {
    renderWorkspace();

    const first = screen.getByRole('button', {
      name: 'Página 1'
    });

    const second = screen.getByRole('button', {
      name: 'Página 2'
    });

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    fireEvent.dragStart(first, { dataTransfer });
    fireEvent.dragOver(second, { dataTransfer });
    fireEvent.dragEnd(first, { dataTransfer });

    expect(first).toHaveAccessibleName('Página 1');
    expect(second).toHaveAccessibleName('Página 2');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('supports keyboard reordering without additional controls', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const first = screen.getByRole('button', {
      name: 'Página 1'
    });

    await user.click(first);
    await user.keyboard('{Alt>}{ArrowRight}{/Alt}');

    expect(first).toHaveAccessibleName('Página 2');
    expect(first).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('prevents reordering in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', {
        name: 'Página 1'
      })
    ).toHaveAttribute('draggable', 'false');

    expect(
      screen.getByRole('button', {
        name: 'Página 2'
      })
    ).toHaveAttribute('draggable', 'false');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function elementPointer(
    target: HTMLElement,
    type: string,
    clientX: number,
    clientY: number,
    pointerId = 1,
    shiftKey = false
  ) {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY,
      shiftKey,
      button: 0
    });

    Object.defineProperties(event, {
      pointerId: { value: pointerId },
      isPrimary: { value: true }
    });

    fireEvent(target, event);
  }

  it.each([75, 100, 300])(
    'moves an element precisely at %i percent zoom',
    (zoom) => {
      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: String(zoom) }
        }
      );

      const canvas = screen.getByTestId('composition-canvas');

      const scale = zoom / 100;

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270 * scale, 337.5 * scale)
      );

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      elementPointer(element, 'pointerdown', 130, 90);

      elementPointer(
        element,
        'pointermove',
        130 + 27 * scale,
        90 + 33.75 * scale
      );

      expect(parseFloat(element.style.left)).toBeCloseTo(20);

      expect(parseFloat(element.style.top)).toBeCloseTo(20);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(
        element,
        'pointerup',
        130 + 27 * scale,
        90 + 33.75 * scale
      );

      expect(parseFloat(element.style.left)).toBeCloseTo(20);

      expect(parseFloat(element.style.top)).toBeCloseTo(20);

      expect(element).toHaveStyle({
        width: '20%',
        height: '20%',
        transform: 'rotate(15deg)'
      });

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it.each([
    {
      direction: 'left',
      x: -100,
      y: 400,
      expectedX: -100,
      expectedY: 400
    },
    {
      direction: 'right',
      x: 780,
      y: 400,
      expectedX: 780,
      expectedY: 400
    },
    {
      direction: 'top',
      x: 0,
      y: -100,
      expectedX: 0,
      expectedY: -100
    },
    {
      direction: 'bottom',
      x: 0,
      y: 1150,
      expectedX: 0,
      expectedY: 1150
    },
    {
      direction: 'far left',
      x: -5000,
      y: 400,
      expectedX: -336,
      expectedY: 400
    },
    {
      direction: 'far right',
      x: 5000,
      y: 400,
      expectedX: 1016,
      expectedY: 400
    },
    {
      direction: 'far top',
      x: 0,
      y: -5000,
      expectedX: 0,
      expectedY: -236
    },
    {
      direction: 'far bottom',
      x: 0,
      y: 5000,
      expectedX: 0,
      expectedY: 1286
    }
  ])(
    'allows bounded image overflow toward $direction',
    ({ x, y, expectedX, expectedY }) => {
      renderWorkspace();

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 337.5)
      );

      const image = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      });

      const initialClientX = 130;
      const initialClientY = 180;

      const finalClientX = initialClientX + x / 4;

      const finalClientY = initialClientY + (y - 400) / 4;

      elementPointer(image, 'pointerdown', initialClientX, initialClientY);

      elementPointer(image, 'pointermove', finalClientX, finalClientY);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(parseFloat(image.style.top)).toBeCloseTo((expectedY / 1350) * 100);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(image, 'pointerup', finalClientX, finalClientY);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(parseFloat(image.style.top)).toBeCloseTo((expectedY / 1350) * 100);

      expect(parseFloat(image.style.width)).toBeCloseTo((400 / 1080) * 100);

      expect(parseFloat(image.style.height)).toBeCloseTo((300 / 1350) * 100);

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it.each([
    {
      direction: 'top left',
      horizontal: -1,
      vertical: -1
    },
    {
      direction: 'top right',
      horizontal: 1,
      vertical: -1
    },
    {
      direction: 'bottom left',
      horizontal: -1,
      vertical: 1
    },
    {
      direction: 'bottom right',
      horizontal: 1,
      vertical: 1
    }
  ])(
    'keeps rotated elements reachable near the $direction corner',
    ({ horizontal, vertical }) => {
      renderWorkspace();

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 337.5)
      );

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      elementPointer(element, 'pointerdown', 130, 90);

      elementPointer(
        element,
        'pointermove',
        130 + horizontal * 2000,
        90 + vertical * 2000
      );

      elementPointer(
        element,
        'pointerup',
        130 + horizontal * 2000,
        90 + vertical * 2000
      );

      const x = (parseFloat(element.style.left) / 100) * 1080;

      const y = (parseFloat(element.style.top) / 100) * 1350;

      const centerX = x + 108;
      const centerY = y + 135;

      const cornerX = horizontal < 0 ? 64 : 1080 - 64;

      const cornerY = vertical < 0 ? 64 : 1350 - 64;

      const dx = cornerX - centerX;
      const dy = cornerY - centerY;

      const radians = (15 * Math.PI) / 180;

      const localX = dx * Math.cos(radians) + dy * Math.sin(radians);

      const localY = -dx * Math.sin(radians) + dy * Math.cos(radians);

      expect(Math.abs(localX)).toBeLessThanOrEqual(108.01);

      expect(Math.abs(localY)).toBeLessThanOrEqual(135.01);

      expect(element).toHaveStyle({
        width: '20%',
        height: '20%',
        transform: 'rotate(15deg)'
      });

      expect(element).toHaveAttribute('aria-pressed', 'true');

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('cancels a temporary element movement with Escape', () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalPosition = element.style.cssText;

    elementPointer(element, 'pointerdown', 130, 90);
    elementPointer(element, 'pointermove', 180, 140);

    expect(element.style.cssText).not.toBe(originalPosition);

    fireEvent.keyDown(element, {
      key: 'Escape'
    });

    expect(element.style.cssText).toBe(originalPosition);

    elementPointer(element, 'pointerup', 180, 140);

    expect(element.style.cssText).toBe(originalPosition);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('discards movement when a pointer is cancelled', () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalPosition = element.style.cssText;

    elementPointer(element, 'pointerdown', 130, 90);
    elementPointer(element, 'pointermove', 180, 140);
    elementPointer(element, 'pointercancel', 180, 140);

    expect(element.style.cssText).toBe(originalPosition);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not move elements after a simple pointer click', () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalPosition = element.style.cssText;

    elementPointer(element, 'pointerdown', 130, 90);
    elementPointer(element, 'pointermove', 131, 91);
    elementPointer(element, 'pointerup', 131, 91);

    expect(element).toHaveAttribute('aria-pressed', 'true');

    expect(element.style.cssText).toBe(originalPosition);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents direct element movement in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalPosition = element.style.cssText;

    elementPointer(element, 'pointerdown', 130, 90);
    elementPointer(element, 'pointermove', 180, 140);
    elementPointer(element, 'pointerup', 180, 140);

    expect(element.style.cssText).toBe(originalPosition);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('separates the selection overlay from clipped composition content', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    const content = screen.getByTestId('composition-content-clip');

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(canvas).toHaveClass('overflow-visible');
    expect(content).toHaveClass('overflow-hidden');
    expect(content).toContainElement(element);

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();

    await user.click(element);

    const overlay = screen.getByTestId('element-selection-overlay');

    const solid = screen.getByTestId('element-selection-solid');

    expect(canvas).toContainElement(overlay);

    expect(content).not.toContainElement(overlay);

    expect(overlay).toHaveAttribute('aria-hidden', 'true');

    expect(overlay).toHaveClass('pointer-events-none');

    expect(solid.style.cssText).toBe(element.style.cssText);

    expect(
      screen.queryByTestId('element-selection-overflow')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('tracks the selected element overflow during direct dragging', () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 105, 180);

    const dashed = screen.getByTestId('element-selection-overflow');

    const solid = screen.getByTestId('element-selection-solid');

    expect(dashed.style.cssText).toBe(image.style.cssText);

    expect(solid.style.cssText).toBe(image.style.cssText);

    expect(dashed.firstElementChild).toHaveClass('border-dashed');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(image, 'pointerup', 105, 180);

    expect(dashed.style.cssText).toBe(image.style.cssText);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    // Recuperar el elemento dentro del lienzo.

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 180, 180);
    elementPointer(image, 'pointerup', 180, 180);

    expect(
      screen.queryByTestId('element-selection-overflow')
    ).not.toBeInTheDocument();

    expect(screen.getByTestId('element-selection-solid')).toBeInTheDocument();
  });

  it('only displays overflow outlines for the visible selected element', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 105, 180);
    elementPointer(image, 'pointerup', 105, 180);

    expect(
      screen.getByTestId('element-selection-overflow')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();

    await user.click(image);

    expect(
      screen.getByTestId('element-selection-overflow')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(
      screen.queryByTestId('element-selection-overflow')
    ).not.toBeInTheDocument();

    expect(screen.getAllByTestId('element-selection-overlay')).toHaveLength(1);

    await user.click(image);

    await user.click(
      screen.getByRole('button', {
        name: 'Ocultar capa: Imagen de producto'
      })
    );

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();
  });

  it('clears the selection when clicking the empty workspace', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(screen.getByTestId('element-selection-overlay')).toBeInTheDocument();

    await user.click(screen.getByTestId('composition-stage'));

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves the selection outline while editing text', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const text = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    await user.dblClick(text);

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    const solid = screen.getByTestId('element-selection-solid');

    expect(solid.style.cssText).toBe(input.parentElement!.style.cssText);

    expect(solid.firstElementChild).toHaveClass('outline-selected-border');

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();
  });

  it('shows eight resize handles for each selected editable element', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    expect(
      screen.queryByRole('group', {
        name: 'Controles de redimensionamiento'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    let handles = screen.getByRole('group', {
      name: 'Controles de redimensionamiento'
    });

    expect(within(handles).getAllByRole('button')).toHaveLength(8);

    expect(screen.getByTestId('composition-content-clip')).not.toContainElement(
      handles
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByRole('group', {
        name: 'Controles de redimensionamiento'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Título'
      })
    );

    handles = screen.getByRole('group', {
      name: 'Controles de redimensionamiento'
    });

    expect(within(handles).getAllByRole('button')).toHaveLength(8);

    expect(
      within(handles).getByRole('button', {
        name: 'Redimensionar: borde superior'
      })
    ).toBeInTheDocument();

    expect(
      within(handles).getByRole('button', {
        name: 'Redimensionar: borde inferior'
      })
    ).toBeInTheDocument();
  });

  it.each([75, 100, 300])(
    'proportionally resizes an image from a corner at %i percent zoom',
    async (zoom) => {
      const user = userEvent.setup();

      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: String(zoom) }
        }
      );

      const canvas = screen.getByTestId('composition-canvas');

      const scale = zoom / 100;

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270 * scale, 337.5 * scale)
      );

      const image = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      });

      await user.click(image);

      const handle = screen.getByRole('button', {
        name: 'Redimensionar: esquina inferior derecha'
      });

      elementPointer(handle, 'pointerdown', 200, 225);

      elementPointer(
        handle,
        'pointermove',
        200 + 25 * scale,
        225 + 18.75 * scale
      );

      expect(parseFloat(image.style.width)).toBeCloseTo((500 / 1080) * 100);

      expect(parseFloat(image.style.height)).toBeCloseTo((375 / 1350) * 100);

      expect(parseFloat(image.style.left)).toBeCloseTo(0);

      expect(parseFloat(image.style.top)).toBeCloseTo((400 / 1350) * 100);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      expect(screen.getByTestId('element-selection-solid').style.cssText).toBe(
        image.style.cssText
      );

      elementPointer(
        handle,
        'pointerup',
        200 + 25 * scale,
        225 + 18.75 * scale
      );

      expect(parseFloat(image.style.width)).toBeCloseTo((500 / 1080) * 100);

      expect(parseFloat(image.style.height)).toBeCloseTo((375 / 1350) * 100);

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('resizes the left edge while keeping the opposite edge fixed', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    await user.click(image);

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde izquierdo'
    });

    elementPointer(handle, 'pointerdown', 100, 180);
    elementPointer(handle, 'pointermove', 125, 180);
    elementPointer(handle, 'pointerup', 125, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((100 / 1080) * 100);

    expect(parseFloat(image.style.width)).toBeCloseTo((300 / 1080) * 100);

    expect(parseFloat(image.style.height)).toBeCloseTo((300 / 1350) * 100);

    expect(parseFloat(image.style.top)).toBeCloseTo((400 / 1350) * 100);
  });

  it('resizes a rotated shape along its local axes', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const shape = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(shape);

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    const radians = (15 * Math.PI) / 180;

    const dx = 27 * Math.cos(radians);
    const dy = 27 * Math.sin(radians);

    elementPointer(handle, 'pointerdown', 180, 120);

    elementPointer(handle, 'pointermove', 180 + dx, 120 + dy);

    elementPointer(handle, 'pointerup', 180 + dx, 120 + dy);

    expect(parseFloat(shape.style.width)).toBeCloseTo((324 / 1080) * 100);

    expect(parseFloat(shape.style.height)).toBeCloseTo(20);

    expect(parseFloat(shape.style.left)).toBeCloseTo(
      ((108 + 54 * Math.cos(radians) - 54) / 1080) * 100
    );

    expect(parseFloat(shape.style.top)).toBeCloseTo(
      ((135 + 54 * Math.sin(radians)) / 1350) * 100
    );

    expect(shape.style.transform).toBe('rotate(15deg)');
  });

  it('cancels temporary resizing with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    await user.click(image);

    const originalGeometry = image.style.cssText;

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    elementPointer(handle, 'pointerdown', 200, 180);
    elementPointer(handle, 'pointermove', 250, 180);

    expect(image.style.cssText).not.toBe(originalGeometry);

    fireEvent.keyDown(handle, {
      key: 'Escape'
    });

    expect(image.style.cssText).toBe(originalGeometry);

    elementPointer(handle, 'pointerup', 250, 180);

    expect(image.style.cssText).toBe(originalGeometry);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents resize handles from inverting an element', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    await user.click(image);

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    elementPointer(handle, 'pointerdown', 200, 180);
    elementPointer(handle, 'pointermove', -500, 180);
    elementPointer(handle, 'pointerup', -500, 180);

    expect(parseFloat(image.style.width)).toBeCloseTo((16 / 1080) * 100);

    expect(parseFloat(image.style.height)).toBeCloseTo((300 / 1350) * 100);
  });

  it('does not expose resize handles in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    expect(screen.getByTestId('element-selection-solid')).toBeInTheDocument();

    expect(
      screen.queryByRole('group', {
        name: 'Controles de redimensionamiento'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it.each([
    {
      mode: 'Encajar',
      initialFit: 'contain',
      expectedFit: 'fill',
      expectedMode: 'Estirar'
    },
    {
      mode: 'Rellenar',
      initialFit: 'cover',
      expectedFit: 'cover',
      expectedMode: 'Rellenar'
    },
    {
      mode: 'Estirar',
      initialFit: 'fill',
      expectedFit: 'fill',
      expectedMode: 'Estirar'
    }
  ])(
    'keeps media content fitted during resizing in $mode mode',
    async ({ mode, initialFit, expectedFit, expectedMode }) => {
      const user = userEvent.setup();

      renderWorkspace();

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 337.5)
      );

      const frame = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      });

      await user.click(frame);

      await chooseMediaFit(user, mode);

      const image = frame.querySelector('img')!;

      const originalSource = image.getAttribute('src');

      expect(image.style.objectFit).toBe(initialFit);

      const handle = screen.getByRole('button', {
        name: 'Redimensionar: borde derecho'
      });

      elementPointer(handle, 'pointerdown', 200, 180);

      elementPointer(handle, 'pointermove', 250, 180);

      expect(image.style.objectFit).toBe(expectedFit);

      expectMediaFit(expectedMode);

      elementPointer(handle, 'pointerup', 250, 180);

      expect(image.style.objectFit).toBe(expectedFit);

      expect(frame.querySelector('img')).toBe(image);

      expect(image.getAttribute('src')).toBe(originalSource);

      expect(parseFloat(frame.style.width)).toBeCloseTo((600 / 1080) * 100);

      expect(parseFloat(frame.style.height)).toBeCloseTo((300 / 1350) * 100);
    }
  );

  it('restores the original media fit when resizing is cancelled', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const frame = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    await user.click(frame);

    const image = frame.querySelector('img')!;

    const originalGeometry = frame.style.cssText;

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    expect(image.style.objectFit).toBe('contain');

    elementPointer(handle, 'pointerdown', 200, 180);
    elementPointer(handle, 'pointermove', 250, 180);

    expect(image.style.objectFit).toBe('fill');

    fireEvent.keyDown(handle, {
      key: 'Escape'
    });

    elementPointer(handle, 'pointerup', 250, 180);

    expect(image.style.objectFit).toBe('contain');

    expect(frame.style.cssText).toBe(originalGeometry);

    expectMediaFit('Encajar');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps the complete video fitted while directly resizing its frame', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${videoAsset.name}`
      })
    );

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 480)
    );

    const frame = screen.getByRole('button', {
      name: `Seleccionar en lienzo: ${videoAsset.name}`
    });

    const video = frame.querySelector('video')!;

    const originalSource = video.getAttribute('src');

    expect(video.style.objectFit).toBe('contain');

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    elementPointer(handle, 'pointerdown', 200, 180);
    elementPointer(handle, 'pointermove', 250, 180);
    elementPointer(handle, 'pointerup', 250, 180);

    expect(video.style.objectFit).toBe('fill');

    expect(frame.querySelector('video')).toBe(video);

    expect(video.getAttribute('src')).toBe(originalSource);

    expectMediaFit('Estirar');
  });

  it.each([75, 100, 300])(
    'scales text geometry and typography proportionally at %i percent zoom',
    async (zoom) => {
      const user = userEvent.setup();

      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: String(zoom) }
        }
      );

      const canvas = screen.getByTestId('composition-canvas');

      const scale = zoom / 100;

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270 * scale, 337.5 * scale)
      );

      const text = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      });

      await user.click(text);

      const handle = screen.getByRole('button', {
        name: 'Redimensionar: esquina inferior derecha'
      });

      elementPointer(handle, 'pointerdown', 200, 75);

      elementPointer(
        handle,
        'pointermove',
        200 + 25 * scale,
        75 + 6.25 * scale
      );

      expect(parseFloat(text.style.width)).toBeCloseTo((500 / 1080) * 100);

      expect(parseFloat(text.style.height)).toBeCloseTo((125 / 1350) * 100);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('60');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(handle, 'pointerup', 200 + 25 * scale, 75 + 6.25 * scale);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('60');

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it.each([
    {
      direction: 'derecho',
      delta: -50,
      expectedX: 0
    },
    {
      direction: 'izquierdo',
      delta: 50,
      expectedX: 200
    }
  ])(
    'reflows text without scaling the font when resizing the $direction edge',
    async ({ direction, delta, expectedX }) => {
      const user = userEvent.setup();

      const originalBounds = Element.prototype.getBoundingClientRect;

      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          if (
            this instanceof HTMLDivElement &&
            this.dataset.editorTextMeasure === 'true'
          ) {
            const width = parseFloat(this.style.width);

            const fontSize = parseFloat(this.style.fontSize);

            const lineHeight = Number(this.style.lineHeight);

            const lines = Math.max(
              1,
              Math.ceil(((this.textContent ?? '').length * 10) / width)
            );

            return new DOMRect(0, 0, width, lines * fontSize * lineHeight);
          }

          if (
            this instanceof HTMLDivElement &&
            this.dataset.editorTextNaturalWidth === 'true'
          ) {
            return new DOMRect(0, 0, (this.textContent ?? '').length * 10, 58);
          }

          return originalBounds.call(this);
        }
      );

      renderWorkspace();

      const canvas = screen.getByTestId('composition-canvas');

      Object.defineProperty(canvas, 'getBoundingClientRect', {
        configurable: true,
        writable: true,
        value: () => new DOMRect(100, 50, 270, 337.5)
      });

      const text = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      });

      await user.click(text);

      const handle = screen.getByRole('button', {
        name: `Redimensionar: borde ${direction}`
      });

      elementPointer(handle, 'pointerdown', 200, 60);

      elementPointer(handle, 'pointermove', 200 + delta, 60);

      elementPointer(handle, 'pointerup', 200 + delta, 60);

      expect(parseFloat(text.style.width)).toBeCloseTo((200 / 1080) * 100);

      expect(parseFloat(text.style.left)).toBeCloseTo((expectedX / 1080) * 100);

      expect(parseFloat(text.style.height)).toBeCloseTo((116 / 1350) * 100);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('48');

      // Continuar escribiendo debe conservar el ancho manual.

      await user.dblClick(text);

      const input = screen.getByRole('textbox', {
        name: 'Editar contenido del texto'
      });

      expect(
        screen.queryByRole('group', {
          name: 'Controles de redimensionamiento'
        })
      ).not.toBeInTheDocument();

      fireEvent.change(input, {
        target: {
          value: 'x'.repeat(20)
        }
      });

      fireEvent.change(input, {
        target: {
          value: 'x'.repeat(60)
        }
      });

      const frame = input.parentElement!;

      expect(parseFloat(frame.style.width)).toBeCloseTo((200 / 1080) * 100);

      expect(parseFloat(frame.style.height)).toBeCloseTo((173 / 1350) * 100);

      fireEvent.keyDown(input, {
        key: 'Escape'
      });

      expect(
        within(
          screen.getByRole('group', {
            name: 'Controles de redimensionamiento'
          })
        ).getAllByRole('button')
      ).toHaveLength(8);

      expect(document.querySelector('[data-editor-text-measure]')).toBeNull();
    }
  );

  it('restores text typography and geometry when cancelling a corner resize', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const text = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    await user.click(text);

    const originalGeometry = text.style.cssText;

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: esquina inferior derecha'
    });

    elementPointer(handle, 'pointerdown', 200, 75);

    elementPointer(handle, 'pointermove', 250, 100);

    expect(text.style.cssText).not.toBe(originalGeometry);

    fireEvent.keyDown(handle, {
      key: 'Escape'
    });

    elementPointer(handle, 'pointerup', 250, 100);

    expect(text.style.cssText).toBe(originalGeometry);

    expect(
      screen.getByRole('textbox', {
        name: 'Tamaño de letra (px)'
      })
    ).toHaveValue('48');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('restores the original text size when returning the pointer to its starting position', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const text = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    await user.click(text);

    const originalGeometry = text.style.cssText;

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: esquina inferior derecha'
    });

    elementPointer(handle, 'pointerdown', 200, 75);
    elementPointer(handle, 'pointermove', 250, 100);

    expect(text.style.cssText).not.toBe(originalGeometry);

    elementPointer(handle, 'pointermove', 200, 75);

    expect(text.style.cssText).toBe(originalGeometry);

    expect(
      screen.getByRole('textbox', {
        name: 'Tamaño de letra (px)'
      })
    ).toHaveValue('48');

    elementPointer(handle, 'pointerup', 200, 75);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it.each([
    {
      direction: 'superior',
      delta: -10,
      expectedY: -40,
      expectedHeight: 140,
      expectedFont: 58.33
    },
    {
      direction: 'inferior',
      delta: 10,
      expectedY: 0,
      expectedHeight: 140,
      expectedFont: 58.33
    },
    {
      direction: 'superior',
      delta: 10,
      expectedY: 40,
      expectedHeight: 60,
      expectedFont: 28.8
    },
    {
      direction: 'inferior',
      delta: -10,
      expectedY: 4,
      expectedHeight: 60,
      expectedFont: 28.8
    }
  ])(
    'adapts text vertically without changing its width using the $direction edge and delta $delta',
    async ({ direction, delta, expectedY, expectedHeight, expectedFont }) => {
      const user = userEvent.setup();

      const originalBounds = Element.prototype.getBoundingClientRect;

      // Simular la redistribucion del texto.
      // Las fuentes mayores requieren dos lineas.

      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          if (
            this instanceof HTMLDivElement &&
            this.dataset.editorTextMeasure === 'true'
          ) {
            const width = parseFloat(this.style.width);
            const fontSize = parseFloat(this.style.fontSize);
            const lineHeight = Number(this.style.lineHeight);

            const lines = fontSize > 50 ? 2 : 1;

            return new DOMRect(0, 0, width, lines * fontSize * lineHeight);
          }

          return originalBounds.call(this);
        }
      );

      renderWorkspace();

      const canvas = screen.getByTestId('composition-canvas');

      Object.defineProperty(canvas, 'getBoundingClientRect', {
        configurable: true,
        writable: true,
        value: () => new DOMRect(100, 50, 270, 337.5)
      });

      const text = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      });

      await user.click(text);

      const handle = screen.getByRole('button', {
        name: `Redimensionar: borde ${direction}`
      });

      const initialClientY = direction === 'superior' ? 50 : 75;

      function expectGeometry() {
        expect(parseFloat(text.style.width)).toBeCloseTo((400 / 1080) * 100);

        expect(parseFloat(text.style.height)).toBeCloseTo(
          (expectedHeight / 1350) * 100
        );

        expect(parseFloat(text.style.left)).toBeCloseTo(0);

        expect(parseFloat(text.style.top)).toBeCloseTo(
          (expectedY / 1350) * 100
        );
      }

      function expectFont() {
        const input = screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        }) as HTMLInputElement;

        const fontSize = Number(input.value.replace(',', '.'));

        expect(fontSize).toBeCloseTo(expectedFont, 1);
      }

      elementPointer(handle, 'pointerdown', 150, initialClientY);

      elementPointer(handle, 'pointermove', 150, initialClientY + delta);

      expectGeometry();
      expectFont();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(handle, 'pointerup', 150, initialClientY + delta);

      expectGeometry();
      expectFont();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

      expect(document.querySelector('[data-editor-text-measure]')).toBeNull();
    }
  );

  it.each([75, 100, 300])(
    'rotates an element around its center at %i percent zoom',
    async (zoom) => {
      const user = userEvent.setup();

      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: {
            value: String(zoom)
          }
        }
      );

      const scale = zoom / 100;

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270 * scale, 337.5 * scale)
      );

      await openPosition(user);

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      const handle = screen.getByRole('button', {
        name: 'Rotar elemento'
      });

      const centerX = 100 + 54 * scale;
      const centerY = 50 + 67.5 * scale;
      const radius = 50 * scale;

      expect(element.style.transform).toBe('rotate(15deg)');

      elementPointer(handle, 'pointerdown', centerX, centerY + radius);

      elementPointer(handle, 'pointermove', centerX - radius, centerY);

      expect(element).toHaveStyle({
        left: '10%',
        top: '10%',
        width: '20%',
        height: '20%',
        transform: 'rotate(105deg)'
      });

      expect(screen.getByTestId('element-rotation-angle')).toHaveTextContent(
        '105°'
      );

      expect(
        screen.getByRole('textbox', {
          name: 'Rotación (°)'
        })
      ).toHaveValue('105');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(handle, 'pointerup', centerX - radius, centerY);

      expect(element.style.transform).toBe('rotate(105deg)');

      expect(
        screen.getByRole('textbox', {
          name: 'Rotación (°)'
        })
      ).toHaveValue('105');

      expect(
        screen.queryByTestId('element-rotation-angle')
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('snaps rotation to fifteen degree increments with Shift', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const handle = screen.getByRole('button', {
      name: 'Rotar elemento'
    });

    const centerX = 154;
    const centerY = 117.5;
    const radius = 50;

    const radians = (108 * Math.PI) / 180;

    const targetX = centerX + radius * Math.cos(radians);

    const targetY = centerY + radius * Math.sin(radians);

    elementPointer(handle, 'pointerdown', centerX, centerY + radius);

    elementPointer(handle, 'pointermove', targetX, targetY, 1, true);

    expect(element.style.transform).toBe('rotate(30deg)');

    elementPointer(handle, 'pointerup', targetX, targetY, 1, true);

    expect(element.style.transform).toBe('rotate(30deg)');
  });

  it('cancels a direct rotation with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const handle = screen.getByRole('button', {
      name: 'Rotar elemento'
    });

    const originalStyle = element.style.cssText;

    elementPointer(handle, 'pointerdown', 154, 167.5);

    elementPointer(handle, 'pointermove', 104, 117.5);

    expect(element.style.transform).toBe('rotate(105deg)');

    fireEvent.keyDown(handle, {
      key: 'Escape'
    });

    elementPointer(handle, 'pointerup', 104, 117.5);

    expect(element.style.cssText).toBe(originalStyle);

    expect(
      screen.queryByTestId('element-rotation-angle')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('shows the rotation handle only for editable selected elements', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    const handle = screen.getByRole('button', {
      name: 'Rotar elemento'
    });

    expect(handle).toBeInTheDocument();

    expect(screen.getByTestId('composition-content-clip')).not.toContainElement(
      handle
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();

    const text = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    await user.dblClick(text);

    expect(
      screen.getByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();
  });

  it('does not expose direct rotation in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();
  });

  it.each([75, 100, 300])(
    'moves a selected element one pixel with arrow keys at %i percent zoom',
    async (zoom) => {
      const user = userEvent.setup();

      renderWorkspace();

      fireEvent.change(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        }),
        {
          target: { value: String(zoom) }
        }
      );

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      await user.click(element);

      await user.keyboard('{ArrowRight}{ArrowDown}');

      expect(parseFloat(element.style.left)).toBeCloseTo((109 / 1080) * 100);

      expect(parseFloat(element.style.top)).toBeCloseTo((136 / 1350) * 100);

      expect(element.style.transform).toBe('rotate(15deg)');

      expect(element.style.width).toBe('20%');
      expect(element.style.height).toBe('20%');

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

      await user.keyboard('{ArrowLeft}{ArrowUp}');

      expect(parseFloat(element.style.left)).toBeCloseTo(10);

      expect(parseFloat(element.style.top)).toBeCloseTo(10);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('moves elements ten pixels with Shift and arrow keys', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    await user.keyboard('{Shift>}{ArrowRight}{ArrowUp}{/Shift}');

    expect(parseFloat(element.style.left)).toBeCloseTo((118 / 1080) * 100);

    expect(parseFloat(element.style.top)).toBeCloseTo((125 / 1350) * 100);

    expect(element.style.transform).toBe('rotate(15deg)');
  });

  it('moves elements selected from the layers panel', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const layer = within(
      screen.getByRole('region', {
        name: 'Capas'
      })
    ).getByRole('button', {
      name: 'Rectángulo'
    });

    await user.click(layer);

    await user.keyboard('{ArrowRight}');

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(parseFloat(element.style.left)).toBeCloseTo((109 / 1080) * 100);

    expect(layer).toHaveAttribute('aria-pressed', 'true');
  });

  it('clears the element selection with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    expect(element).toHaveAttribute('aria-pressed', 'true');

    await user.keyboard('{Escape}');

    expect(element).toHaveAttribute('aria-pressed', 'false');

    expect(
      screen.queryByTestId('element-selection-overlay')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not move elements using arrow keys in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const originalStyle = element.style.cssText;

    await user.keyboard('{ArrowRight}{Shift>}{ArrowDown}{/Shift}');

    expect(element.style.cssText).toBe(originalStyle);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not move hidden elements with the keyboard', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const layer = screen.getByRole('button', {
      name: 'Forma oculta (oculto)'
    });

    await user.click(layer);

    await user.keyboard('{ArrowRight}{ArrowDown}');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not intercept arrow keys in numeric fields or zoom controls', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalStyle = element.style.cssText;

    const input = screen.getByRole('textbox', {
      name: 'Horizontal (px)'
    });

    await user.click(input);
    await user.keyboard('{ArrowLeft}{ArrowRight}');

    const slider = screen.getByRole('slider', {
      name: 'Zoom del lienzo'
    });

    fireEvent.keyDown(slider, {
      key: 'ArrowRight'
    });

    expect(element.style.cssText).toBe(originalStyle);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not intercept browser keyboard shortcuts', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const originalStyle = element.style.cssText;

    for (const modifier of ['altKey', 'ctrlKey', 'metaKey'] as const) {
      const allowed = fireEvent.keyDown(element, {
        key: 'ArrowLeft',
        [modifier]: true
      });

      expect(allowed).toBe(true);
    }

    expect(element.style.cssText).toBe(originalStyle);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('respects the visible canvas boundary without creating redundant changes', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    composition.pages[0]!.layers[0]!.element.transform = {
      ...shape.transform,
      x: -152,
      rotation: 0
    };

    renderWorkspace(composition);

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const originalStyle = element.style.cssText;

    await user.keyboard('{Shift>}{ArrowLeft}{/Shift}');

    expect(element.style.cssText).toBe(originalStyle);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');

    expect(parseFloat(element.style.left)).toBeCloseTo((-151 / 1080) * 100);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('synchronizes position fields during dragging and restores them on Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    const canvas = screen.getByTestId('composition-canvas');

    Object.defineProperty(canvas, 'getBoundingClientRect', {
      configurable: true,
      writable: true,
      value: () => new DOMRect(100, 50, 270, 337.5)
    });

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const horizontal = screen.getByRole('textbox', {
      name: 'Horizontal (px)'
    });

    const vertical = screen.getByRole('textbox', {
      name: 'Vertical (px)'
    });

    expect(horizontal).toHaveValue('108');
    expect(vertical).toHaveValue('135');

    elementPointer(element, 'pointerdown', 150, 115);
    elementPointer(element, 'pointermove', 175, 140);

    expect(horizontal).toHaveValue('208');
    expect(vertical).toHaveValue('235');

    expect(horizontal).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    fireEvent.keyDown(element, {
      key: 'Escape'
    });

    elementPointer(element, 'pointerup', 175, 140);

    expect(horizontal).toHaveValue('108');
    expect(vertical).toHaveValue('135');
    expect(horizontal).toBeEnabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    // Repetir y confirmar el movimiento.

    elementPointer(element, 'pointerdown', 150, 115);
    elementPointer(element, 'pointermove', 175, 140);
    elementPointer(element, 'pointerup', 175, 140);

    expect(horizontal).toHaveValue('208');
    expect(vertical).toHaveValue('235');
    expect(horizontal).toBeEnabled();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('synchronizes dimensions during direct resizing', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    composition.pages[0]!.layers[0]!.element.transform = {
      ...shape.transform,
      rotation: 0
    };

    renderWorkspace(composition);

    await openPosition(user);

    const canvas = screen.getByTestId('composition-canvas');

    Object.defineProperty(canvas, 'getBoundingClientRect', {
      configurable: true,
      writable: true,
      value: () => new DOMRect(100, 50, 270, 337.5)
    });

    const width = screen.getByRole('textbox', {
      name: 'Ancho (px)'
    });

    const height = screen.getByRole('textbox', {
      name: 'Alto (px)'
    });

    const handle = screen.getByRole('button', {
      name: 'Redimensionar: borde derecho'
    });

    expect(width).toHaveValue('216');
    expect(height).toHaveValue('270');

    elementPointer(handle, 'pointerdown', 181, 117.5);
    elementPointer(handle, 'pointermove', 206, 117.5);

    expect(width).toHaveValue('316');
    expect(height).toHaveValue('270');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(handle, 'pointerup', 206, 117.5);

    expect(width).toHaveValue('316');
    expect(height).toHaveValue('270');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('constrains numeric position and size changes to the visible canvas boundary', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    composition.pages[0]!.layers[0]!.element.transform = {
      ...shape.transform,
      rotation: 0
    };

    renderWorkspace(composition);

    await openPosition(user);

    await enterPositionValue(user, 'Horizontal (px)', '-9999');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('-152');

    await enterPositionValue(user, 'Vertical (px)', '-9999');

    expect(
      screen.getByRole('textbox', {
        name: 'Vertical (px)'
      })
    ).toHaveValue('-206');

    await enterPositionValue(user, 'Ancho (px)', '100');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('-36');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('100');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('constrains numeric rotation using the same visible canvas boundary', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    composition.pages[0]!.layers[0]!.element.transform = {
      x: -180,
      y: 300,
      width: 250,
      height: 100,
      rotation: 0
    };

    renderWorkspace(composition);

    await openPosition(user);

    await enterPositionValue(user, 'Rotación (°)', '90');

    expect(
      screen.getByRole('textbox', {
        name: 'Rotación (°)'
      })
    ).toHaveValue('90');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('-111');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('250');

    expect(
      screen.getByRole('textbox', {
        name: 'Alto (px)'
      })
    ).toHaveValue('100');
  });

  function createSafeAreaTransformComposition(
    defaultPolicy: 'ENFORCE' | 'WARN' | 'FREE' = 'ENFORCE',
    explicitPolicy?: 'ENFORCE' | 'WARN' | 'FREE'
  ): StaticCompositionDocument {
    const composition = createComposition();

    return {
      ...composition,
      safeArea: {
        enabled: true,
        defaultPolicy,
        margins: {
          top: 0.1,
          bottom: 0.1,
          left: 0.1,
          right: 0.1
        }
      },
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === shapeId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  ...(explicitPolicy === undefined
                    ? {}
                    : { safeAreaPolicy: explicitPolicy }),
                  transform: {
                    ...layer.element.transform,
                    rotation: 0
                  }
                }
              }
            : layer
        )
      }))
    };
  }

  it.each([
    ['ENFORCE', undefined, 108, 135],
    ['WARN', undefined, 107, 134],
    ['FREE', undefined, 107, 134],
    ['ENFORCE', 'WARN', 107, 134],
    ['ENFORCE', 'FREE', 107, 134],
    ['FREE', 'ENFORCE', 108, 135]
  ] as const)(
    'applies the safe area keyboard policy %s with override %s',
    async (policy, override, expectedX, expectedY) => {
      const user = userEvent.setup();

      renderWorkspace(createSafeAreaTransformComposition(policy, override));

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      await user.click(element);

      await user.keyboard('{ArrowLeft}{ArrowUp}');

      expect(parseFloat(element.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(parseFloat(element.style.top)).toBeCloseTo(
        (expectedY / 1350) * 100
      );

      if (expectedX === 108 && expectedY === 135) {
        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      } else {
        expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
      }
    }
  );

  it('limits accelerated keyboard movement to safe area boundaries', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaTransformComposition());

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    await user.keyboard('{ArrowRight}{Shift>}{ArrowLeft}{ArrowUp}{/Shift}');

    expect(parseFloat(element.style.left)).toBeCloseTo(10);
    expect(parseFloat(element.style.top)).toBeCloseTo(10);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('constrains numeric coordinates to the inherited safe area', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaTransformComposition());

    await openPosition(user);

    await enterPositionValue(user, 'Horizontal (px)', '-9999');

    await enterPositionValue(user, 'Vertical (px)', '-9999');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('108');

    expect(
      screen.getByRole('textbox', {
        name: 'Vertical (px)'
      })
    ).toHaveValue('135');

    await enterPositionValue(user, 'Horizontal (px)', '9999');

    await enterPositionValue(user, 'Vertical (px)', '9999');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('756');

    expect(
      screen.getByRole('textbox', {
        name: 'Vertical (px)'
      })
    ).toHaveValue('945');
  });

  it('rejects numeric dimensions that introduce a safe area conflict', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaTransformComposition());

    await openPosition(user);

    await enterPositionValue(user, 'Ancho (px)', '1000');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('216');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await enterPositionValue(user, 'Ancho (px)', '500');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('500');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('adjusts numeric rotation to preserve the safe area', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaTransformComposition());

    await openPosition(user);

    await enterPositionValue(user, 'Rotación (°)', '90');

    expect(
      screen.getByRole('textbox', {
        name: 'Rotación (°)'
      })
    ).toHaveValue('90');

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toHaveValue('135');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('216');

    expect(
      screen.getByRole('textbox', {
        name: 'Alto (px)'
      })
    ).toHaveValue('270');
  });

  it('allows reducing an existing safe area size conflict', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaTransformComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === shapeId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  transform: {
                    ...layer.element.transform,
                    width: 1000
                  }
                }
              }
            : layer
        )
      }))
    });

    await openPosition(user);

    await enterPositionValue(user, 'Ancho (px)', '900');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('900');

    expect(
      screen.getByRole('img', {
        name: 'No cabe en la zona segura: Rectángulo'
      })
    ).toBeVisible();

    await enterPositionValue(user, 'Ancho (px)', '800');

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveValue('800');

    expect(
      screen.queryByRole('img', {
        name: 'No cabe en la zona segura: Rectángulo'
      })
    ).not.toBeInTheDocument();
  });

  it.each([
    ['ENFORCE', undefined, 864],
    ['WARN', undefined, 1000],
    ['FREE', undefined, 1000],
    ['ENFORCE', 'WARN', 1000],
    ['ENFORCE', 'FREE', 1000],
    ['FREE', 'ENFORCE', 864]
  ] as const)(
    'applies the safe area direct resize policy %s with override %s',
    async (policy, override, expectedWidth) => {
      const user = userEvent.setup();

      renderWorkspace(createSafeAreaTransformComposition(policy, override));

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 1080, 1350)
      );

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      await user.click(element);

      const handle = screen.getByRole('button', {
        name: /borde derecho/i
      });

      fireEvent.pointerDown(handle, {
        pointerId: 1,
        button: 0,
        isPrimary: true,
        clientX: 324,
        clientY: 270
      });

      fireEvent.pointerMove(handle, {
        pointerId: 1,
        clientX: 1108,
        clientY: 270
      });

      expect(parseFloat(element.style.width)).toBeCloseTo(
        (expectedWidth / 1080) * 100,
        3
      );

      expect(parseFloat(element.style.left)).toBeCloseTo(10);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      fireEvent.pointerUp(handle, {
        pointerId: 1,
        clientX: 1108,
        clientY: 270
      });

      expect(parseFloat(element.style.width)).toBeCloseTo(
        (expectedWidth / 1080) * 100,
        3
      );

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('preserves the opposite edge when directly resizing into a safe area margin', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaTransformComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === shapeId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  transform: {
                    ...layer.element.transform,
                    x: 400
                  }
                }
              }
            : layer
        )
      }))
    });

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 1080, 1350)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const handle = screen.getByRole('button', {
      name: /borde derecho/i
    });

    fireEvent.pointerDown(handle, {
      pointerId: 1,
      button: 0,
      isPrimary: true,
      clientX: 616,
      clientY: 270
    });

    fireEvent.pointerMove(handle, {
      pointerId: 1,
      clientX: 1116,
      clientY: 270
    });

    expect(parseFloat(element.style.left)).toBeCloseTo((400 / 1080) * 100);

    expect(parseFloat(element.style.width)).toBeCloseTo((572 / 1080) * 100, 3);

    fireEvent.pointerUp(handle, {
      pointerId: 1,
      clientX: 1116,
      clientY: 270
    });

    expect(parseFloat(element.style.left)).toBeCloseTo((400 / 1080) * 100);

    expect(parseFloat(element.style.width)).toBeCloseTo((572 / 1080) * 100, 3);
  });

  it.each([
    ['ENFORCE', 135],
    ['WARN', 108],
    ['FREE', 108]
  ] as const)(
    'applies the safe area direct rotation policy %s',
    async (policy, expectedX) => {
      const user = userEvent.setup();

      renderWorkspace(createSafeAreaTransformComposition(policy));

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 1080, 1350)
      );

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      await user.click(element);

      const handle = screen.getByRole('button', {
        name: /rotar|girar|rotación/i
      });

      fireEvent.pointerDown(handle, {
        pointerId: 1,
        button: 0,
        isPrimary: true,
        clientX: 316,
        clientY: 270
      });

      fireEvent.pointerMove(handle, {
        pointerId: 1,
        clientX: 216,
        clientY: 370
      });

      expect(element.style.transform).toBe('rotate(90deg)');

      expect(parseFloat(element.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      fireEvent.pointerUp(handle, {
        pointerId: 1,
        clientX: 216,
        clientY: 370
      });

      expect(element.style.transform).toBe('rotate(90deg)');

      expect(parseFloat(element.style.left)).toBeCloseTo(
        (expectedX / 1080) * 100
      );

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  function createSafeAreaTextComposition(
    policy: 'ENFORCE' | 'WARN' | 'FREE' = 'ENFORCE',
    override?: 'ENFORCE' | 'WARN' | 'FREE',
    enabled = true,
    widthMode: 'AUTO' | 'FIXED' = 'AUTO'
  ): StaticCompositionDocument {
    const composition = createSafeAreaTransformComposition(policy);

    const source = composition.pages[0]?.layers.find(
      (layer) => layer.element.type === 'TEXT'
    );

    if (!source) {
      throw new Error('Expected a text element in the fixture.');
    }

    return {
      ...composition,
      safeArea: {
        ...composition.safeArea,
        enabled
      },
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.type === 'TEXT' &&
          layer.element.id === source.element.id
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  name: 'Texto de prueba',
                  safeAreaPolicy: override,
                  transform: {
                    ...layer.element.transform,
                    x: widthMode === 'AUTO' ? 800 : 650,
                    y: 1100,
                    width: widthMode === 'AUTO' ? 100 : 300,
                    height: 80,
                    rotation: 0
                  },
                  properties: {
                    ...layer.element.properties,
                    text: 'Texto inicial',
                    fontSize: 40,
                    widthMode
                  }
                }
              }
            : layer
        )
      }))
    };
  }

  function mockSafeAreaTextMeasurement(height = 200) {
    return vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        if (this.dataset.editorTextNaturalWidth !== undefined) {
          return new DOMRect(0, 0, 1200, 80);
        }

        if (this.dataset.editorTextMeasure !== undefined) {
          return new DOMRect(0, 0, parseFloat(this.style.width), height);
        }

        return new DOMRect(0, 0, 0, 0);
      });
  }

  it.each([
    ['ENFORCE', undefined, true, 864, 108, 1015],
    ['WARN', undefined, true, 1080, 800, 1100],
    ['FREE', undefined, true, 1080, 800, 1100],
    ['ENFORCE', 'WARN', true, 1080, 800, 1100],
    ['ENFORCE', 'FREE', true, 1080, 800, 1100],
    ['FREE', 'ENFORCE', true, 864, 108, 1015],
    ['ENFORCE', undefined, false, 1080, 800, 1100]
  ] as const)(
    'applies the safe area automatic text layout policy %s with override %s and activation %s',
    async (policy, override, enabled, width, x, y) => {
      const user = userEvent.setup();

      const measurement = mockSafeAreaTextMeasurement();

      try {
        renderWorkspace(
          createSafeAreaTextComposition(policy, override, enabled)
        );

        await user.dblClick(
          screen.getByRole('button', {
            name: 'Seleccionar en lienzo: Texto de prueba'
          })
        );

        const input = screen.getByRole('textbox', {
          name: 'Editar contenido del texto'
        });

        const content =
          'Un título más largo que necesita distribuirse en varias líneas';

        fireEvent.change(input, {
          target: {
            value: content
          }
        });

        expect(input).toHaveValue(content);

        fireEvent.blur(input);

        const element = screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Texto de prueba'
        });

        expect(parseFloat(element.style.width)).toBeCloseTo(
          (width / 1080) * 100
        );

        expect(parseFloat(element.style.height)).toBeCloseTo(
          (200 / 1350) * 100
        );

        expect(parseFloat(element.style.left)).toBeCloseTo((x / 1080) * 100);

        expect(parseFloat(element.style.top)).toBeCloseTo((y / 1350) * 100);

        expect(
          screen.getByRole('textbox', {
            name: 'Tamaño de letra (px)'
          })
        ).toHaveValue('40');
      } finally {
        measurement.mockRestore();
      }
    }
  );

  it('preserves fixed text width while adjusting its safe area position', async () => {
    const user = userEvent.setup();

    const measurement = mockSafeAreaTextMeasurement();

    try {
      renderWorkspace(
        createSafeAreaTextComposition('ENFORCE', undefined, true, 'FIXED')
      );

      await user.dblClick(
        screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Texto de prueba'
        })
      );

      const input = screen.getByRole('textbox', {
        name: 'Editar contenido del texto'
      });

      fireEvent.change(input, {
        target: {
          value: 'Texto de ancho fijo con varias líneas'
        }
      });

      fireEvent.blur(input);

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Texto de prueba'
      });

      expect(parseFloat(element.style.width)).toBeCloseTo((300 / 1080) * 100);

      expect(parseFloat(element.style.left)).toBeCloseTo((650 / 1080) * 100);

      expect(parseFloat(element.style.top)).toBeCloseTo((1015 / 1350) * 100);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('40');
    } finally {
      measurement.mockRestore();
    }
  });

  it('preserves text content and reports an unresolved safe area conflict', async () => {
    const user = userEvent.setup();

    const measurement = mockSafeAreaTextMeasurement(1500);

    try {
      renderWorkspace(createSafeAreaTextComposition());

      await user.dblClick(
        screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Texto de prueba'
        })
      );

      const input = screen.getByRole('textbox', {
        name: 'Editar contenido del texto'
      });

      const content = 'Contenido que no cabe en la zona segura';

      fireEvent.change(input, {
        target: {
          value: content
        }
      });

      expect(input).toHaveValue(content);

      fireEvent.blur(input);

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Texto de prueba'
      });

      expect(element).toHaveTextContent(content);

      expect(parseFloat(element.style.height)).toBeCloseTo((1500 / 1350) * 100);

      expect(
        screen.getByRole('img', {
          name: 'No cabe en la zona segura: Texto de prueba'
        })
      ).toBeVisible();

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('40');
    } finally {
      measurement.mockRestore();
    }
  });

  it('adapts text to safe area margins after changing its font size', async () => {
    const user = userEvent.setup();

    const measurement = mockSafeAreaTextMeasurement();

    try {
      renderWorkspace(createSafeAreaTextComposition());

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Texto de prueba'
      });

      await user.click(element);

      const fontSize = screen.getByRole('textbox', {
        name: 'Tamaño de letra (px)'
      });

      await user.clear(fontSize);
      await user.type(fontSize, '80{Enter}');

      expect(fontSize).toHaveValue('80');

      expect(parseFloat(element.style.width)).toBeCloseTo(80);

      expect(parseFloat(element.style.left)).toBeCloseTo(10);

      expect(parseFloat(element.style.top)).toBeCloseTo((1015 / 1350) * 100);
    } finally {
      measurement.mockRestore();
    }
  });

  function createSafeAreaCorrectionComposition(
    policy: 'ENFORCE' | 'WARN' | 'FREE' = 'ENFORCE',
    width = 216,
    x = 40,
    y = 60,
    locked = false
  ): StaticCompositionDocument {
    const composition = createSafeAreaTransformComposition(policy);

    return {
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === shapeId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  locked,
                  transform: {
                    ...layer.element.transform,
                    width,
                    x,
                    y
                  }
                }
              }
            : layer
        )
      }))
    };
  }

  it.each(['ENFORCE', 'WARN'] as const)(
    'offers safe area correction without changing the inherited %s policy',
    async (policy) => {
      const user = userEvent.setup();

      renderWorkspace(createSafeAreaCorrectionComposition(policy));

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      });

      await user.click(element);

      await user.click(
        screen.getByRole('button', {
          name: 'Más opciones del elemento'
        })
      );

      expect(
        screen.getByRole('radio', {
          name: 'Usar regla general'
        })
      ).toBeChecked();

      await user.click(
        screen.getByRole('button', {
          name: 'Ajustar a los márgenes'
        })
      );

      expect(parseFloat(element.style.left)).toBeCloseTo(10);
      expect(parseFloat(element.style.top)).toBeCloseTo(10);
      expect(parseFloat(element.style.width)).toBeCloseTo(20);

      expect(
        screen.getByRole('radio', {
          name: 'Usar regla general'
        })
      ).toBeChecked();

      expect(
        screen.queryByTestId('element-safe-area-diagnostic')
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole('button', {
          name: 'Ajustar a los márgenes'
        })
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('proportionally corrects an oversized shape inside the safe area', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createSafeAreaCorrectionComposition('ENFORCE', 1000, 108, 135)
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    await user.click(
      screen.getByRole('button', {
        name: 'Más opciones del elemento'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Ajustar a los márgenes'
      })
    );

    expect(parseFloat(element.style.width)).toBeCloseTo(80);

    expect(parseFloat(element.style.height)).toBeCloseTo(
      ((270 * 0.864) / 1350) * 100
    );

    expect(parseFloat(element.style.left)).toBeCloseTo(10);

    expect(
      screen.queryByTestId('element-safe-area-diagnostic')
    ).not.toBeInTheDocument();
  });

  it.each([
    ['FREE', 40, 60, false],
    ['ENFORCE', 108, 135, false],
    ['ENFORCE', 40, 60, true]
  ] as const)(
    'does not expose unnecessary or unavailable safe area correction for %s at %i,%i with lock %s',
    async (policy, x, y, locked) => {
      const user = userEvent.setup();

      renderWorkspace(
        createSafeAreaCorrectionComposition(policy, 216, x, y, locked)
      );

      await user.click(
        screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Rectángulo'
        })
      );

      await user.click(
        screen.getByRole('button', {
          name: 'Más opciones del elemento'
        })
      );

      expect(
        screen.queryByRole('button', {
          name: 'Ajustar a los márgenes'
        })
      ).not.toBeInTheDocument();
    }
  );

  it('corrects oversized text without losing its content', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaTextComposition();

    const measurement = mockSafeAreaTextMeasurement();

    measurement.mockImplementation(function (this: HTMLElement) {
      if (this.dataset.editorTextNaturalWidth !== undefined) {
        return new DOMRect(0, 0, 1200, 80);
      }

      if (this.dataset.editorTextMeasure !== undefined) {
        return new DOMRect(
          0,
          0,
          parseFloat(this.style.width),
          Math.round(parseFloat(this.style.fontSize) * 37.5)
        );
      }

      return new DOMRect(0, 0, 0, 0);
    });

    try {
      renderWorkspace({
        ...composition,
        pages: composition.pages.map((page) => ({
          ...page,
          layers: page.layers.map((layer) =>
            layer.element.type === 'TEXT' &&
            layer.element.name === 'Texto de prueba'
              ? {
                  ...layer,
                  element: {
                    ...layer.element,
                    transform: {
                      ...layer.element.transform,
                      height: 1500
                    }
                  }
                }
              : layer
          )
        }))
      });

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Texto de prueba'
      });

      await user.click(element);

      await user.click(
        screen.getByRole('button', {
          name: 'Más opciones del elemento'
        })
      );

      await user.click(
        screen.getByRole('button', {
          name: 'Ajustar a los márgenes'
        })
      );

      expect(element).toHaveTextContent('Texto inicial');

      expect(parseFloat(element.style.height)).toBeCloseTo(80);
      expect(parseFloat(element.style.top)).toBeCloseTo(10);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('28,8');

      expect(
        screen.queryByTestId('element-safe-area-diagnostic')
      ).not.toBeInTheDocument();
    } finally {
      measurement.mockRestore();
    }
  });

  it('preserves the original text if safe area correction fails', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaTextComposition();

    const measurement = mockSafeAreaTextMeasurement(1500);

    try {
      renderWorkspace({
        ...composition,
        pages: composition.pages.map((page) => ({
          ...page,
          layers: page.layers.map((layer) =>
            layer.element.type === 'TEXT' &&
            layer.element.name === 'Texto de prueba'
              ? {
                  ...layer,
                  element: {
                    ...layer.element,
                    transform: {
                      ...layer.element.transform,
                      height: 1500
                    }
                  }
                }
              : layer
          )
        }))
      });

      const element = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Texto de prueba'
      });

      await user.click(element);

      await user.click(
        screen.getByRole('button', {
          name: 'Más opciones del elemento'
        })
      );

      await user.click(
        screen.getByRole('button', {
          name: 'Ajustar a los márgenes'
        })
      );

      expect(
        screen.getByText(
          /No se pudo ajustar el elemento sin conservar un conflicto/
        )
      ).toBeVisible();

      expect(element).toHaveTextContent('Texto inicial');

      expect(parseFloat(element.style.height)).toBeCloseTo((1500 / 1350) * 100);

      expect(
        screen.getByRole('textbox', {
          name: 'Tamaño de letra (px)'
        })
      ).toHaveValue('40');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      measurement.mockRestore();
    }
  });

  it('applies a safe area profile from the general contextual menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaTransformComposition('ENFORCE'));

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalPosition = {
      x: element.style.left,
      y: element.style.top
    };

    await user.click(
      screen.getByRole('button', {
        name: 'Configurar zona segura'
      })
    );

    const profile = screen.getByRole('combobox', {
      name: 'Perfil de márgenes'
    });

    expect(profile).toHaveValue('CUSTOM');

    expect(
      screen.queryByRole('option', {
        name: 'Reels orgánicos'
      })
    ).not.toBeInTheDocument();

    await user.selectOptions(profile, 'DESIGN_5_PERCENT');

    expect(profile).toHaveValue('DESIGN_5_PERCENT');

    expect(screen.getByTestId('safe-area-margin-top')).toHaveTextContent(
      '67,5 px'
    );

    expect(screen.getByTestId('safe-area-margin-left')).toHaveTextContent(
      '54 px'
    );

    expect(
      screen.getByRole('combobox', {
        name: 'Regla general de zona segura'
      })
    ).toHaveValue('ENFORCE');

    expect(
      screen.getByRole('checkbox', {
        name: 'Activar zona segura'
      })
    ).toBeChecked();

    expect(element.style.left).toBe(originalPosition.x);
    expect(element.style.top).toBe(originalPosition.y);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it.each([
    [true, true],
    [false, true],
    [false, false]
  ])(
    'shows safe area shading with activation=%s and editing=%s',
    async (enabled, canEdit) => {
      const user = userEvent.setup();

      localStorage.removeItem('kinetik.editor.guidesVisible.v1');
      localStorage.removeItem('kinetik.editor.safeAreaShading.v1');

      const composition = createComposition();

      composition.safeArea = {
        ...composition.safeArea,
        enabled,
        margins: {
          top: 0.1,
          bottom: 0.2,
          left: 0.05,
          right: 0.15
        }
      };

      renderWorkspace(composition, canEdit);

      expect(screen.queryByTestId('safe-area-shading')).not.toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: 'Configurar zona segura'
        })
      );

      const checkbox = screen.getByRole('checkbox', {
        name: 'Sombrear márgenes'
      });

      expect(checkbox).toBeEnabled();

      await user.click(checkbox);

      expect(checkbox).toBeChecked();

      expect(screen.getByTestId('safe-area-shading')).toHaveClass(
        'pointer-events-none'
      );

      expect(screen.getByTestId('safe-area-shade-top')).toHaveStyle({
        height: '10%'
      });

      expect(screen.getByTestId('safe-area-shade-bottom')).toHaveStyle({
        height: '20%'
      });

      expect(screen.getByTestId('safe-area-shade-left')).toHaveStyle({
        width: '5%',
        top: '10%',
        bottom: '20%'
      });

      expect(screen.getByTestId('safe-area-shade-right')).toHaveStyle({
        width: '15%',
        top: '10%',
        bottom: '20%'
      });

      expect(localStorage.getItem('kinetik.editor.safeAreaShading.v1')).toBe(
        'true'
      );

      await user.keyboard('{Escape}');

      const guidesButton = screen.getByRole('button', {
        name: 'Mostrar guías de zona segura'
      });

      expect(guidesButton).toHaveAttribute('aria-pressed', 'true');

      await user.click(guidesButton);

      expect(screen.queryByTestId('safe-area-shading')).not.toBeInTheDocument();

      await user.click(guidesButton);

      expect(screen.getByTestId('safe-area-shading')).toBeInTheDocument();

      expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();

      localStorage.removeItem('kinetik.editor.guidesVisible.v1');
      localStorage.removeItem('kinetik.editor.safeAreaShading.v1');
    }
  );

  it('starts with the automatic canvas fit', () => {
    renderWorkspace();

    const slider = screen.getByRole('slider', {
      name: 'Zoom del lienzo'
    });

    const canvas = screen.getByTestId('composition-canvas');

    expect(slider).toHaveValue('100');
    expect(slider).toHaveAttribute(
      'aria-valuetext',
      '100% del ajuste automático'
    );

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1');

    expect(
      screen.getByRole('button', {
        name: 'Ajustar al espacio disponible'
      })
    ).toBeDisabled();
  });

  it('changes zoom without modifying composition coordinates or dirty state', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    await user.click(
      screen.getByRole('button', {
        name: 'Acercar lienzo'
      })
    );

    expect(
      screen.getByRole('slider', {
        name: 'Zoom del lienzo'
      })
    ).toHaveValue('101');

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1.01');

    expect(canvas.style.aspectRatio).toBe('1080 / 1350');

    expect(element).toHaveStyle({
      left: '10%',
      top: '10%',
      width: '20%',
      height: '20%',
      transform: 'rotate(15deg)'
    });

    expect(element).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Ajustar al espacio disponible'
      })
    );

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1');
  });

  it('supports arbitrary zoom percentages with one-percent increments', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const slider = screen.getByRole('slider', {
      name: 'Zoom del lienzo'
    });

    const canvas = screen.getByTestId('composition-canvas');

    expect(slider).toHaveAttribute('min', '75');
    expect(slider).toHaveAttribute('max', '300');
    expect(slider).toHaveAttribute('step', '1');

    fireEvent.change(slider, {
      target: { value: '87' }
    });

    expect(slider).toHaveValue('87');

    expect(slider).toHaveAttribute(
      'aria-valuetext',
      '87% del ajuste automático'
    );

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('0.87');

    await user.click(
      screen.getByRole('button', {
        name: 'Acercar lienzo'
      })
    );

    expect(slider).toHaveValue('88');

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('0.88');

    await user.click(
      screen.getByRole('button', {
        name: 'Alejar lienzo'
      })
    );

    expect(slider).toHaveValue('87');

    await user.click(
      screen.getByRole('button', {
        name: 'Ajustar al espacio disponible'
      })
    );

    expect(slider).toHaveValue('100');

    expect(canvas.style.getPropertyValue('--editor-zoom')).toBe('1');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('enforces zoom limits in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    const slider = screen.getByRole('slider', {
      name: 'Zoom del lienzo'
    });

    const zoomOut = screen.getByRole('button', {
      name: 'Alejar lienzo'
    });

    const zoomIn = screen.getByRole('button', {
      name: 'Acercar lienzo'
    });

    fireEvent.change(slider, {
      target: { value: '76' }
    });

    await user.click(zoomOut);

    expect(slider).toHaveValue('75');
    expect(zoomOut).toBeDisabled();
    expect(zoomIn).toBeEnabled();

    fireEvent.change(slider, {
      target: { value: '299' }
    });

    await user.click(zoomIn);

    expect(slider).toHaveValue('300');
    expect(zoomIn).toBeDisabled();
    expect(zoomOut).toBeEnabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves zoom when changing the active page', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const slider = screen.getByRole('slider', {
      name: 'Zoom del lienzo'
    });

    fireEvent.change(slider, {
      target: { value: '85' }
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Página 2'
      })
    );

    expect(slider).toHaveValue('85');

    expect(
      screen
        .getByTestId('composition-canvas')
        .style.getPropertyValue('--editor-zoom')
    ).toBe('0.85');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('previews a background color without changing the saved composition', async () => {
    const user = userEvent.setup();
    const composition = createComposition();

    renderWorkspace(composition);

    const canvas = screen.getByTestId('composition-canvas');
    const originalBackground = canvas.style.backgroundColor;

    expect(
      screen.queryByRole('dialog', {
        name: 'Editar color de fondo'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    const hex = within(picker).getByRole('textbox', {
      name: 'Hexadecimal'
    });

    fireEvent.change(hex, {
      target: { value: '#336699' }
    });

    expect(canvas.style.backgroundColor).toBe('rgb(51, 102, 153)');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(
      within(picker).getByRole('button', {
        name: 'Cancelar'
      })
    );

    await waitFor(() => {
      expect(picker).not.toBeInTheDocument();
    });

    expect(canvas.style.backgroundColor).toBe(originalBackground);
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('commits valid background colors and remembers recently used colors', async () => {
    const user = userEvent.setup();

    localStorage.removeItem('kinetik.recentColors.v1');

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    const hex = within(picker).getByRole('textbox', {
      name: 'Hexadecimal'
    });

    fireEvent.change(hex, {
      target: { value: '#ZZZZZZ' }
    });

    const confirm = within(picker).getByRole('button', {
      name: 'Confirmar'
    });

    expect(confirm).toBeDisabled();

    fireEvent.change(hex, {
      target: { value: '#A1B2C3' }
    });

    expect(confirm).toBeEnabled();

    await user.click(confirm);

    await waitFor(() => {
      expect(picker).not.toBeInTheDocument();
    });

    expect(canvas.style.backgroundColor).toBe('rgb(161, 178, 195)');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(localStorage.getItem('kinetik.recentColors.v1')).toBe('["#A1B2C3"]');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const reopened = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    expect(
      within(reopened).getByRole('button', {
        name: 'Usar color #A1B2C3'
      })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(reopened).not.toBeInTheDocument();
    });

    expect(canvas.style.backgroundColor).toBe('rgb(161, 178, 195)');

    localStorage.removeItem('kinetik.recentColors.v1');
  });

  it('allows selecting another color from pure black using the color wheel', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    const hex = within(picker).getByRole('textbox', {
      name: 'Hexadecimal'
    });

    const brightness = within(picker).getByRole('slider', {
      name: 'Brillo'
    });

    fireEvent.change(hex, {
      target: { value: '#000000' }
    });

    expect(hex).toHaveValue('#000000');
    expect(brightness).toHaveValue('0');

    fireEvent.keyDown(
      within(picker).getByRole('button', {
        name: 'Rueda cromática'
      }),
      {
        key: 'ArrowUp',
        shiftKey: true
      }
    );

    expect(hex).not.toHaveValue('#000000');
    expect(brightness).toHaveValue('100');

    await user.click(
      within(picker).getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps only six recent colors and moves reused colors to the front', async () => {
    const user = userEvent.setup();
    const storageKey = 'kinetik.recentColors.v1';

    localStorage.setItem(
      storageKey,
      JSON.stringify([
        '#111111',
        '#222222',
        '#333333',
        '#444444',
        '#555555',
        '#666666',
        '#777777'
      ])
    );

    try {
      renderWorkspace();

      await user.click(
        screen.getByRole('button', {
          name: 'Editar color de fondo'
        })
      );

      let picker = await screen.findByRole('dialog', {
        name: 'Editar color de fondo'
      });

      expect(
        within(picker).getAllByRole('button', {
          name: /^Usar color /
        })
      ).toHaveLength(6);

      fireEvent.change(
        within(picker).getByRole('textbox', {
          name: 'Hexadecimal'
        }),
        { target: { value: '#ABCDEF' } }
      );

      await user.click(
        within(picker).getByRole('button', {
          name: 'Confirmar'
        })
      );

      expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([
        '#ABCDEF',
        '#111111',
        '#222222',
        '#333333',
        '#444444',
        '#555555'
      ]);

      await user.click(
        screen.getByRole('button', {
          name: 'Editar color de fondo'
        })
      );

      picker = await screen.findByRole('dialog', {
        name: 'Editar color de fondo'
      });

      await user.click(
        within(picker).getByRole('button', {
          name: 'Usar color #333333'
        })
      );

      await user.click(
        within(picker).getByRole('button', {
          name: 'Confirmar'
        })
      );

      expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual([
        '#333333',
        '#ABCDEF',
        '#111111',
        '#222222',
        '#444444',
        '#555555'
      ]);
    } finally {
      localStorage.removeItem(storageKey);
    }
  });

  it('supports brightness and keyboard color-wheel adjustments', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');
    const originalBackground = canvas.style.backgroundColor;

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    const hex = within(picker).getByRole('textbox', {
      name: 'Hexadecimal'
    });

    fireEvent.change(hex, {
      target: { value: '#FF0000' }
    });

    fireEvent.change(
      within(picker).getByRole('slider', {
        name: 'Brillo'
      }),
      {
        target: { value: '50' }
      }
    );

    expect(hex).toHaveValue('#800000');

    const wheel = within(picker).getByRole('button', {
      name: 'Rueda cromática'
    });

    fireEvent.keyDown(wheel, {
      key: 'ArrowRight',
      shiftKey: true
    });

    expect(hex).not.toHaveValue('#800000');

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(picker).not.toBeInTheDocument();
    });

    expect(canvas.style.backgroundColor).toBe(originalBackground);
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents editing the background in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('dialog', {
        name: 'Editar color de fondo'
      })
    ).not.toBeInTheDocument();
  });

  it('allows editing dimensions after closing the color picker', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    await user.click(
      within(picker).getByRole('button', {
        name: 'Cancelar'
      })
    );

    await waitFor(() => {
      expect(picker).not.toBeInTheDocument();
    });

    expect(document.body.style.pointerEvents).not.toBe('none');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar ancho'
      })
    );

    const width = screen.getByRole('textbox', {
      name: 'Ancho (px)'
    });

    expect(width).toHaveFocus();

    await user.clear(width);
    await user.type(width, '1200');
    await user.keyboard('{Enter}');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar alto'
      })
    );

    const height = screen.getByRole('textbox', {
      name: 'Alto (px)'
    });

    expect(height).toHaveFocus();

    await user.clear(height);
    await user.type(height, '1600');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1200 / 1600'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('cancels the color preview when starting a dimension edit', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');
    const originalBackground = canvas.style.backgroundColor;

    await user.click(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    );

    const picker = await screen.findByRole('dialog', {
      name: 'Editar color de fondo'
    });

    fireEvent.change(
      within(picker).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      {
        target: { value: '#336699' }
      }
    );

    expect(canvas.style.backgroundColor).toBe('rgb(51, 102, 153)');

    await user.click(
      screen.getByRole('button', {
        name: 'Editar ancho'
      })
    );

    await waitFor(() => {
      expect(picker).not.toBeInTheDocument();
    });

    expect(canvas.style.backgroundColor).toBe(originalBackground);

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toHaveFocus();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('activates both dimension pencils using keyboard controls', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const widthButton = screen.getByRole('button', {
      name: 'Editar ancho'
    });

    widthButton.focus();

    await user.keyboard('{Enter}');

    const width = screen.getByRole('textbox', {
      name: 'Ancho (px)'
    });

    expect(width).toHaveFocus();

    await user.clear(width);
    await user.type(width, '1200');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1200 / 1350'
    );

    const heightButton = screen.getByRole('button', {
      name: 'Editar alto'
    });

    heightButton.focus();

    await user.keyboard(' ');

    const height = screen.getByRole('textbox', {
      name: 'Alto (px)'
    });

    expect(height).toHaveFocus();

    await user.clear(height);
    await user.type(height, '1600');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1200 / 1600'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Editar color de fondo'
      })
    ).toBeEnabled();
  });

  it('applies a canvas preset immediately', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    expect(screen.getByLabelText('Formato del lienzo')).toHaveValue('portrait');

    expect(
      screen.queryByRole('button', {
        name: 'Aplicar dimensiones'
      })
    ).not.toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    expect(canvas.style.aspectRatio).toBe('1080 / 1080');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'portrait'
    );

    expect(canvas.style.aspectRatio).toBe('1080 / 1350');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('supports custom dimensions without changing element transforms', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    expect(
      screen.queryByRole('textbox', { name: 'Ancho (px)' })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('textbox', { name: 'Alto (px)' })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Editar ancho' }));

    const width = screen.getByLabelText('Ancho (px)');

    expect(width).toHaveFocus();

    await user.clear(width);
    await user.type(width, '1200');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1200 / 1350'
    );

    expect(screen.getByRole('button', { name: 'Editar ancho' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Editar alto' }));

    const height = screen.getByLabelText('Alto (px)');

    await user.clear(height);
    await user.type(height, '1600');

    await user.click(screen.getByRole('button', { name: 'Guardar alto' }));

    expect(screen.getByLabelText('Formato del lienzo')).toHaveValue('custom');

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1200 / 1600'
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const inspector = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    expect(inspector.getByText('216 × 270')).toBeInTheDocument();
    expect(inspector.getByText('X: 108, Y: 135')).toBeInTheDocument();
    expect(inspector.getByText('15°')).toBeInTheDocument();
  });

  it('rejects invalid canvas dimensions', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Editar ancho' }));

    const width = screen.getByLabelText('Ancho (px)');

    for (const value of ['0', '-1', '1080.5', '']) {
      fireEvent.change(width, {
        target: { value }
      });

      await user.click(
        screen.getByRole('button', {
          name: 'Guardar ancho'
        })
      );

      expect(screen.getByRole('alert')).toHaveTextContent(
        'Ingresá dimensiones expresadas en números enteros positivos.'
      );

      expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
        '1080 / 1350'
      );
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('cancels independent dimension edits without changing the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    await user.click(screen.getByRole('button', { name: 'Editar ancho' }));

    const width = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Ancho (px)'
    });

    expect(width).toHaveFocus();
    expect(width.selectionStart).toBe(0);
    expect(width.selectionEnd).toBe(4);

    await user.clear(width);
    await user.type(width, '1500');
    await user.keyboard('{Escape}');

    expect(canvas.style.aspectRatio).toBe('1080 / 1350');

    expect(
      screen.queryByRole('textbox', { name: 'Ancho (px)' })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Editar ancho' })).toHaveFocus();

    await user.click(screen.getByRole('button', { name: 'Editar alto' }));

    const height = screen.getByRole('textbox', {
      name: 'Alto (px)'
    });

    await user.clear(height);
    await user.type(height, '1800');

    await user.click(
      screen.getByRole('button', {
        name: 'Cancelar edición del alto'
      })
    );

    expect(canvas.style.aspectRatio).toBe('1080 / 1350');

    expect(screen.getByRole('button', { name: 'Editar alto' })).toHaveFocus();

    expect(screen.getByLabelText('Formato del lienzo')).toHaveValue('portrait');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('updates the contextual properties heading when selecting elements', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    expect(
      screen.getByRole('heading', {
        name: 'Ajustes del lienzo'
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Ajustes de la forma'
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección de elemento'
      })
    );

    expect(
      screen.getByRole('heading', {
        name: 'Ajustes del lienzo'
      })
    ).toBeInTheDocument();
  });

  it('prevents resizing in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(screen.getByLabelText('Formato del lienzo')).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Editar ancho' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Editar alto' })).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: 'Aplicar dimensiones'
      })
    ).not.toBeInTheDocument();
  });

  it('resizes temporal compositions without changing their timing', async () => {
    const user = userEvent.setup();

    const composition = createInitialComposition({
      contentType: 'REEL',
      mode: 'TEMPORAL'
    });

    renderWorkspace(composition);

    expect(screen.getByText('30 FPS')).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'horizontal'
    );

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1920 / 1080'
    );

    expect(screen.getByText('30 FPS')).toBeInTheDocument();
    expect(screen.getByText('Temporal')).toBeInTheDocument();
    expect(screen.getByText('MP4')).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('renders visible elements with proportional coordinates', () => {
    renderWorkspace();

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(element).toHaveStyle({
      left: '10%',
      top: '10%',
      width: '20%',
      height: '20%',
      transform: 'rotate(15deg)'
    });

    expect(
      screen.getByText('Aprendé a organizar tus finanzas')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma oculta'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Forma oculta (oculto)'
      })
    ).toBeInTheDocument();
  });

  it('resolves image references by asset file identifier', async () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    await waitFor(() => {
      expect(canvas.querySelector('img')).toHaveAttribute(
        'src',
        getMediaAssetContentUrl(imageAsset.id)
      );
    });
  });

  it('shows a fallback when a referenced file has a different checksum', async () => {
    mockWorkspaceAssets([
      {
        ...imageAsset,
        file: {
          ...imageAsset.file,
          checksum: 'b'.repeat(64)
        }
      }
    ]);

    renderWorkspace();

    await screen.findByText(imageAsset.name);

    const canvas = screen.getByTestId('composition-canvas');

    expect(
      within(canvas).getByText('Recurso no disponible')
    ).toBeInTheDocument();

    expect(canvas.querySelector('img')).toBeNull();
  });

  it('handles a media content loading error', async () => {
    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    await waitFor(() => {
      expect(canvas.querySelector('img')).not.toBeNull();
    });

    const image = canvas.querySelector('img');

    if (!image) {
      throw new Error('Expected canvas image');
    }

    fireEvent.error(image);

    expect(
      within(canvas).getByText('Recurso no disponible')
    ).toBeInTheDocument();
  });

  it('reserves contextual toolbar space outside the scrollable canvas', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const slot = screen.getByTestId('editor-context-toolbar-slot');

    const stage = screen.getByTestId('composition-stage');

    const canvas = screen.getByTestId('composition-canvas');

    expect(slot).toHaveClass('min-h-14', 'shrink-0');
    expect(slot).not.toHaveClass('absolute');

    expect(stage.previousElementSibling).toBe(slot);

    expect(
      within(slot).queryByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const toolbar = within(slot).getByRole('group', {
      name: 'Herramientas del elemento seleccionado'
    });

    expect(slot).toContainElement(toolbar);
    expect(stage).not.toContainElement(toolbar);
    expect(canvas).not.toContainElement(toolbar);

    expect(stage.previousElementSibling).toBe(slot);

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    expect(slot).toHaveClass('mt-6', 'ml-6');

    expect(stage).toHaveClass('ml-6');
    expect(stage).not.toHaveClass('mt-6');

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      within(slot).queryByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    ).not.toBeInTheDocument();

    expect(slot).toHaveClass('min-h-14', 'shrink-0');

    expect(stage.previousElementSibling).toBe(slot);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('keeps vertical ruler coordinates aligned below the reserved toolbar space', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const stage = screen.getByTestId('composition-stage');
    const canvas = screen.getByTestId('composition-canvas');
    const overlay = screen.getByTestId('canvas-workspace-overlay');

    vi.spyOn(stage, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 106, 800, 544)
    );

    vi.spyOn(overlay, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(76, 26, 824, 624)
    );

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(300, 156, 270, 337.5)
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar reglas del lienzo'
      })
    );

    fireEvent.scroll(stage);

    const vertical = screen.getByTestId('canvas-ruler-vertical');

    expect(vertical).toHaveStyle({
      top: '24px',
      height: '600px'
    });

    expect(vertical.querySelector('[data-ruler-value="0"]')).toHaveStyle({
      top: '106px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('shows contextual tools only while an element is selected', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    expect(
      screen.queryByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const toolbar = within(
      screen.getByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    );

    expect(toolbar.getByText('Rectángulo')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Título'
      })
    );

    expect(toolbar.getByText('Texto')).toBeInTheDocument();

    await user.click(
      toolbar.getByRole('button', {
        name: 'Quitar selección de elemento'
      })
    );

    expect(
      screen.queryByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  async function openPosition(
    user: ReturnType<typeof userEvent.setup>,
    elementName = 'Rectángulo'
  ) {
    await user.click(
      screen.getByRole('button', {
        name: `Seleccionar en lienzo: ${elementName}`
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Posición'
      })
    );
  }

  async function enterPositionValue(
    user: ReturnType<typeof userEvent.setup>,
    label: string,
    value: string
  ) {
    const input = screen.getByRole('textbox', {
      name: label
    });

    await user.clear(input);
    await user.type(input, value);
    await user.keyboard('{Enter}');
  }

  it('opens and closes the position panel while preserving layers and zoom', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvas = screen.getByTestId('composition-canvas');

    const originalWidth = canvas.style.width;

    await openPosition(user);

    expect(screen.getByRole('heading', { name: 'Posición' })).toBeVisible();

    expect(
      screen.getByRole('textbox', { name: 'Horizontal (px)' })
    ).toHaveValue('108');

    expect(screen.getByRole('region', { name: 'Capas' })).toBeVisible();

    expect(canvas.style.width).toBe(originalWidth);

    await user.click(
      screen.getByRole('button', {
        name: 'Cerrar panel de posición'
      })
    );

    expect(
      screen.queryByRole('textbox', { name: 'Horizontal (px)' })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('updates coordinates dimensions and rotation from numeric fields', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    await enterPositionValue(user, 'Horizontal (px)', '200,5');
    await enterPositionValue(user, 'Vertical (px)', '300.25');
    await enterPositionValue(user, 'Ancho (px)', '320');
    await enterPositionValue(user, 'Alto (px)', '180');
    await enterPositionValue(user, 'Rotación (°)', '45');

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(parseFloat(element.style.left)).toBeCloseTo((200.5 / 1080) * 100);

    expect(parseFloat(element.style.top)).toBeCloseTo((300.25 / 1350) * 100);

    expect(parseFloat(element.style.width)).toBeCloseTo((320 / 1080) * 100);

    expect(parseFloat(element.style.height)).toBeCloseTo((180 / 1350) * 100);

    expect(element.style.transform).toBe('rotate(45deg)');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves media aspect ratio while resizing unless unlocked', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user, 'Imagen de producto');

    const lock = screen.getByRole('button', {
      name: 'Conservar proporciones'
    });

    expect(lock).toHaveAttribute('aria-pressed', 'true');

    await enterPositionValue(user, 'Ancho (px)', '800');

    expect(screen.getByRole('textbox', { name: 'Alto (px)' })).toHaveValue(
      '600'
    );

    await user.click(lock);

    expect(lock).toHaveAttribute('aria-pressed', 'false');

    await enterPositionValue(user, 'Alto (px)', '350');

    expect(screen.getByRole('textbox', { name: 'Ancho (px)' })).toHaveValue(
      '800'
    );

    expect(screen.getByRole('textbox', { name: 'Alto (px)' })).toHaveValue(
      '350'
    );
  });

  it('rejects invalid dimensions and cancels numeric edits with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    await enterPositionValue(user, 'Ancho (px)', '-20');

    expect(screen.getByRole('textbox', { name: 'Ancho (px)' })).toHaveValue(
      '216'
    );

    expect(screen.getByText('Valor no válido.')).toBeVisible();

    const position = screen.getByRole('textbox', {
      name: 'Horizontal (px)'
    });

    await user.clear(position);
    await user.type(position, '500');
    await user.keyboard('{Escape}');
    await user.tab();

    expect(position).toHaveValue('108');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('aligns the rotated element bounding box with the canvas', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    await user.click(screen.getByRole('button', { name: 'Izquierda' }));

    await user.click(screen.getByRole('button', { name: 'Arriba' }));

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const radians = (15 * Math.PI) / 180;

    const rotatedWidth = 216 * Math.cos(radians) + 270 * Math.sin(radians);

    const rotatedHeight = 216 * Math.sin(radians) + 270 * Math.cos(radians);

    expect(parseFloat(element.style.left)).toBeCloseTo(
      ((rotatedWidth - 216) / 2 / 1080) * 100
    );

    expect(parseFloat(element.style.top)).toBeCloseTo(
      ((rotatedHeight - 270) / 2 / 1350) * 100
    );

    await user.click(screen.getByRole('button', { name: 'Centrar' }));

    expect(parseFloat(element.style.left)).toBeCloseTo(40);
    expect(parseFloat(element.style.top)).toBeCloseTo(40);
  });

  it('allows position inspection but prevents edits in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await openPosition(user);

    expect(
      screen.getByRole('textbox', { name: 'Horizontal (px)' })
    ).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Izquierda' })).toBeDisabled();

    expect(
      screen.getByRole('button', { name: 'Conservar proporciones' })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves a single opacity control across repeated element selections', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    const toolbar = within(
      screen.getByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    );

    const opacityButton = toolbar.getByRole('button', {
      name: 'Opacidad'
    });

    await user.click(opacityButton);

    expect(
      await screen.findByRole('textbox', {
        name: 'Opacidad (%)'
      })
    ).toHaveValue('75');

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    expect(
      screen.queryByRole('textbox', {
        name: 'Opacidad (%)'
      })
    ).not.toBeInTheDocument();

    await user.click(opacityButton);

    expect(
      await screen.findByRole('textbox', {
        name: 'Opacidad (%)'
      })
    ).toHaveValue('100');

    for (const name of [
      'Rectángulo',
      'Imagen de producto',
      'Título',
      'Rectángulo',
      'Título',
      'Imagen de producto'
    ]) {
      await user.click(screen.getByRole('button', { name }));

      expect(
        toolbar.getAllByRole('button', {
          name: 'Opacidad'
        })
      ).toHaveLength(1);

      expect(
        toolbar.getByRole('button', {
          name: 'Opacidad'
        })
      ).toBe(opacityButton);
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('updates element opacity through the slider and percentage field', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(screen.getByRole('button', { name: 'Opacidad' }));

    const slider = await screen.findByRole('slider', {
      name: 'Nivel de opacidad'
    });

    const input = screen.getByRole('textbox', {
      name: 'Opacidad (%)'
    });

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(input).toHaveValue('75');

    fireEvent.change(slider, {
      target: { value: '40' }
    });

    expect(input).toHaveValue('40');
    expect(element.firstElementChild).toHaveStyle({
      opacity: '0.4'
    });

    await user.clear(input);
    await user.type(input, '25');
    await user.keyboard('{Enter}');

    expect(element.firstElementChild).toHaveStyle({
      opacity: '0.25'
    });

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('rejects invalid opacity and preserves the previous value', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(screen.getByRole('button', { name: 'Opacidad' }));

    const input = await screen.findByRole('textbox', {
      name: 'Opacidad (%)'
    });

    await user.clear(input);
    await user.type(input, '120');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('75');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    expect(screen.getByText('Ingresá un valor entre 0 y 100.')).toBeVisible();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function createGlobalWorkspaceComposition(): CompositionDocument {
    const composition = createInitialComposition(
      {
        contentType: 'REEL',
        mode: 'TEMPORAL'
      },
      () => firstPageId
    );

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    return {
      ...composition,
      scenes: [
        ...composition.scenes,
        {
          id: secondPageId,
          name: 'Escena 2',
          durationMs: 5000,
          layers: []
        }
      ],
      tracks: [
        {
          id: id(90),
          name: 'Pista visual',
          type: 'OVERLAY',
          enabled: true,
          items: [
            {
              element: {
                ...structuredClone(shape),
                name: 'Forma global'
              },
              startMs: 3000,
              durationMs: 4000
            }
          ]
        }
      ]
    };
  }

  it('resizes an earlier scene without moving global timeline blocks', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const scene = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-scene-id]');

    const handle = screen.getByRole('button', {
      name: 'Ajustar duración de Escena 1'
    });

    const block = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
    });

    expect(scene).toHaveStyle({ width: '200px' });

    expect(block).toHaveStyle({
      left: '120px',
      width: '160px'
    });

    elementPointer(handle, 'pointerdown', 200, 100);

    // Request a duration shorter than the permitted limit.
    elementPointer(handle, 'pointermove', 40, 100);

    // The global element ends at 7000 ms. The second scene
    // contributes 5000 ms, so the first scene requires 2000 ms.
    expect(scene).toHaveStyle({ width: '80px' });

    expect(block).toHaveStyle({
      left: '120px',
      width: '160px'
    });

    expect(block).toHaveAttribute('data-start-ms', '3000');
    expect(block).toHaveAttribute('data-duration-ms', '4000');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(handle, 'pointerup', 40, 100);

    expect(scene).toHaveStyle({ width: '80px' });

    expect(block).toHaveAttribute('data-start-ms', '3000');
    expect(block).toHaveAttribute('data-duration-ms', '4000');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  function getGlobalTimelineBlock() {
    return screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
    });
  }

  it.each([
    ['¿Te cuesta ahorrar?', '¿Te cuesta ahorrar?'],
    ['Identificá\n tus gastos', 'Identificá tus gastos'],
    ['  ', 'Texto global']
  ])(
    'shows the text content or a fallback in timeline clips (%s)',
    (content, label) => {
      const composition = createGlobalWorkspaceComposition();
      const text = createComposition().pages[0].layers.find(
        (layer) => layer.element.type === 'TEXT'
      )?.element;

      if (composition.mode !== 'TEMPORAL' || !text || text.type !== 'TEXT') {
        throw new Error('Expected temporal composition and text fixture.');
      }

      const track = composition.tracks[0];
      if (track.type !== 'OVERLAY') {
        throw new Error('Expected overlay track.');
      }
      track.items[0].element = {
        ...structuredClone(text),
        name: 'Texto global',
        properties: { ...text.properties, text: content }
      };

      renderWorkspace(composition);

      const clip = screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Texto global, Pista visual'
      });
      expect(within(clip).getByText(label)).toHaveClass('truncate');
      expect(clip).toHaveAttribute('title', expect.stringContaining(label));
      expect(clip).toHaveAttribute('data-start-ms', '3000');
    }
  );

  function createVerticalMovementComposition(fullDuration = false) {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const source = composition.tracks[0];

    if (source.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    if (fullDuration) {
      source.items[0].startMs = 0;
      source.items[0].durationMs = 10000;
    }

    composition.tracks.push({
      id: id(95),
      name: 'Pista de destino',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(shape),
            id: id(96),
            name: 'Forma de destino'
          },
          startMs: 0,
          durationMs: 2000
        }
      ]
    });

    return composition;
  }

  function mockVisualTrackGeometry() {
    const timeline = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const rows = timeline.querySelectorAll<HTMLElement>(
      '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
    );

    expect(rows).toHaveLength(2);

    rows.forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 100 + index * 30, 448, 28)
      );
    });

    return {
      timeline,
      target: rows[0],
      source: rows[1]
    };
  }

  it('moves global elements diagonally into an existing track', () => {
    renderWorkspace(createVerticalMovementComposition());

    const { timeline, target } = mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 144);
    elementPointer(block, 'pointermove', 160, 114);

    expect(block).toHaveAttribute('data-start-ms', '4000');

    expect(block).toHaveAttribute('data-timeline-drop-valid', 'true');

    expect(target).toHaveAttribute('data-timeline-drop', 'valid');

    expect(block).toHaveStyle({
      transform: 'translateY(-30px)'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(block, 'pointerup', 160, 114);

    const moved = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista de destino'
    });

    expect(moved).toHaveAttribute('data-timeline-track-id', id(95));

    expect(moved).toHaveAttribute('data-start-ms', '4000');

    expect(moved).toHaveAttribute('data-duration-ms', '4000');

    expect(moved).toHaveAttribute('aria-pressed', 'true');

    expect(
      timeline.querySelectorAll(
        '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
      )
    ).toHaveLength(1);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('rejects an occupied destination without modifying the original track', () => {
    renderWorkspace(createVerticalMovementComposition());

    const { target, timeline } = mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 144);
    elementPointer(block, 'pointermove', 0, 114);

    expect(block).toHaveAttribute('data-timeline-drop-valid', 'false');

    expect(target).toHaveAttribute('data-timeline-drop', 'invalid');

    elementPointer(block, 'pointerup', 0, 114);

    expect(block).toHaveAttribute('data-start-ms', '3000');

    expect(block).toHaveAttribute('data-timeline-track-id', id(90));

    expect(
      timeline.querySelectorAll(
        '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
      )
    ).toHaveLength(2);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('creates a higher visual track when dropping above an existing track', () => {
    renderWorkspace(createVerticalMovementComposition());

    const { timeline } = mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 144);
    elementPointer(block, 'pointermove', 120, 98);

    expect(
      timeline.querySelector('[data-timeline-insertion-marker="above"]')
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(block, 'pointerup', 120, 98);

    const moved = getGlobalTimelineBlock();

    const rows = timeline.querySelectorAll(
      '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
    );

    expect(rows).toHaveLength(2);

    expect(rows[0].contains(moved)).toBe(true);

    expect(rows[1]).toHaveAttribute('data-timeline-track-id', id(95));

    expect(moved).not.toHaveAttribute('data-timeline-track-id', id(90));

    expect(moved).toHaveAttribute('data-start-ms', '3000');
  });

  it('supports vertical movement of elements spanning the entire composition', () => {
    renderWorkspace(createVerticalMovementComposition(true));

    const { timeline } = mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 0, 144);
    elementPointer(block, 'pointermove', 0, 98);

    expect(block).toHaveAttribute('data-timeline-drop-valid', 'true');

    elementPointer(block, 'pointerup', 0, 98);

    const moved = getGlobalTimelineBlock();

    expect(moved).toHaveAttribute('data-duration-ms', '10000');

    expect(moved).toHaveAttribute('data-start-ms', '0');

    expect(
      timeline
        .querySelector(
          '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
        )
        ?.contains(moved)
    ).toBe(true);
  });

  it.each(['escape', 'pointercancel'])(
    'cancels vertical timeline movement through %s',
    (method) => {
      renderWorkspace(createVerticalMovementComposition());

      const { timeline } = mockVisualTrackGeometry();

      const block = getGlobalTimelineBlock();

      elementPointer(block, 'pointerdown', 120, 144);
      elementPointer(block, 'pointermove', 160, 114);

      expect(block).toHaveAttribute('data-timeline-dragging', 'true');

      if (method === 'escape') {
        fireEvent.keyDown(block, { key: 'Escape' });
      } else {
        elementPointer(block, 'pointercancel', 160, 114);
      }

      elementPointer(block, 'pointerup', 160, 114);

      expect(block).toHaveAttribute('data-start-ms', '3000');

      expect(block).toHaveAttribute('data-timeline-track-id', id(90));

      expect(
        timeline.querySelectorAll(
          '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
        )
      ).toHaveLength(2);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('cancels global movement when dropping outside visual tracks', () => {
    renderWorkspace(createVerticalMovementComposition());

    mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 144);
    elementPointer(block, 'pointermove', 160, 500);

    expect(block).toHaveAttribute('data-timeline-drop-valid', 'false');

    elementPointer(block, 'pointerup', 160, 500);

    expect(block).toHaveAttribute('data-start-ms', '3000');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function getGlobalTrimHandle(edge: 'trim-start' | 'trim-end'): HTMLElement {
    const handle = getGlobalTimelineBlock().querySelector<HTMLElement>(
      `[data-timeline-trim-edge="${edge}"]`
    );

    if (!handle) {
      throw new Error('Expected global trim handle.');
    }

    return handle;
  }

  it('trims the leading edge while preserving the original end', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const block = getGlobalTimelineBlock();

    const handle = getGlobalTrimHandle('trim-start');

    elementPointer(handle, 'pointerdown', 120, 100);
    elementPointer(block, 'pointermove', 200, 100);

    expect(block).toHaveAttribute('data-start-ms', '5000');
    expect(block).toHaveAttribute('data-duration-ms', '2000');

    expect(block).toHaveStyle({
      left: '200px',
      width: '80px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(block, 'pointerup', 200, 100);

    expect(block).toHaveAttribute('data-start-ms', '5000');
    expect(block).toHaveAttribute('data-duration-ms', '2000');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('extends the trailing edge across scene boundaries', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const block = getGlobalTimelineBlock();

    const handle = getGlobalTrimHandle('trim-end');

    elementPointer(handle, 'pointerdown', 280, 100);
    elementPointer(block, 'pointermove', 360, 100);

    expect(block).toHaveAttribute('data-start-ms', '3000');
    expect(block).toHaveAttribute('data-duration-ms', '6000');

    expect(block).toHaveStyle({
      left: '120px',
      width: '240px'
    });

    elementPointer(block, 'pointerup', 360, 100);

    expect(block).toHaveAttribute('data-start-ms', '3000');
    expect(block).toHaveAttribute('data-duration-ms', '6000');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('limits visual trimming before another element in the same track', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items.push({
      element: {
        ...structuredClone(shape),
        id: id(94),
        name: 'Elemento siguiente'
      },
      startMs: 7500,
      durationMs: 2000
    });

    renderWorkspace(composition);

    const block = getGlobalTimelineBlock();

    const handle = getGlobalTrimHandle('trim-end');

    elementPointer(handle, 'pointerdown', 280, 100);
    elementPointer(block, 'pointermove', 400, 100);

    expect(block).toHaveAttribute('data-duration-ms', '4500');

    elementPointer(block, 'pointerup', 400, 100);

    expect(block).toHaveAttribute('data-duration-ms', '4500');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Elemento siguiente, Pista visual'
      })
    ).toHaveAttribute('data-start-ms', '7500');
  });

  it('limits timeline trimming to the minimum editable duration', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const block = getGlobalTimelineBlock();

    const handle = getGlobalTrimHandle('trim-end');

    elementPointer(handle, 'pointerdown', 280, 100);
    elementPointer(block, 'pointermove', 0, 100);

    expect(block).toHaveAttribute('data-duration-ms', '100');

    elementPointer(block, 'pointerup', 0, 100);

    expect(block).toHaveAttribute('data-duration-ms', '100');
    expect(block).toHaveAttribute('data-start-ms', '3000');
  });

  it.each(['escape', 'pointercancel'])(
    'cancels timeline trimming through %s',
    (method) => {
      renderWorkspace(createGlobalWorkspaceComposition());

      const block = getGlobalTimelineBlock();

      const handle = getGlobalTrimHandle('trim-start');

      elementPointer(handle, 'pointerdown', 120, 100);
      elementPointer(block, 'pointermove', 160, 100);

      expect(block).toHaveAttribute('data-duration-ms', '3000');

      if (method === 'escape') {
        fireEvent.keyDown(block, { key: 'Escape' });
      } else {
        elementPointer(block, 'pointercancel', 160, 100);
      }

      elementPointer(block, 'pointerup', 160, 100);

      expect(block).toHaveAttribute('data-start-ms', '3000');
      expect(block).toHaveAttribute('data-duration-ms', '4000');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('does not change tracks during a trim gesture', () => {
    renderWorkspace(createVerticalMovementComposition());

    const { timeline } = mockVisualTrackGeometry();

    const block = getGlobalTimelineBlock();

    const handle = getGlobalTrimHandle('trim-end');

    elementPointer(handle, 'pointerdown', 280, 144);
    elementPointer(block, 'pointermove', 320, 114);
    elementPointer(block, 'pointerup', 320, 114);

    expect(block).toHaveAttribute('data-start-ms', '3000');
    expect(block).toHaveAttribute('data-duration-ms', '5000');

    expect(block).toHaveAttribute('data-timeline-track-id', id(90));

    expect(
      timeline.querySelectorAll(
        '[data-timeline-row][data-timeline-track-type="OVERLAY"]'
      )
    ).toHaveLength(2);
  });

  it('does not expose trim handles for locked elements', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].element.locked = true;

    renderWorkspace(composition);

    expect(
      getGlobalTimelineBlock().querySelectorAll('[data-timeline-trim-edge]')
    ).toHaveLength(0);
  });

  it('does not expose trim handles in read-only mode', () => {
    renderWorkspace(createGlobalWorkspaceComposition(), false);

    expect(
      getGlobalTimelineBlock().querySelectorAll('[data-timeline-trim-edge]')
    ).toHaveLength(0);
  });

  async function openGlobalTimingMenu() {
    fireEvent.contextMenu(getGlobalTimelineBlock());

    return screen.findByRole('dialog', {
      name: 'Tiempo del elemento'
    });
  }

  it('edits global duration without moving the selected element', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    await user.click(getGlobalTimelineBlock());

    await user.click(
      screen.getByRole('button', {
        name: 'Tiempo del elemento: Forma global'
      })
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Tiempo del elemento'
    });

    expect(
      within(dialog).queryByRole('textbox', { name: 'Inicio (s)' })
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByText(/^Final:/)).not.toBeInTheDocument();

    const duration = within(dialog).getByRole('textbox', {
      name: 'Duración (s)'
    });

    expect(duration).toHaveValue('4');

    await user.clear(duration);
    await user.type(duration, '2,345');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(getGlobalTimelineBlock()).toHaveAttribute('data-start-ms', '3000');

    expect(getGlobalTimelineBlock()).toHaveAttribute(
      'data-duration-ms',
      '2345'
    );

    expect(
      screen.queryByRole('dialog', {
        name: 'Tiempo del elemento'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('opens numeric timing through the contextual mouse action', async () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const dialog = await openGlobalTimingMenu();

    expect(dialog).toBeInTheDocument();

    expect(getGlobalTimelineBlock()).toHaveAttribute('aria-pressed', 'true');

    expect(
      within(dialog).getByRole('textbox', {
        name: 'Duración (s)'
      })
    ).toHaveValue('4');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('rejects invalid numeric timing without closing the menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const dialog = await openGlobalTimingMenu();

    const duration = within(dialog).getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(duration);
    await user.type(duration, '0.05');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(within(dialog).getByRole('alert')).toBeInTheDocument();

    expect(getGlobalTimelineBlock()).toHaveAttribute(
      'data-duration-ms',
      '4000'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.clear(duration);
    await user.type(duration, '0.1');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(getGlobalTimelineBlock()).toHaveAttribute('data-duration-ms', '100');
  });

  it('reports occupied numeric intervals without modifying the draft', async () => {
    const user = userEvent.setup();

    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items.push({
      element: {
        ...structuredClone(shape),
        id: id(94),
        name: 'Elemento siguiente'
      },
      startMs: 7500,
      durationMs: 2000
    });

    renderWorkspace(composition);

    const dialog = await openGlobalTimingMenu();

    const duration = within(dialog).getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(duration);
    await user.type(duration, '6');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Aplicar'
      })
    );

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'El intervalo está ocupado'
    );

    expect(getGlobalTimelineBlock()).toHaveAttribute(
      'data-duration-ms',
      '4000'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('discards unconfirmed numeric timing when closing with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const dialog = await openGlobalTimingMenu();

    const duration = within(dialog).getByRole('textbox', {
      name: 'Duración (s)'
    });

    await user.clear(duration);
    await user.type(duration, '5');

    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', {
        name: 'Tiempo del elemento'
      })
    ).not.toBeInTheDocument();

    expect(getGlobalTimelineBlock()).toHaveAttribute('data-start-ms', '3000');
    expect(getGlobalTimelineBlock()).toHaveAttribute(
      'data-duration-ms',
      '4000'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not expose numeric timing for locked elements', async () => {
    const user = userEvent.setup();

    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].element.locked = true;

    renderWorkspace(composition);

    const block = getGlobalTimelineBlock();

    await user.click(block);
    fireEvent.contextMenu(block);

    expect(
      screen.queryByRole('button', {
        name: 'Tiempo del elemento: Forma global'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('dialog', {
        name: 'Tiempo del elemento'
      })
    ).not.toBeInTheDocument();
  });

  it('does not expose numeric timing in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition(), false);

    const block = getGlobalTimelineBlock();

    await user.click(block);
    fireEvent.contextMenu(block);

    expect(
      screen.queryByRole('button', {
        name: 'Tiempo del elemento: Forma global'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('dialog', {
        name: 'Tiempo del elemento'
      })
    ).not.toBeInTheDocument();
  });

  it('moves global elements across scene boundaries', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const block = getGlobalTimelineBlock();

    expect(block).toHaveAttribute('data-start-ms', '3000');

    elementPointer(block, 'pointerdown', 120, 100);
    elementPointer(block, 'pointermove', 240, 100);

    expect(block).toHaveAttribute('data-start-ms', '6000');

    expect(block).toHaveAttribute('data-timeline-dragging', 'true');

    expect(block).toHaveStyle({
      left: '240px',
      width: '160px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    elementPointer(block, 'pointerup', 240, 100);

    expect(block).toHaveAttribute('data-start-ms', '6000');
    expect(block).toHaveAttribute('data-duration-ms', '4000');

    expect(block).not.toHaveAttribute('data-timeline-dragging');

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it.each([
    [-1000, '0'],
    [1000, '6000']
  ])(
    'limits global dragging at the composition boundaries',
    (position, expectedStart) => {
      renderWorkspace(createGlobalWorkspaceComposition());

      const block = getGlobalTimelineBlock();

      elementPointer(block, 'pointerdown', 120, 100);
      elementPointer(block, 'pointermove', position, 100);

      expect(block).toHaveAttribute('data-start-ms', expectedStart);

      elementPointer(block, 'pointerup', position, 100);

      expect(block).toHaveAttribute('data-start-ms', expectedStart);

      expect(block).toHaveAttribute('data-duration-ms', '4000');
    }
  );

  it('limits global dragging before the next element in the same track', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items.push({
      element: {
        ...structuredClone(shape),
        id: id(94),
        name: 'Elemento siguiente'
      },
      startMs: 7500,
      durationMs: 2000
    });

    renderWorkspace(composition);

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 100);
    elementPointer(block, 'pointermove', 300, 100);

    expect(block).toHaveAttribute('data-start-ms', '3500');

    elementPointer(block, 'pointerup', 300, 100);

    expect(block).toHaveAttribute('data-start-ms', '3500');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Elemento siguiente, Pista visual'
      })
    ).toHaveAttribute('data-start-ms', '7500');
  });

  it.each(['escape', 'pointercancel'])(
    'cancels global dragging through %s without modifying the draft',
    (method) => {
      renderWorkspace(createGlobalWorkspaceComposition());

      const block = getGlobalTimelineBlock();

      elementPointer(block, 'pointerdown', 120, 100);
      elementPointer(block, 'pointermove', 200, 100);

      expect(block).toHaveAttribute('data-start-ms', '5000');

      if (method === 'escape') {
        fireEvent.keyDown(block, { key: 'Escape' });
      } else {
        elementPointer(block, 'pointercancel', 200, 100);
      }

      expect(block).toHaveAttribute('data-start-ms', '3000');

      expect(block).not.toHaveAttribute('data-timeline-dragging');

      elementPointer(block, 'pointerup', 200, 100);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('prevents dragging locked global elements', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].element.locked = true;

    renderWorkspace(composition);

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 100);
    elementPointer(block, 'pointermove', 200, 100);
    elementPointer(block, 'pointerup', 200, 100);

    expect(block).toHaveAttribute('data-start-ms', '3000');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents global dragging in read-only mode', () => {
    renderWorkspace(createGlobalWorkspaceComposition(), false);

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 120, 100);
    elementPointer(block, 'pointermove', 200, 100);
    elementPointer(block, 'pointerup', 200, 100);

    expect(block).toHaveAttribute('data-start-ms', '3000');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('moves an element from an inactive scene without cancelling the drag', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].startMs = 6000;
    track.items[0].durationMs = 2000;

    renderWorkspace(composition);

    const block = getGlobalTimelineBlock();

    elementPointer(block, 'pointerdown', 240, 100);

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    elementPointer(block, 'pointermove', 80, 100);

    expect(block).toHaveAttribute('data-start-ms', '2000');

    elementPointer(block, 'pointerup', 80, 100);

    expect(block).toHaveAttribute('data-start-ms', '2000');

    expect(screen.getByRole('button', { name: 'Escena 1' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('removes an empty visual track from the timeline after deleting its last element', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    expect(
      screen.getByRole('group', {
        name: 'Elementos de la línea de tiempo'
      })
    ).toBeInTheDocument();

    const dialog = await openLayerDeletion(user, 'Forma global');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Eliminar capa'
      })
    );

    expect(
      screen.queryByRole('group', {
        name: 'Elementos de la línea de tiempo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Escena 1' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Escena 2' })
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('represents a global visual layer with its absolute temporal interval', () => {
    renderWorkspace(createGlobalWorkspaceComposition());

    const timeline = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const block = within(timeline).getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
    });

    expect(block).toHaveAttribute('data-timeline-track-id', id(90));

    expect(block).toHaveAttribute('data-start-ms', '3000');

    expect(block).toHaveAttribute('data-duration-ms', '4000');

    expect(block).toHaveStyle({
      left: '120px',
      width: '160px'
    });
  });

  it('synchronizes global timeline selection with canvas and layers', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const timeline = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const block = within(timeline).getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
    });

    await user.click(block);

    expect(block).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Forma global'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('activates an intersecting scene when selecting a distant global element', async () => {
    const user = userEvent.setup();

    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].startMs = 6000;
    track.items[0].durationMs = 2000;

    renderWorkspace(composition);

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
      })
    );

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('represents multiple independent elements in the same global track', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items.push({
      element: {
        ...structuredClone(shape),
        id: id(94),
        name: 'Segunda forma global'
      },
      startMs: 7500,
      durationMs: 2000
    });

    renderWorkspace(composition);

    const timeline = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const row = timeline.querySelector(
      '[data-timeline-row][data-timeline-track-id="' + id(90) + '"]'
    );

    expect(row).not.toBeNull();

    expect(
      row?.querySelectorAll('button[data-timeline-element-id]')
    ).toHaveLength(2);

    expect(
      within(timeline).getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Segunda forma global, Pista visual'
      })
    ).toHaveAttribute('data-start-ms', '7500');
  });

  it('orders global overlay tracks from front to back in the timeline', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.tracks.push({
      id: id(95),
      name: 'Pista superior',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(shape),
            id: id(96),
            name: 'Forma superior'
          },
          startMs: 1000,
          durationMs: 2000
        }
      ]
    });

    renderWorkspace(composition);

    const timeline = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const rows = timeline.querySelectorAll(
      '[data-timeline-row][data-timeline-track-id]'
    );

    expect(
      Array.from(rows, (row) => row.getAttribute('data-timeline-track-id'))
    ).toEqual([id(95), id(90)]);
  });

  it('retains disabled global tracks without allowing their selection', () => {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.tracks[0].enabled = false;

    renderWorkspace(composition);

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).not.toBeInTheDocument();
  });

  it('allows inspecting global timeline elements in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition(), false);

    const block = screen.getByRole('button', {
      name: 'Seleccionar en línea de tiempo: Forma global, Pista visual'
    });

    expect(block).toBeEnabled();

    await user.click(block);

    expect(block).toHaveAttribute('aria-pressed', 'true');
  });

  it('displays the same global layer across multiple scenes', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toBeVisible();

    await user.click(
      screen.getByRole('button', {
        name: 'Forma global'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: 'Escena 2' }));

    expect(
      screen.getAllByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toHaveLength(1);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('preserves global visibility changes across scenes', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    await user.click(
      screen.getByRole('button', {
        name: 'Ocultar capa: Forma global'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Escena 2' }));

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar capa: Forma global'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toBeVisible();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('duplicates a global layer from the existing layer menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    await duplicateLayerFromMenu(user, 'Forma global');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global (copia)'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Forma global'
      })
    ).toBeVisible();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('hides and restores an unselected layer without changing its opacity', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await user.click(
      screen.getByRole('button', {
        name: 'Ocultar capa: Rectángulo'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Rectángulo (oculto)'
      })
    ).toBeVisible();

    expect(screen.getByRole('button', { name: 'Título' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar capa: Rectángulo'
      })
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    expect(element.firstElementChild).toHaveStyle({
      opacity: '0.75'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('renames a layer inline and updates its canvas label', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Renombrar capa: Rectángulo'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Nombre de la capa'
    });

    expect(input).toHaveFocus();

    await user.clear(input);
    await user.type(input, 'Fondo principal');
    await user.keyboard('{Enter}');

    expect(
      screen.getByRole('button', {
        name: 'Fondo principal'
      })
    ).toBeVisible();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Fondo principal'
      })
    ).toBeVisible();

    expect(
      screen.queryByRole('textbox', {
        name: 'Nombre de la capa'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('rejects blank layer names and cancels edits with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Renombrar capa: Rectángulo'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Nombre de la capa'
    });

    await user.clear(input);
    await user.keyboard('{Enter}');

    expect(screen.getByText('Ingresá entre 1 y 120 caracteres.')).toBeVisible();

    await user.type(input, 'Nombre temporal');
    await user.keyboard('{Escape}');

    expect(screen.getByRole('button', { name: 'Rectángulo' })).toBeVisible();

    expect(
      screen.queryByRole('textbox', {
        name: 'Nombre de la capa'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents opacity visibility and name changes in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', {
        name: 'Renombrar capa: Rectángulo'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Ocultar capa: Rectángulo'
      })
    ).toBeDisabled();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(screen.getByRole('button', { name: 'Opacidad' }));

    expect(
      await screen.findByRole('slider', {
        name: 'Nivel de opacidad'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('textbox', {
        name: 'Opacidad (%)'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function getShapeSurface(name = 'Rectángulo') {
    return screen.getByRole('button', {
      name: `Seleccionar en lienzo: ${name}`
    }).firstElementChild?.firstElementChild as HTMLElement;
  }

  it('previews cancels and confirms shape fill colors', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    const originalColor = getShapeSurface().style.backgroundColor;

    await user.click(screen.getByRole('button', { name: 'Color de relleno' }));

    let dialog = await screen.findByRole('dialog', {
      name: 'Color de relleno'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#FF0000' } }
    );

    expect(getShapeSurface().style.backgroundColor).toBe('rgb(255, 0, 0)');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(getShapeSurface().style.backgroundColor).toBe(originalColor);

    await user.click(screen.getByRole('button', { name: 'Color de relleno' }));

    dialog = await screen.findByRole('dialog', {
      name: 'Color de relleno'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#00FF00' } }
    );

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));

    expect(getShapeSurface().style.backgroundColor).toBe('rgb(0, 255, 0)');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('removes shape fill without deleting the element', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    await user.click(screen.getByRole('button', { name: 'Color de relleno' }));

    await user.click(
      await screen.findByRole('button', { name: 'Sin relleno' })
    );

    expect(getShapeSurface().style.backgroundColor).toBe('transparent');

    expect(screen.getByRole('button', { name: 'Rectángulo' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('adds edits and removes a shape stroke', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    await user.click(screen.getByRole('button', { name: 'Trazo' }));

    await user.click(
      await screen.findByRole('button', { name: 'Agregar trazo' })
    );

    expect(getShapeSurface().style.borderStyle).toBe('solid');

    const width = screen.getByRole('textbox', {
      name: 'Grosor del trazo'
    });

    expect(width).toHaveValue('4');

    await user.clear(width);
    await user.type(width, '12');
    await user.keyboard('{Enter}');

    expect(width).toHaveValue('12');

    await user.click(
      screen.getByRole('button', {
        name: 'Cambiar color del trazo'
      })
    );

    const dialog = screen.getByRole('dialog', {
      name: 'Trazo de la forma'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#FF0000' } }
    );

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));

    expect(getShapeSurface().style.borderColor).toBe('rgb(255, 0, 0)');

    expect(
      screen.getByRole('textbox', {
        name: 'Grosor del trazo'
      })
    ).toHaveValue('12');

    await user.click(screen.getByRole('button', { name: 'Quitar trazo' }));

    expect(getShapeSurface().style.borderStyle).toBe('none');
  });

  it('supports bounded rectangle corner rounding', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    await user.click(screen.getByRole('button', { name: 'Esquinas' }));

    const input = await screen.findByRole('textbox', {
      name: 'Redondeo'
    });

    await user.clear(input);
    await user.type(input, '24');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('24');

    await user.clear(input);
    await user.type(input, '500');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('24');

    expect(input).toHaveAttribute('aria-invalid', 'true');

    expect(screen.getByText('Valor fuera del rango permitido.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Listo' }));

    await user.click(screen.getByRole('button', { name: 'Esquinas' }));

    expect(
      await screen.findByRole('textbox', { name: 'Redondeo' })
    ).toHaveValue('24');
  });

  it('discards shape previews and keeps contextual tools unique across selections', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const originalColor = getShapeSurface().style.backgroundColor;

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    await user.click(screen.getByRole('button', { name: 'Color de relleno' }));

    const dialog = await screen.findByRole('dialog', {
      name: 'Color de relleno'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#FF0000' } }
    );

    await user.click(screen.getByRole('button', { name: 'Título' }));

    expect(getShapeSurface().style.backgroundColor).toBe(originalColor);

    expect(
      screen.queryByRole('button', { name: 'Color de relleno' })
    ).not.toBeInTheDocument();

    for (let index = 0; index < 3; index += 1) {
      await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

      expect(
        screen.getAllByRole('button', {
          name: 'Color de relleno'
        })
      ).toHaveLength(1);

      expect(
        screen.getAllByRole('button', {
          name: 'Trazo'
        })
      ).toHaveLength(1);

      expect(screen.getAllByRole('button', { name: 'Esquinas' })).toHaveLength(
        1
      );

      await user.click(screen.getByRole('button', { name: 'Título' }));
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('offers fill and stroke but not corner rounding for ellipses', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === shapeId
            ? {
                element: {
                  ...shape,
                  properties: {
                    shape: 'ELLIPSE',
                    fillColor: '#336699',
                    stroke: null
                  }
                }
              }
            : layer
        )
      }))
    });

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    expect(
      screen.getByRole('button', { name: 'Color de relleno' })
    ).toBeEnabled();

    expect(screen.getByRole('button', { name: 'Trazo' })).toBeEnabled();

    expect(
      screen.queryByRole('button', { name: 'Esquinas' })
    ).not.toBeInTheDocument();
  });

  it('prevents shape appearance changes in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    for (const name of ['Color de relleno', 'Trazo', 'Esquinas']) {
      expect(screen.getByRole('button', { name })).toBeDisabled();
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  async function openTypography(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      screen.getByRole('button', {
        name: 'Tipografía'
      })
    );

    return within(
      await screen.findByRole('dialog', {
        name: 'Elegir tipografía'
      })
    );
  }

  async function selectTypography(
    user: ReturnType<typeof userEvent.setup>,
    family: string
  ) {
    const picker = await openTypography(user);

    await user.click(
      picker.getByRole('button', {
        name: `Seleccionar tipografía: ${family}`
      })
    );
  }

  function installMockFontSet(fontSet: {
    check: (descriptor: string) => boolean;
    load: () => Promise<object[]>;
  }) {
    const previous = Object.getOwnPropertyDescriptor(document, 'fonts');

    Object.defineProperty(document, 'fonts', {
      configurable: true,
      value: fontSet
    });

    restoreFontSet = () => {
      if (previous) {
        Object.defineProperty(document, 'fonts', previous);
      } else {
        Reflect.deleteProperty(document, 'fonts');
      }
    };
  }

  function mockReadyFonts() {
    installMockFontSet({
      check: vi.fn(() => true),
      load: vi.fn(async () => [{}])
    });
  }

  function mockDeferredMontserrat() {
    let loaded = false;

    let resolveLoad: (faces: object[]) => void = () => {};

    const pending = new Promise<object[]>((resolve) => {
      resolveLoad = resolve;
    });

    const check = vi.fn(
      (descriptor: string) => !descriptor.includes('"Montserrat"') || loaded
    );

    const load = vi.fn(() => pending);

    installMockFontSet({
      check,
      load
    });

    return {
      check,
      load,
      finish(success: boolean) {
        loaded = success;
        resolveLoad(success ? [{}] : []);
      }
    };
  }

  function getTextSurface() {
    return screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    }).firstElementChild?.firstElementChild as HTMLElement;
  }

  it('updates text immediately and inserts new lines with Enter', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.dblClick(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    expect(input).toHaveFocus();

    await user.clear(input);
    await user.keyboard('Ahorrá hoy');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.keyboard('{Enter}');
    await user.keyboard('Invertí mañana');

    expect(input).toHaveValue('Ahorrá hoy\nInvertí mañana');
    expect(input).toHaveFocus();

    expect(
      screen.queryByRole('button', {
        name: 'Guardar texto'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.queryByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).not.toBeInTheDocument();

    expect(getTextSurface().textContent).toBe('Ahorrá hoy\nInvertí mañana');
  });

  it('preserves text and formatting controls when leaving the text field', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await user.click(screen.getByRole('button', { name: 'Editar texto' }));

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    await user.clear(input);
    await user.keyboard('Nuevo contenido');

    expect(screen.getByRole('button', { name: 'Negrita' })).toBeEnabled();

    expect(screen.getByRole('button', { name: 'Tipografía' })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Negrita' }));

    expect(
      screen.queryByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).not.toBeInTheDocument();

    expect(getTextSurface().textContent).toBe('Nuevo contenido');
    expect(getTextSurface().style.fontWeight).toBe('700');

    await user.click(screen.getByRole('button', { name: 'Cursiva' }));

    expect(getTextSurface().style.fontStyle).toBe('italic');

    await selectTypography(user, 'Georgia');

    expect(getTextSurface().style.fontFamily).toBe('Georgia');

    expect(
      screen.getByRole('button', { name: 'Color del texto' })
    ).toBeEnabled();

    expect(getTextSurface().textContent).toBe('Nuevo contenido');
  });

  it('fits new text boxes to their natural dimensions and grows them while typing', async () => {
    const user = userEvent.setup();

    const originalBounds = Element.prototype.getBoundingClientRect;

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        if (!(this instanceof HTMLDivElement)) {
          return originalBounds.call(this);
        }

        const lines = (this.textContent ?? '').split('\n');

        const fontSize = Number.parseFloat(this.style.fontSize);

        const lineHeight = Number(this.style.lineHeight);

        if (this.dataset.editorTextNaturalWidth === 'true') {
          return new DOMRect(
            0,
            0,
            Math.max(...lines.map((line) => line.length)) * 10,
            lines.length * fontSize * lineHeight
          );
        }

        if (this.dataset.editorTextMeasure === 'true') {
          return new DOMRect(
            0,
            0,
            Number.parseFloat(this.style.width),
            lines.length * fontSize * lineHeight
          );
        }

        return originalBounds.call(this);
      }
    );

    renderWorkspace();

    const tools = within(
      screen.getByRole('group', {
        name: 'Herramientas de inserción'
      })
    );

    await user.click(
      tools.getByRole('button', {
        name: 'Textos'
      })
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Insertar textos'
    });

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Agregar texto'
      })
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Texto 1'
    });

    const initialWidth = 'Escribí tu texto'.length * 10;

    expect(parseFloat(element.style.width)).toBeCloseTo(
      (initialWidth / 1080) * 100
    );

    await user.dblClick(element);

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    const frame = input.parentElement!;

    fireEvent.change(input, {
      target: {
        value: 'Un texto considerablemente más largo'
      }
    });

    expect(parseFloat(frame.style.width)).toBeGreaterThan(
      (initialWidth / 1080) * 100
    );

    fireEvent.change(input, {
      target: {
        value: 'Hola'
      }
    });

    expect(parseFloat(frame.style.width)).toBeCloseTo((40 / 1080) * 100);

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    const updated = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Texto 1'
    });

    expect(updated).toHaveTextContent('Hola');

    expect(parseFloat(updated.style.width)).toBeCloseTo((40 / 1080) * 100);

    expect(document.querySelector('[data-editor-text-measure]')).toBeNull();

    expect(
      document.querySelector('[data-editor-text-natural-width]')
    ).toBeNull();
  });

  it('automatically fits text height while preserving its width and position', async () => {
    const user = userEvent.setup();

    // JSDOM no calcula dimensiones reales.
    // Simulamos la medicion del navegador.

    const originalBounds = Element.prototype.getBoundingClientRect;

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        if (
          !(this instanceof HTMLDivElement) ||
          this.dataset.editorTextMeasure !== 'true'
        ) {
          return originalBounds.call(this);
        }

        const lines = (this.textContent ?? '').split('\n').length;

        const fontSize = Number.parseFloat(this.style.fontSize);

        const lineHeight = Number(this.style.lineHeight);

        return new DOMRect(
          0,
          0,
          Number.parseFloat(this.style.width),
          lines * fontSize * lineHeight
        );
      }
    );

    renderWorkspace();

    await user.dblClick(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    const frame = input.parentElement!;

    const originalWidth = frame.style.width;
    const originalLeft = frame.style.left;
    const originalTop = frame.style.top;

    fireEvent.change(input, {
      target: {
        value: 'Primera\nSegunda\nTercera\nCuarta\n'
      }
    });

    const expandedHeight = parseFloat(frame.style.height);

    expect(expandedHeight).toBeCloseTo((Math.ceil(5 * 48 * 1.2) / 1350) * 100);

    expect(frame.style.width).toBe(originalWidth);
    expect(frame.style.left).toBe(originalLeft);
    expect(frame.style.top).toBe(originalTop);

    expect(input).toHaveClass('overflow-hidden');

    fireEvent.change(input, {
      target: { value: 'Una sola línea' }
    });

    const reducedHeight = parseFloat(frame.style.height);

    expect(reducedHeight).toBeLessThan(expandedHeight);

    expect(reducedHeight).toBeCloseTo((Math.ceil(48 * 1.2) / 1350) * 100);

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    expect(parseFloat(element.style.height)).toBeCloseTo(reducedHeight);

    expect(element.style.width).toBe(originalWidth);

    expect(element).toHaveTextContent('Una sola línea');

    // Cambiar el tamaño de letra tambien adapta la altura.

    await user.click(element);

    const size = screen.getByRole('textbox', {
      name: 'Tamaño de letra (px)'
    });

    await user.clear(size);
    await user.type(size, '96');
    await user.keyboard('{Enter}');

    expect(parseFloat(element.style.height)).toBeGreaterThan(reducedHeight);

    expect(parseFloat(element.style.height)).toBeCloseTo(
      (Math.ceil(96 * 1.2) / 1350) * 100
    );

    expect(element.style.width).toBe(originalWidth);

    expect(document.querySelector('[data-editor-text-measure]')).toBeNull();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves an empty text when leaving the text field', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.dblClick(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    await user.clear(input);

    expect(input).toHaveValue('');

    await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

    expect(
      screen.queryByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).not.toBeInTheDocument();

    expect(getTextSurface().textContent).toBe('');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });
  it('preserves automatic text changes when leaving with Escape', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.dblClick(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    const input = screen.getByRole('textbox', {
      name: 'Editar contenido del texto'
    });

    await user.clear(input);
    await user.keyboard('Texto actualizado');
    await user.keyboard('{Escape}');

    expect(getTextSurface().textContent).toBe('Texto actualizado');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });
  it('changes text typography size weight and style', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await selectTypography(user, 'Georgia');

    expect(getTextSurface().style.fontFamily).toBe('Georgia');

    const size = screen.getByRole('textbox', {
      name: 'Tamaño de letra (px)'
    });

    await user.clear(size);
    await user.type(size, '72');
    await user.keyboard('{Enter}');

    expect(size).toHaveValue('72');

    const bold = screen.getByRole('button', { name: 'Negrita' });

    await user.click(bold);

    expect(bold).toHaveAttribute('aria-pressed', 'true');
    expect(getTextSurface().style.fontWeight).toBe('700');

    await user.click(bold);

    expect(getTextSurface().style.fontWeight).toBe('400');

    await user.click(screen.getByRole('button', { name: 'Cursiva' }));

    expect(getTextSurface().style.fontStyle).toBe('italic');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('searches font families and previews them without modifying the text', async () => {
    const user = userEvent.setup();

    mockReadyFonts();
    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    const picker = await openTypography(user);

    const available = within(
      picker.getByRole('group', {
        name: 'Tipografías disponibles'
      })
    );

    expect(available.getAllByRole('button')).toHaveLength(39);

    expect(
      available.getByRole('button', {
        name: 'Seleccionar tipografía: Arial'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    const search = picker.getByRole('searchbox', {
      name: 'Buscar tipografía'
    });

    await user.type(search, 'montserrat');

    expect(available.getAllByRole('button')).toHaveLength(1);

    expect(available.getByText('Montserrat')).toHaveStyle({
      fontFamily: 'Montserrat'
    });

    await user.clear(search);
    await user.type(search, 'fuente-inexistente');

    expect(
      picker.getByText('No se encontraron tipografías.')
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', {
        name: 'Elegir tipografía'
      })
    ).not.toBeInTheDocument();

    expect(getTextSurface().style.fontFamily).toBe('Arial');
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('normalizes unsupported font variants when switching families', async () => {
    const user = userEvent.setup();

    mockReadyFonts();
    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await selectTypography(user, 'Montserrat');

    await user.click(screen.getByRole('button', { name: 'Negrita' }));

    await user.click(screen.getByRole('button', { name: 'Cursiva' }));

    expect(getTextSurface().style.fontWeight).toBe('700');
    expect(getTextSurface().style.fontStyle).toBe('italic');

    await selectTypography(user, 'Anton');

    expect(getTextSurface().style.fontFamily).toBe('Anton');
    expect(getTextSurface().style.fontWeight).toBe('400');
    expect(getTextSurface().style.fontStyle).toBe('normal');

    expect(screen.getByRole('button', { name: 'Negrita' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Cursiva' })).toBeDisabled();

    expect(getTextSurface()).toHaveTextContent(
      'Aprendé a organizar tus finanzas'
    );

    await selectTypography(user, 'Montserrat');

    expect(screen.getByRole('button', { name: 'Negrita' })).toBeEnabled();

    expect(screen.getByRole('button', { name: 'Cursiva' })).toBeEnabled();
  });

  it('waits for a local font before applying and measuring the text', async () => {
    const user = userEvent.setup();
    const fonts = mockDeferredMontserrat();
    const composition = createComposition();

    const originalBounds = Element.prototype.getBoundingClientRect;

    const measurements = vi.fn();

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
      function (this: Element) {
        if (
          this instanceof HTMLDivElement &&
          this.dataset.editorTextMeasure === 'true' &&
          this.style.fontFamily === 'Montserrat'
        ) {
          measurements();

          return new DOMRect(0, 0, 400, 180);
        }

        return originalBounds.call(this);
      }
    );

    renderWorkspace(composition);

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await selectTypography(user, 'Montserrat');

    expect(fonts.load).toHaveBeenCalledTimes(1);
    expect(getTextSurface().style.fontFamily).toBe('Arial');
    expect(measurements).not.toHaveBeenCalled();

    expect(screen.getByText('Cargando tipografía...')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await act(async () => {
      fonts.finish(true);
    });

    await waitFor(() => {
      expect(getTextSurface().style.fontFamily).toBe('Montserrat');
    });

    expect(measurements).toHaveBeenCalled();

    const frame = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    expect(parseFloat(frame.style.height)).toBeCloseTo(
      (180 / composition.canvas.height) * 100
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('preserves the original typography when loading fails', async () => {
    const user = userEvent.setup();
    const fonts = mockDeferredMontserrat();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await selectTypography(user, 'Montserrat');

    await act(async () => {
      fonts.finish(false);
    });

    expect(
      await screen.findByText('No se pudo cargar la tipografía.')
    ).toBeInTheDocument();

    expect(getTextSurface().style.fontFamily).toBe('Arial');
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    const picker = within(
      screen.getByRole('dialog', {
        name: 'Elegir tipografía'
      })
    );

    await user.click(
      picker.getByRole('button', {
        name: 'Seleccionar tipografía: Georgia'
      })
    );

    expect(getTextSurface().style.fontFamily).toBe('Georgia');
  });

  it('discards a pending typography change after closing the picker', async () => {
    const user = userEvent.setup();
    const fonts = mockDeferredMontserrat();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await selectTypography(user, 'Montserrat');

    expect(fonts.load).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Elegir tipografía'
        })
      ).not.toBeInTheDocument();
    });

    await act(async () => {
      fonts.finish(true);
    });

    expect(getTextSurface().style.fontFamily).toBe('Arial');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('loads the typography of an existing composition without changing its saved state', async () => {
    const fonts = mockDeferredMontserrat();
    const composition = createComposition();

    for (const page of composition.pages) {
      for (const layer of page.layers) {
        if (layer.element.type === 'TEXT') {
          layer.element.properties.fontFamily = 'Montserrat';
        }
      }
    }

    renderWorkspace(composition);

    expect(
      await screen.findByText('Cargando tipografías...')
    ).toBeInTheDocument();

    expect(fonts.load).toHaveBeenCalledTimes(1);

    await act(async () => {
      fonts.finish(true);
    });

    await waitFor(() => {
      expect(
        screen.queryByText('Cargando tipografías...')
      ).not.toBeInTheDocument();
    });

    expect(getTextSurface().style.fontFamily).toBe('Montserrat');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('previews and confirms text colors', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    const originalColor = getTextSurface().style.color;

    await user.click(screen.getByRole('button', { name: 'Color del texto' }));

    let dialog = await screen.findByRole('dialog', {
      name: 'Color del texto'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#FF0000' } }
    );

    expect(getTextSurface().style.color).toBe('rgb(255, 0, 0)');
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));

    expect(getTextSurface().style.color).toBe(originalColor);

    await user.click(screen.getByRole('button', { name: 'Color del texto' }));

    dialog = await screen.findByRole('dialog', {
      name: 'Color del texto'
    });

    fireEvent.change(
      within(dialog).getByRole('textbox', {
        name: 'Hexadecimal'
      }),
      { target: { value: '#00FF00' } }
    );

    await user.click(within(dialog).getByRole('button', { name: 'Confirmar' }));

    expect(getTextSurface().style.color).toBe('rgb(0, 255, 0)');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('aligns text horizontally and vertically without moving its frame', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    const originalLeft = element.style.left;
    const originalTop = element.style.top;

    await user.click(
      screen.getByRole('button', {
        name: 'Alineación del texto'
      })
    );

    const dialog = await screen.findByRole('dialog', {
      name: 'Alineación del texto'
    });

    await user.click(within(dialog).getByRole('button', { name: 'Izquierda' }));

    await user.click(within(dialog).getByRole('button', { name: 'Abajo' }));

    expect(getTextSurface().style.textAlign).toBe('left');

    expect(getTextSurface().style.justifyContent).toBe('flex-end');

    expect(element.style.left).toBe(originalLeft);
    expect(element.style.top).toBe(originalTop);
  });

  it('updates text spacing and rejects invalid line heights', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    await user.click(
      screen.getByRole('button', {
        name: 'Espaciado del texto'
      })
    );

    const input = await screen.findByRole('textbox', {
      name: 'Interlineado'
    });

    await user.clear(input);
    await user.type(input, '1,5');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('1,5');
    expect(getTextSurface().style.lineHeight).toBe('1.5');

    await user.clear(input);
    await user.type(input, '0');
    await user.keyboard('{Enter}');

    expect(input).toHaveValue('1,5');
    expect(input).toHaveAttribute('aria-invalid', 'true');

    const spacing = screen.getByRole('textbox', {
      name: 'Espacio entre letras (px)'
    });

    await user.clear(spacing);
    await user.type(spacing, '3');
    await user.keyboard('{Enter}');

    expect(spacing).toHaveValue('3');
  });

  it('keeps text tools contextual and prevents duplicate controls', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    for (let index = 0; index < 3; index += 1) {
      await user.click(screen.getByRole('button', { name: 'Título' }));

      expect(
        screen.getAllByRole('button', {
          name: 'Tipografía'
        })
      ).toHaveLength(1);

      expect(
        screen.getAllByRole('button', {
          name: 'Negrita'
        })
      ).toHaveLength(1);

      expect(
        screen.getAllByRole('button', {
          name: 'Opacidad'
        })
      ).toHaveLength(1);

      await user.click(screen.getByRole('button', { name: 'Rectángulo' }));

      expect(
        screen.queryByRole('button', {
          name: 'Tipografía'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getAllByRole('button', {
          name: 'Color de relleno'
        })
      ).toHaveLength(1);
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents text editing and formatting in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.dblClick(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    expect(
      screen.queryByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Editar texto' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Tipografía' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Negrita' })).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function getMediaFitTrigger() {
    return screen.getByRole('button', {
      name: 'Ajuste'
    });
  }

  function expectMediaFit(mode: string) {
    expect(getMediaFitTrigger()).toHaveAttribute(
      'title',
      `Ajuste actual: ${mode}`
    );
  }

  async function chooseMediaFit(
    user: ReturnType<typeof userEvent.setup>,
    mode: string
  ) {
    await user.click(getMediaFitTrigger());

    const menu = await screen.findByRole('dialog', {
      name: 'Opciones de ajuste multimedia'
    });

    await user.click(
      within(menu).getByRole('button', {
        name: mode
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Opciones de ajuste multimedia'
        })
      ).not.toBeInTheDocument();
    });
  }

  it('changes image fit without altering its source or geometry', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const frame = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    await user.click(frame);

    const image = frame.querySelector('img')!;

    const originalSource = image.getAttribute('src');
    const originalGeometry = frame.style.cssText;

    expectMediaFit('Encajar');
    expect(image.style.objectFit).toBe('contain');

    expect(
      screen.queryByRole('button', {
        name: 'Encajar'
      })
    ).not.toBeInTheDocument();

    await chooseMediaFit(user, 'Rellenar');

    expect(image.style.objectFit).toBe('cover');
    expectMediaFit('Rellenar');

    await chooseMediaFit(user, 'Estirar');

    expect(image.style.objectFit).toBe('fill');
    expectMediaFit('Estirar');

    expect(image.getAttribute('src')).toBe(originalSource);

    expect(frame.style.cssText).toBe(originalGeometry);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Rectángulo'
      })
    );

    await user.click(frame);

    expectMediaFit('Estirar');

    await chooseMediaFit(user, 'Encajar');

    expect(image.style.objectFit).toBe('contain');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('changes video fit without replacing the video element', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${videoAsset.name}`
      })
    );

    const frame = screen.getByRole('button', {
      name: `Seleccionar en lienzo: ${videoAsset.name}`
    });

    const video = frame.querySelector('video')!;

    const originalSource = video.getAttribute('src');
    const originalGeometry = frame.style.cssText;

    expect(video.style.objectFit).toBe('contain');

    await chooseMediaFit(user, 'Rellenar');

    expect(video.style.objectFit).toBe('cover');
    expect(frame.querySelector('video')).toBe(video);

    await chooseMediaFit(user, 'Estirar');

    expect(video.style.objectFit).toBe('fill');
    expect(frame.querySelector('video')).toBe(video);
    expect(video.getAttribute('src')).toBe(originalSource);
    expect(frame.style.cssText).toBe(originalGeometry);

    expectMediaFit('Estirar');
  });

  it('keeps media fit controls contextual and unique across selections', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    for (let index = 0; index < 5; index += 1) {
      await user.click(
        screen.getByRole('button', {
          name: 'Imagen de producto'
        })
      );

      expect(
        screen.getAllByRole('group', {
          name: 'Ajuste del recurso multimedia'
        })
      ).toHaveLength(1);

      expect(
        screen.getAllByRole('button', {
          name: 'Ajuste'
        })
      ).toHaveLength(1);

      await user.click(getMediaFitTrigger());

      const menu = await screen.findByRole('dialog', {
        name: 'Opciones de ajuste multimedia'
      });

      for (const name of ['Encajar', 'Rellenar', 'Estirar']) {
        expect(
          within(menu).getAllByRole('button', {
            name
          })
        ).toHaveLength(1);
      }

      expect(
        within(menu).getByRole('button', {
          name: 'Encajar'
        })
      ).toHaveAttribute('aria-pressed', 'true');

      await user.keyboard('{Escape}');

      await user.click(
        screen.getByRole('button', {
          name: 'Título'
        })
      );

      expect(
        screen.queryByRole('group', {
          name: 'Ajuste del recurso multimedia'
        })
      ).not.toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: 'Rectángulo'
        })
      );

      expect(
        screen.queryByRole('group', {
          name: 'Ajuste del recurso multimedia'
        })
      ).not.toBeInTheDocument();
    }

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents media fit changes in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    expect(getMediaFitTrigger()).toBeDisabled();

    expectMediaFit('Encajar');

    expect(
      screen.queryByRole('dialog', {
        name: 'Opciones de ajuste multimedia'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('dismisses the media fit menu without modifying the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Imagen de producto'
      })
    );

    await user.click(getMediaFitTrigger());

    expect(
      await screen.findByRole('dialog', {
        name: 'Opciones de ajuste multimedia'
      })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Opciones de ajuste multimedia'
        })
      ).not.toBeInTheDocument();
    });

    expect(getMediaFitTrigger()).toHaveFocus();

    await user.click(getMediaFitTrigger());

    await screen.findByRole('dialog', {
      name: 'Opciones de ajuste multimedia'
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Opciones de ajuste multimedia'
        })
      ).not.toBeInTheDocument();
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function createSafeAreaPolicyComposition() {
    const composition = createComposition();

    return {
      ...composition,
      safeArea: {
        enabled: true,
        margins: {
          top: 0.1,
          bottom: 0.1,
          left: 0.1,
          right: 0.1
        }
      }
    };
  }

  async function openTextSafeAreaMenu(
    user: ReturnType<typeof userEvent.setup>
  ) {
    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Más opciones del elemento'
      })
    );

    return within(await screen.findByTestId('contextual-safe-area-controls'));
  }

  it('shows safe area policy warnings only for restricted elements', () => {
    renderWorkspace(createSafeAreaPolicyComposition());

    expect(
      screen.getByRole('img', {
        name: 'Fuera de la zona segura: Título'
      })
    ).toBeVisible();

    expect(screen.getAllByTestId('layer-safe-area-warning')).toHaveLength(1);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('exposes safe area policy choices directly in the contextual menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition());

    const menu = await openTextSafeAreaMenu(user);

    expect(
      menu.getByRole('radio', {
        name: 'Usar regla general'
      })
    ).toBeChecked();

    expect(
      menu.getByRole('radio', {
        name: 'Respetar los márgenes'
      })
    ).toBeVisible();

    expect(
      menu.getByRole('radio', {
        name: 'Posicionamiento libre'
      })
    ).toBeVisible();

    expect(screen.getByTestId('contextual-safe-area-warning')).toBeVisible();

    expect(menu.getByTestId('element-safe-area-diagnostic')).toHaveTextContent(
      'El elemento está fuera de los márgenes.'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('changes the safe area policy without moving the element or closing the menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition());

    const menu = await openTextSafeAreaMenu(user);

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    const before = element.getAttribute('style');

    await user.click(
      menu.getByRole('radio', {
        name: 'Posicionamiento libre'
      })
    );

    expect(
      menu.getByRole('radio', {
        name: 'Posicionamiento libre'
      })
    ).toBeChecked();

    expect(element.getAttribute('style')).toBe(before);

    expect(
      screen.queryByTestId('layer-safe-area-warning')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('contextual-safe-area-warning')
    ).not.toBeInTheDocument();

    expect(
      menu.queryByTestId('element-safe-area-diagnostic')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.click(
      menu.getByRole('radio', {
        name: 'Respetar los márgenes'
      })
    );

    expect(
      menu.getByRole('radio', {
        name: 'Respetar los márgenes'
      })
    ).toBeChecked();

    expect(
      screen.getByRole('img', {
        name: 'Debe respetar la zona segura: Título'
      })
    ).toBeVisible();

    expect(menu.getByTestId('element-safe-area-diagnostic')).toBeVisible();

    expect(screen.getByTestId('contextual-safe-area-warning')).toHaveClass(
      'text-destructive'
    );
  });

  it('activates the safe area from the contextual menu', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      safeArea: {
        ...composition.safeArea,
        enabled: false
      }
    });

    const menu = await openTextSafeAreaMenu(user);

    expect(
      screen.queryByTestId('layer-safe-area-warning')
    ).not.toBeInTheDocument();

    expect(menu.queryByRole('radio')).not.toBeInTheDocument();

    expect(menu.getByText('La zona segura está desactivada.')).toBeVisible();

    await user.click(
      menu.getByRole('button', {
        name: 'Activar para toda la producción'
      })
    );

    expect(
      menu.getByRole('radio', {
        name: 'Usar regla general'
      })
    ).toBeChecked();

    expect(menu.getByTestId('element-safe-area-diagnostic')).toBeVisible();

    expect(screen.getByTestId('layer-safe-area-warning')).toBeVisible();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('explains missing safe area margins after contextual activation', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const menu = await openTextSafeAreaMenu(user);

    await user.click(
      menu.getByRole('button', {
        name: 'Activar para toda la producción'
      })
    );

    expect(
      menu.getByText(
        'Los márgenes están en 0. Ajustalos desde Configurar zona segura, en la barra superior.'
      )
    ).toBeVisible();
  });

  it('allows safe area policy inspection in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition(), false);

    const menu = await openTextSafeAreaMenu(user);

    for (const option of menu.getAllByRole('radio')) {
      expect(option).toBeDisabled();
    }

    expect(menu.getByTestId('element-safe-area-diagnostic')).toBeVisible();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents contextual safe area activation in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    const menu = await openTextSafeAreaMenu(user);

    expect(
      menu.getByRole('button', {
        name: 'Activar para toda la producción'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('ignores hidden elements in safe area policy warnings', () => {
    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === textElementId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  visible: false
                }
              }
            : layer
        )
      }))
    });

    expect(
      screen.queryByTestId('layer-safe-area-warning')
    ).not.toBeInTheDocument();
  });

  it('reports safe area policy conflicts for oversized elements', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === imageElementId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  safeAreaPolicy: 'ENFORCE',
                  transform: {
                    ...layer.element.transform,
                    width: 1080
                  }
                }
              }
            : layer
        )
      }))
    });

    expect(
      screen.getByRole('img', {
        name: 'No cabe en la zona segura: Imagen de producto'
      })
    ).toBeVisible();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Más opciones del elemento'
      })
    );

    expect(
      screen.getByTestId('element-safe-area-diagnostic')
    ).toHaveTextContent('El elemento es demasiado grande para entrar');
  });

  it.each([
    ['ENFORCE', 108, 572],
    ['WARN', 0, 800],
    ['FREE', 0, 800]
  ] as const)(
    'applies the safe area drag policy %s',
    (policy, expectedLeft, expectedRight) => {
      const composition = createSafeAreaPolicyComposition();

      renderWorkspace({
        ...composition,
        pages: composition.pages.map((page) => ({
          ...page,
          layers: page.layers.map((layer) =>
            layer.element.id === imageElementId
              ? {
                  ...layer,
                  element: {
                    ...layer.element,
                    safeAreaPolicy: policy,
                    transform: {
                      ...layer.element.transform,
                      x: 200
                    }
                  }
                }
              : layer
          )
        }))
      });

      const canvas = screen.getByTestId('composition-canvas');

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 50, 270, 337.5)
      );

      const image = screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Imagen de producto'
      });

      elementPointer(image, 'pointerdown', 170, 180);

      elementPointer(image, 'pointermove', 120, 180);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedLeft / 1080) * 100
      );

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();

      elementPointer(image, 'pointermove', 320, 180);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedRight / 1080) * 100
      );

      elementPointer(image, 'pointerup', 320, 180);

      expect(parseFloat(image.style.left)).toBeCloseTo(
        (expectedRight / 1080) * 100
      );

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('allows moving an oversized restricted element to resolve its conflict', () => {
    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === imageElementId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  safeAreaPolicy: 'ENFORCE',
                  transform: {
                    ...layer.element.transform,
                    width: 1080
                  }
                }
              }
            : layer
        )
      }))
    });

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 155, 180);
    elementPointer(image, 'pointerup', 155, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo((100 / 1080) * 100);

    expect(
      screen.getByRole('img', {
        name: 'No cabe en la zona segura: Imagen de producto'
      })
    ).toBeVisible();
  });

  function expectSafeAreaMargin(testId: string, expected: string) {
    const trigger = screen.getByRole('button', {
      name: 'Configurar zona segura'
    });

    const dialogName = 'Configuración general de zona segura';

    const wasOpen =
      screen.queryByRole('dialog', {
        name: dialogName
      }) !== null;

    if (!wasOpen) {
      fireEvent.click(trigger);
    }

    try {
      const menu = within(
        screen.getByRole('dialog', {
          name: dialogName
        })
      );

      expect(menu.getByTestId(testId)).toHaveTextContent(expected);
    } finally {
      if (!wasOpen) {
        fireEvent.click(trigger);
      }
    }
  }

  async function openGeneralSafeAreaMenu(
    user: ReturnType<typeof userEvent.setup>
  ) {
    await user.click(
      screen.getByRole('button', {
        name: 'Configurar zona segura'
      })
    );

    return within(
      await screen.findByRole('dialog', {
        name: 'Configuración general de zona segura'
      })
    );
  }

  it('applies the general safe area rule to inherited elements', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition());

    const menu = await openGeneralSafeAreaMenu(user);

    const rule = menu.getByRole('combobox', {
      name: 'Regla general de zona segura'
    });

    expect(rule).toHaveValue('BY_TYPE');

    await user.selectOptions(rule, 'ENFORCE');

    expect(rule).toHaveValue('ENFORCE');

    expect(
      screen.getByRole('img', {
        name: 'Debe respetar la zona segura: Imagen de producto'
      })
    ).toBeVisible();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 337.5)
    );

    const image = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Imagen de producto'
    });

    elementPointer(image, 'pointerdown', 130, 180);
    elementPointer(image, 'pointermove', 140, 180);
    elementPointer(image, 'pointerup', 140, 180);

    expect(parseFloat(image.style.left)).toBeCloseTo(10);
  });

  it('preserves individual safe area exceptions when the general rule changes', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === textElementId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  safeAreaPolicy: 'FREE'
                }
              }
            : layer
        )
      }))
    });

    const menu = await openGeneralSafeAreaMenu(user);

    await user.selectOptions(
      menu.getByRole('combobox', {
        name: 'Regla general de zona segura'
      }),
      'ENFORCE'
    );

    await user.keyboard('{Escape}');

    const contextualMenu = await openTextSafeAreaMenu(user);

    expect(
      contextualMenu.getByRole('radio', {
        name: 'Posicionamiento libre'
      })
    ).toBeChecked();

    expect(
      contextualMenu.queryByTestId('element-safe-area-diagnostic')
    ).not.toBeInTheDocument();

    await user.click(
      contextualMenu.getByRole('radio', {
        name: 'Usar regla general'
      })
    );

    expect(
      contextualMenu.getByRole('radio', {
        name: 'Usar regla general'
      })
    ).toBeChecked();

    expect(
      contextualMenu.getByTestId('effective-safe-area-policy')
    ).toHaveTextContent('Respetar los márgenes');

    expect(
      contextualMenu.getByTestId('element-safe-area-diagnostic')
    ).toBeVisible();
  });

  it('requires confirmation before clearing all editable safe area exceptions', async () => {
    const user = userEvent.setup();

    const composition = createSafeAreaPolicyComposition();

    renderWorkspace({
      ...composition,
      safeArea: {
        ...composition.safeArea,
        defaultPolicy: 'ENFORCE'
      },
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.id === textElementId
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  safeAreaPolicy: 'FREE'
                }
              }
            : layer
        )
      }))
    });

    const menu = await openGeneralSafeAreaMenu(user);

    await user.click(
      menu.getByRole('button', {
        name: 'Aplicar regla general a todos'
      })
    );

    await user.click(
      menu.getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(
      menu.getByRole('button', {
        name: 'Aplicar regla general a todos'
      })
    );

    await user.click(
      menu.getByRole('button', {
        name: 'Confirmar'
      })
    );

    expect(
      screen.getByRole('img', {
        name: 'Debe respetar la zona segura: Título'
      })
    ).toBeVisible();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('prevents general safe area changes in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition(), false);

    const menu = await openGeneralSafeAreaMenu(user);

    expect(
      menu.getByRole('combobox', {
        name: 'Regla general de zona segura'
      })
    ).toBeDisabled();

    expect(
      menu.getByRole('button', {
        name: 'Aplicar regla general a todos'
      })
    ).toBeDisabled();

    expect(
      menu.getByRole('checkbox', {
        name: 'Activar zona segura'
      })
    ).toBeDisabled();
  });

  it('keeps safe area settings exclusively in the general contextual menu', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSafeAreaPolicyComposition());

    const properties = screen.getByRole('region', {
      name: 'Propiedades de selección'
    });

    expect(
      screen.queryByRole('region', { name: 'Zona segura' })
    ).not.toBeInTheDocument();

    const menu = await openGeneralSafeAreaMenu(user);

    expect(screen.getAllByRole('region', { name: 'Zona segura' })).toHaveLength(
      1
    );

    expect(
      within(properties).queryByRole('region', {
        name: 'Zona segura'
      })
    ).not.toBeInTheDocument();

    expect(
      menu.getByRole('combobox', {
        name: 'Regla general de zona segura'
      })
    ).toBeVisible();

    await user.keyboard('{Escape}');

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const reopenedMenu = await openGeneralSafeAreaMenu(user);

    expect(
      reopenedMenu.getByRole('checkbox', {
        name: 'Activar zona segura'
      })
    ).toBeVisible();

    expect(screen.getAllByRole('region', { name: 'Zona segura' })).toHaveLength(
      1
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('opens element details on demand without hiding layers', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const inspector = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    const size = inspector.getByText('216 × 270');

    const layer = within(
      screen.getByRole('region', { name: 'Capas' })
    ).getByRole('button', { name: 'Rectángulo' });

    expect(size).not.toBeVisible();
    expect(layer).toBeVisible();

    await user.click(
      screen.getByRole('button', {
        name: 'Más opciones del elemento'
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Propiedades del elemento'
      })
    );

    expect(size).toBeVisible();
    expect(layer).toBeVisible();

    await user.click(
      screen.getByRole('button', {
        name: 'Cerrar propiedades del elemento'
      })
    );

    expect(size).not.toBeVisible();
    expect(layer).toBeVisible();
    expect(layer).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('closes element details when the selection changes', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Más opciones del elemento'
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Propiedades del elemento'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Cerrar propiedades del elemento'
      })
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Título' }));

    expect(
      screen.queryByRole('button', {
        name: 'Cerrar propiedades del elemento'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Título' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('formats element geometry without exposing floating-point artifacts', async () => {
    const user = userEvent.setup();

    const composition = createComposition();

    renderWorkspace({
      ...composition,
      pages: composition.pages.map((page) => ({
        ...page,
        layers: page.layers.map((layer) =>
          layer.element.type === 'SHAPE'
            ? {
                ...layer,
                element: {
                  ...layer.element,
                  transform: {
                    ...layer.element.transform,
                    x: 108.00000000001,
                    y: 135.126789,
                    width: 216.00000000001,
                    height: 270.456789
                  }
                }
              }
            : layer
        )
      }))
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    const inspector = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    expect(inspector.getByText('X: 108, Y: 135,13')).toBeInTheDocument();

    expect(inspector.getByText('216 × 270,46')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('synchronizes canvas, layer and inspector selection', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const canvasButton = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const layerButton = screen.getByRole('button', {
      name: 'Rectángulo'
    });

    const inspector = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    await user.click(canvasButton);

    expect(canvasButton).toHaveAttribute('aria-pressed', 'true');

    expect(layerButton).toHaveAttribute('aria-pressed', 'true');

    expect(inspector.getByText('216 × 270')).toBeInTheDocument();

    expect(inspector.getByText('75%')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Título'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      inspector.getByText('Título', { selector: 'dd' })
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('clears selection when clicking the canvas background', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Quitar selección desde el lienzo'
      })
    );

    expect(
      screen.getByRole('heading', { name: 'Ajustes del lienzo' })
    ).toBeInTheDocument();
  });

  it('updates the canvas when changing the active page', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Página 2'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByText('No hay elementos en esta composición.')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Ajustes del lienzo' })
    ).toBeInTheDocument();
  });

  it('preserves page and layer selection in the compact structure panel', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const panel = within(
      screen.getByRole('region', {
        name: 'Páginas'
      })
    );

    const pages = within(
      panel.getByRole('group', {
        name: 'Lista de páginas'
      })
    );

    const firstPage = pages.getByRole('button', {
      name: 'Página 1'
    });

    const secondPage = pages.getByRole('button', {
      name: 'Página 2'
    });

    expect(firstPage).toHaveAttribute('aria-pressed', 'true');
    expect(secondPage).toHaveAttribute('aria-pressed', 'false');

    const layerPanel = within(screen.getByRole('region', { name: 'Capas' }));

    expect(
      panel.queryByRole('group', {
        name: 'Elementos de Página 1'
      })
    ).not.toBeInTheDocument();

    const layers = within(
      layerPanel.getByRole('group', {
        name: 'Elementos de Página 1'
      })
    );

    const title = layers.getByRole('button', {
      name: 'Título'
    });

    await user.click(title);

    expect(title).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Título'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      layers.getByRole('button', {
        name: 'Forma oculta (oculto)'
      })
    ).toBeInTheDocument();

    await user.click(secondPage);

    expect(secondPage).toHaveAttribute('aria-pressed', 'true');
    expect(firstPage).toHaveAttribute('aria-pressed', 'false');

    expect(
      layerPanel.getByText('No hay elementos en esta composición.')
    ).toBeInTheDocument();

    await user.click(firstPage);

    expect(
      within(
        layerPanel.getByRole('group', {
          name: 'Elementos de Página 1'
        })
      ).getByRole('button', {
        name: 'Título'
      })
    ).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('collapses and expands layers without modifying the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const inspector = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    const layerPanel = within(inspector.getByRole('region', { name: 'Capas' }));

    const toggle = layerPanel.getByRole('button', { name: 'Capas' });

    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    expect(
      layerPanel.getByRole('button', { name: 'Título' })
    ).toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(
      layerPanel.queryByRole('button', { name: 'Título' })
    ).not.toBeInTheDocument();

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'true');

    expect(
      layerPanel.getByRole('button', { name: 'Título' })
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'keeps the resource panel full height beside the bottom panel in %s mode',
    (mode) => {
      renderWorkspace(
        mode === 'STATIC'
          ? createComposition()
          : createInitialComposition({
              contentType: 'REEL',
              mode: 'TEMPORAL'
            })
      );

      const resources = screen.getByRole('region', {
        name: 'Recursos del editor'
      });

      const properties = screen.getByRole('region', {
        name: 'Propiedades de selección'
      });

      const canvas = screen.getByRole('region', {
        name: 'Lienzo de composición'
      });

      const separator = screen.getByRole('separator', {
        name: 'Ajustar altura del panel inferior'
      });

      const structure = document.getElementById('editor-structure-panel');

      expect(structure).toHaveClass(
        'desktop:col-span-2',
        'desktop:col-start-2',
        'desktop:row-start-2'
      );

      expect(resources.parentElement).toHaveClass(
        'desktop:col-start-1',
        'desktop:row-start-1'
      );

      expect(properties.parentElement).toHaveClass(
        'desktop:col-start-3',
        'desktop:row-start-1'
      );

      expect(canvas.parentElement).toHaveClass(
        'desktop:col-start-2',
        'desktop:row-start-1'
      );

      expect(resources.parentElement).toHaveClass('desktop:row-span-2');

      expect(properties.parentElement).not.toHaveClass('desktop:row-span-2');

      expect(structure).toContainElement(separator);

      expect(
        screen.getByRole('slider', {
          name: 'Zoom del lienzo'
        })
      ).toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('resizes and resets the structure panel without modifying the composition', async () => {
    const storageKey = 'kinetik.editor.structureHeight.v1';

    localStorage.removeItem(storageKey);

    try {
      renderWorkspace();

      const separator = screen.getByRole('separator', {
        name: 'Ajustar altura del panel inferior'
      });

      const initialHeight = separator.getAttribute('aria-valuenow');

      expect(initialHeight).toBe('160');

      expect(separator).toHaveAttribute('aria-valuemin', '144');

      fireEvent.keyDown(separator, {
        key: 'ArrowUp'
      });

      expect(Number(separator.getAttribute('aria-valuenow'))).toBe(
        Number(initialHeight) + 16
      );

      expect(localStorage.getItem(storageKey)).toBe(
        String(Number(initialHeight) + 16)
      );

      fireEvent.keyDown(separator, {
        key: 'Home'
      });

      expect(separator).toHaveAttribute('aria-valuenow', '144');

      fireEvent.keyDown(separator, {
        key: 'End'
      });

      expect(separator).toHaveAttribute(
        'aria-valuenow',
        separator.getAttribute('aria-valuemax')!
      );

      fireEvent.doubleClick(separator);

      expect(separator.getAttribute('aria-valuenow')).toBe(initialHeight);

      expect(localStorage.getItem(storageKey)).toBeNull();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      localStorage.removeItem(storageKey);
    }
  });

  it('restores the preferred structure panel height', () => {
    const storageKey = 'kinetik.editor.structureHeight.v1';

    localStorage.setItem(storageKey, '200');

    try {
      renderWorkspace();

      expect(
        screen.getByRole('separator', {
          name: 'Ajustar altura del panel inferior'
        })
      ).toHaveAttribute('aria-valuenow', '200');

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    } finally {
      localStorage.removeItem(storageKey);
    }
  });

  it('communicates saving and recoverable failure states', async () => {
    const user = userEvent.setup();
    const composition = createComposition();
    const onSave = vi.fn();

    const idleSave: WorkspaceSave = {
      pending: false,
      blocked: false,
      error: null,
      onSave
    };

    function view(save: WorkspaceSave) {
      return (
        <QueryClientProvider client={queryClient}>
          <WorkspaceHarness composition={composition} save={save} />
        </QueryClientProvider>
      );
    }

    const { rerender } = render(view(idleSave));

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    const saveButton = screen.getByRole('button', {
      name: 'Guardar'
    });

    expect(saveButton).toBeEnabled();

    await user.click(saveButton);

    expect(onSave).toHaveBeenCalledTimes(1);

    rerender(
      view({
        ...idleSave,
        pending: true
      })
    );

    expect(screen.getByText('Guardando cambios...')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardando...' })).toBeDisabled();

    expect(screen.queryByText('Cambios sin guardar')).not.toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Editar ancho' })).toBeDisabled();

    const error = 'No se pudo guardar el borrador.';

    rerender(
      view({
        ...idleSave,
        error
      })
    );

    expect(screen.getByText('Error de guardado')).toBeInTheDocument();

    const notifications = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    const alert = within(notifications).getByRole('alert');

    expect(alert).toHaveTextContent(error);

    expect(
      screen.getByRole('region', {
        name: 'Estado del borrador'
      })
    ).not.toContainElement(alert);

    expect(
      within(notifications).getByRole('button', {
        name: 'Reintentar guardado'
      })
    ).toBeEnabled();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();

    await user.click(
      within(notifications).getByRole('button', {
        name: 'Reintentar guardado'
      })
    );

    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('communicates a blocked save without discarding local changes', async () => {
    const user = userEvent.setup();
    const composition = createComposition();
    const onSave = vi.fn();

    function view(blocked: boolean) {
      return (
        <QueryClientProvider client={queryClient}>
          <WorkspaceHarness
            composition={composition}
            canEdit={!blocked}
            save={{
              pending: false,
              blocked,
              error: null,
              onSave
            }}
          />
        </QueryClientProvider>
      );
    }

    const { rerender } = render(view(false));

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    rerender(view(true));

    expect(screen.getByText('Guardado bloqueado')).toBeInTheDocument();

    expect(screen.getByText('Modo de solo lectura.')).toBeInTheDocument();

    const saveButton = screen.getByRole('button', {
      name: 'Guardar'
    });

    expect(saveButton).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Editar ancho' })).toBeDisabled();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    expect(onSave).not.toHaveBeenCalled();

    rerender(view(false));

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  });

  it('requests resources for the current production context', async () => {
    renderWorkspace();

    expect(await screen.findByText(imageAsset.name)).toBeInTheDocument();

    expect(apiClient.get).toHaveBeenCalledWith(
      '/assets',
      expect.objectContaining({
        params: {
          projectId,
          productionId
        }
      })
    );

    expect(screen.getByText(audioAsset.name)).toBeInTheDocument();

    expect(screen.getByText(videoAsset.name)).toBeInTheDocument();
  });

  it('keeps available library assets separate from the workspace selection', async () => {
    mockWorkspaceAssets([imageAsset, audioAsset, videoAsset], []);

    renderWorkspace();

    expect(
      await screen.findByText('Todavía no agregaste recursos a este contenido.')
    ).toBeInTheDocument();

    const canvas = screen.getByTestId('composition-canvas');

    await waitFor(() => {
      expect(canvas.querySelector('img')).toHaveAttribute(
        'src',
        getMediaAssetContentUrl(imageAsset.id)
      );
    });

    expect(
      screen.queryByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      })
    ).not.toBeInTheDocument();

    expect(apiClient.get).toHaveBeenCalledWith(
      selectionEndpoint,
      expect.objectContaining({
        signal: expect.any(AbortSignal)
      })
    );
  });

  it('adds multiple library resources across different filters', async () => {
    const user = userEvent.setup();

    mockWorkspaceAssets([imageAsset, audioAsset, videoAsset], []);

    renderWorkspace();

    const libraryButton = screen.getByRole('button', {
      name: 'Biblioteca'
    });

    await waitFor(() => {
      expect(libraryButton).toBeEnabled();
    });

    await user.click(libraryButton);

    const library = within(
      await screen.findByRole('dialog', {
        name: 'Biblioteca de recursos'
      })
    );

    await user.click(
      library.getByRole('button', {
        name: `Seleccionar ${imageAsset.name}`
      })
    );

    await user.selectOptions(
      library.getByLabelText('Tipo de recurso'),
      'AUDIO'
    );

    await user.click(
      library.getByRole('button', {
        name: `Seleccionar ${audioAsset.name}`
      })
    );

    expect(library.getByText('2 recursos seleccionados')).toBeInTheDocument();

    await user.click(
      library.getByRole('button', {
        name: 'Agregar al panel'
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Biblioteca de recursos'
        })
      ).not.toBeInTheDocument();
    });

    expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(selectionEndpoint, {
      assetIds: [imageAsset.id, audioAsset.id]
    });

    expect(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      })
    ).toBeEnabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('identifies resources already included in the workspace', async () => {
    const user = userEvent.setup();

    mockWorkspaceAssets([imageAsset, audioAsset], [imageAsset.id]);

    renderWorkspace();

    const libraryButton = screen.getByRole('button', {
      name: 'Biblioteca'
    });

    await waitFor(() => {
      expect(libraryButton).toBeEnabled();
    });

    await user.click(libraryButton);

    const library = within(
      await screen.findByRole('dialog', {
        name: 'Biblioteca de recursos'
      })
    );

    expect(
      library.getByRole('button', {
        name: `${imageAsset.name}: en el panel`
      })
    ).toBeDisabled();

    expect(
      library.getByRole('button', {
        name: `Seleccionar ${audioAsset.name}`
      })
    ).toBeEnabled();

    expect(
      library.getByRole('button', {
        name: 'Agregar al panel'
      })
    ).toBeDisabled();
  });

  it('removes a workspace resource without changing the canvas or unsaved edits', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    const canvas = screen.getByTestId('composition-canvas');

    await user.click(
      screen.getByRole('button', {
        name: `Acciones del recurso: ${imageAsset.name}`
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Eliminar del panel'
      })
    );

    await waitFor(() => {
      expect(
        screen.queryByRole('button', {
          name: `Agregar al lienzo: ${imageAsset.name}`
        })
      ).not.toBeInTheDocument();
    });

    expect(apiClient.delete).toHaveBeenCalledExactlyOnceWith(
      `${selectionEndpoint}/${imageAsset.id}`
    );

    expect(canvas.querySelector('img')).toHaveAttribute(
      'src',
      getMediaAssetContentUrl(imageAsset.id)
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(canvas.style.aspectRatio).toBe('1080 / 1080');
  });

  it('preserves the selection when removing a workspace resource fails', async () => {
    const user = userEvent.setup();

    vi.mocked(apiClient.delete).mockRejectedValueOnce(
      new Error('Selection removal failed')
    );

    renderWorkspace();

    await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    await user.click(
      screen.getByRole('button', {
        name: `Acciones del recurso: ${imageAsset.name}`
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Eliminar del panel'
      })
    );

    expect(
      await screen.findByText('No se pudo quitar el recurso')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      })
    ).toBeInTheDocument();
  });

  it('disables workspace resource administration in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(screen.getByRole('button', { name: 'Biblioteca' })).toBeDisabled();

    expect(screen.getByRole('button', { name: 'Importar' })).toBeDisabled();
  });

  it.each([
    {
      scope: 'PRODUCTION',
      expected: {
        type: 'PRODUCTION',
        projectId,
        productionId
      }
    },
    {
      scope: 'PROJECT',
      expected: {
        type: 'PROJECT',
        projectId
      }
    },
    {
      scope: 'GLOBAL',
      expected: {
        type: 'GLOBAL'
      }
    }
  ] as const)(
    'imports and attaches resources with $scope scope',
    async ({ scope, expected }) => {
      const user = userEvent.setup();

      mockWorkspaceAssets([], []);

      const imported: MediaAsset = {
        ...imageAsset,
        name: 'Nueva imagen',
        scope: expected,
        file: {
          ...imageAsset.file,
          originalFileName: 'Nueva imagen.png'
        }
      };

      vi.mocked(apiClient.post).mockImplementationOnce(async (url, body) => {
        expect(url).toBe('/assets');
        expect(body).toBeInstanceOf(FormData);

        const metadata = JSON.parse(String((body as FormData).get('metadata')));

        expect(metadata.scope).toEqual(expected);
        expect(metadata.licenseInfo).toBeNull();

        storedAssets = [imported];

        return { data: imported };
      });

      renderWorkspace();

      const importButton = screen.getByRole('button', {
        name: 'Importar'
      });

      await waitFor(() => {
        expect(importButton).toBeEnabled();
      });

      await user.click(importButton);

      const panel = within(
        await screen.findByRole('dialog', {
          name: 'Importar recurso'
        })
      );

      const scopeField = panel.getByLabelText('Guardar en');

      expect(scopeField).toHaveValue('PRODUCTION');

      await user.selectOptions(scopeField, scope);

      await user.upload(
        panel.getByLabelText('Archivo multimedia'),
        new File(['image'], 'Nueva imagen.png', {
          type: 'image/png'
        })
      );

      const submit = panel.getByRole('button', {
        name: 'Importar archivo'
      });

      await waitFor(() => {
        expect(submit).toBeEnabled();
      });

      await user.click(submit);

      expect(
        await screen.findByRole('button', {
          name: `Agregar al lienzo: ${imported.name}`
        })
      ).toBeEnabled();

      expect(apiClient.post).toHaveBeenCalledWith(selectionEndpoint, {
        assetIds: [imported.id]
      });

      expect(apiClient.post).toHaveBeenCalledTimes(2);

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    }
  );

  it('retries resource attachment without uploading the file again', async () => {
    const user = userEvent.setup();

    mockWorkspaceAssets([], []);

    const imported: MediaAsset = {
      ...imageAsset,
      name: 'Imagen recuperable',
      scope: {
        type: 'PRODUCTION',
        projectId,
        productionId
      },
      file: {
        ...imageAsset.file,
        originalFileName: 'recuperable.png'
      }
    };

    const post = vi.mocked(apiClient.post);

    post.mockImplementationOnce(async (url) => {
      expect(url).toBe('/assets');

      storedAssets = [imported];

      return {
        data: imported
      };
    });

    post.mockImplementationOnce(async (url) => {
      expect(url).toBe(selectionEndpoint);

      throw new Error('Workspace attachment failed');
    });

    renderWorkspace();

    const importButton = screen.getByRole('button', {
      name: 'Importar'
    });

    await waitFor(() => {
      expect(importButton).toBeEnabled();
    });

    await user.click(importButton);

    const panel = within(
      await screen.findByRole('dialog', {
        name: 'Importar recurso'
      })
    );

    await user.upload(
      panel.getByLabelText('Archivo multimedia'),
      new File(['image'], 'recuperable.png', {
        type: 'image/png'
      })
    );

    const submit = panel.getByRole('button', {
      name: 'Importar archivo'
    });

    await waitFor(() => {
      expect(submit).toBeEnabled();
    });

    await user.click(submit);

    const retry = await panel.findByRole('button', {
      name: 'Reintentar incorporación'
    });

    expect(panel.getByRole('alert')).toBeInTheDocument();

    expect(storedAssets).toEqual([imported]);
    expect(workspaceAssetIds).toEqual([]);
    expect(post).toHaveBeenCalledTimes(2);

    await waitFor(() => {
      expect(retry).toBeEnabled();
    });

    await user.click(retry);

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', {
          name: 'Importar recurso'
        })
      ).not.toBeInTheDocument();
    });

    expect(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${imported.name}`
      })
    ).toBeEnabled();

    expect(post).toHaveBeenCalledTimes(3);

    expect(post.mock.calls.filter(([url]) => url === '/assets')).toHaveLength(
      1
    );

    expect(
      post.mock.calls.filter(([url]) => url === selectionEndpoint)
    ).toHaveLength(2);

    expect(workspaceAssetIds).toEqual([imported.id]);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  function createMediaTransfer(assetId: string) {
    return {
      types: [EDITOR_MEDIA_DRAG_TYPE],
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn(),
      getData: vi.fn(() => assetId)
    };
  }

  function dropAt(
    target: HTMLElement,
    dataTransfer: ReturnType<typeof createMediaTransfer>,
    clientX: number,
    clientY: number
  ) {
    const event = new MouseEvent('drop', {
      bubbles: true,
      cancelable: true,
      clientX,
      clientY
    });

    Object.defineProperty(event, 'dataTransfer', {
      value: dataTransfer
    });

    fireEvent(target, event);
  }

  it.each([75, 90, 100, 300])(
    'inserts a dragged image at the same canvas position at %i percent zoom',
    async (zoom) => {
      renderWorkspace();

      const source = await screen.findByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      });

      const canvas = screen.getByTestId('composition-canvas');

      fireEvent.change(
        screen.getByRole('slider', { name: 'Zoom del lienzo' }),
        { target: { value: String(zoom) } }
      );

      const scale = zoom / 50;

      const bounds = new DOMRect(100, 50, 200 * scale, 250 * scale);

      vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(bounds);

      const transfer = createMediaTransfer(imageAsset.id);

      expect(source).toHaveAttribute('draggable', 'true');

      fireEvent.dragStart(source, {
        dataTransfer: transfer
      });

      expect(transfer.setData).toHaveBeenCalledWith(
        EDITOR_MEDIA_DRAG_TYPE,
        imageAsset.id
      );

      expect(transfer.effectAllowed).toBe('copy');

      expect(
        screen.getByText('Soltá el recurso en el lienzo')
      ).toBeInTheDocument();

      fireEvent.dragOver(canvas, {
        dataTransfer: transfer
      });

      expect(transfer.dropEffect).toBe('copy');

      dropAt(
        canvas,
        transfer,
        bounds.left + bounds.width * 0.4,
        bounds.top + bounds.height * 0.6
      );

      fireEvent.dragEnd(source, {
        dataTransfer: transfer
      });

      const inserted = within(canvas).getByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name}`
      });

      expect(inserted).toHaveAttribute('aria-pressed', 'true');

      expect(parseFloat(inserted.style.left)).toBeCloseTo((112 / 1080) * 100);

      expect(parseFloat(inserted.style.top)).toBeCloseTo((570 / 1350) * 100);

      expect(
        within(screen.getByRole('region', { name: 'Capas' })).getByRole(
          'button',
          { name: imageAsset.name }
        )
      ).toHaveAttribute('aria-pressed', 'true');

      expect(
        screen.queryByText('Soltá el recurso en el lienzo')
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('inserts a dragged video into a temporal composition', async () => {
    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    const source = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${videoAsset.name}`
    });

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 270, 480)
    );

    const transfer = createMediaTransfer(videoAsset.id);

    fireEvent.dragStart(source, {
      dataTransfer: transfer
    });

    dropAt(canvas, transfer, 101, 51);

    fireEvent.dragEnd(source, {
      dataTransfer: transfer
    });

    const inserted = within(canvas).getByRole('button', {
      name: `Seleccionar en lienzo: ${videoAsset.name}`
    });

    expect(inserted.style.left).toBe('0%');
    expect(inserted.style.top).toBe('0%');

    expect(inserted.querySelector('video')).toHaveAttribute(
      'src',
      getMediaAssetContentUrl(videoAsset.id)
    );
  });

  it('cancels media dragging without inserting an element', async () => {
    renderWorkspace();

    const source = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    const transfer = createMediaTransfer(imageAsset.id);

    fireEvent.dragStart(source, {
      dataTransfer: transfer
    });

    fireEvent.dragEnd(source, {
      dataTransfer: transfer
    });

    expect(
      screen.queryByText('Soltá el recurso en el lienzo')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name}`
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('rejects drops outside the canvas and without an active drag', async () => {
    renderWorkspace();

    const source = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    const canvas = screen.getByTestId('composition-canvas');

    vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 50, 200, 250)
    );

    const transfer = createMediaTransfer(imageAsset.id);

    dropAt(canvas, transfer, 200, 150);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    fireEvent.dragStart(source, {
      dataTransfer: transfer
    });

    dropAt(canvas, transfer, 99, 150);

    fireEvent.dragEnd(source, {
      dataTransfer: transfer
    });

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name}`
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('inserts an image into the active page and selects its layer', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const insertButton = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    await user.click(screen.getByRole('button', { name: 'Página 2' }));

    await user.click(insertButton);

    const canvas = within(screen.getByTestId('composition-canvas'));

    const inserted = canvas.getByRole('button', {
      name: `Seleccionar en lienzo: ${imageAsset.name}`
    });

    expect(inserted).toHaveAttribute('aria-pressed', 'true');

    expect(inserted.querySelector('img')).toHaveAttribute(
      'src',
      getMediaAssetContentUrl(imageAsset.id)
    );

    const layers = within(screen.getByRole('region', { name: 'Capas' }));

    expect(
      layers.getByRole('button', { name: imageAsset.name })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('heading', { name: 'Ajustes de la imagen' })
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 1' }));

    expect(
      canvas.queryByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name}`
      })
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Página 2' }));

    expect(
      canvas.getByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name}`
      })
    ).toBeInTheDocument();
  });

  function getLayerOrder() {
    return within(
      screen.getByRole('group', {
        name: 'Elementos de Página 1'
      })
    )
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'))
      .map((button) => button.getAttribute('aria-label'));
  }

  it.each([true, false])(
    'reorders global layers by dragging with safe area enabled=%s',
    async (enabled) => {
      const original = createComposition();

      if (original.mode !== 'STATIC') {
        throw new Error('Expected static composition.');
      }

      const rectangle = original.pages[0].layers.find(
        (layer) => layer.element.name === 'Rectángulo'
      );

      const title = original.pages[0].layers.find(
        (layer) => layer.element.name === 'Título'
      );

      if (!rectangle || !title) {
        throw new Error('Expected visual elements.');
      }

      const { createInitialComposition } =
        await import('@/features/productions/create-initial-composition');

      const temporal = createInitialComposition(
        {
          contentType: 'REEL',
          mode: 'TEMPORAL'
        },
        () => original.pages[0].id
      );

      if (temporal.mode !== 'TEMPORAL') {
        throw new Error('Expected temporal composition.');
      }

      renderWorkspace({
        ...temporal,
        resources: original.resources,
        safeArea: {
          ...temporal.safeArea,
          enabled
        },
        tracks: [
          {
            id: '550e8400-e29b-41d4-a716-446655441201',
            name: 'Pista visual 1',
            type: 'OVERLAY',
            enabled: true,
            items: [
              {
                element: rectangle.element,
                startMs: 0,
                durationMs: temporal.scenes[0].durationMs
              }
            ]
          },
          {
            id: '550e8400-e29b-41d4-a716-446655441202',
            name: 'Pista visual 2',
            type: 'OVERLAY',
            enabled: true,
            items: [
              {
                element: title.element,
                startMs: 0,
                durationMs: temporal.scenes[0].durationMs
              }
            ]
          }
        ]
      });

      const group = screen.getByRole('group', {
        name: 'Elementos de Escena 1'
      });

      const rectangleButton = within(group).getByRole('button', {
        name: 'Rectángulo'
      });

      const titleButton = within(group).getByRole('button', {
        name: 'Título'
      });

      const handle = within(group).getByRole('button', {
        name: 'Reordenar capa: Rectángulo'
      });

      expect(handle).toBeEnabled();
      expect(handle).toHaveAttribute('draggable', 'true');

      expect(
        titleButton.compareDocumentPosition(rectangleButton) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();

      const dataTransfer = {
        effectAllowed: 'none',
        dropEffect: 'none',
        setData: vi.fn()
      };

      fireEvent.dragStart(handle, { dataTransfer });
      fireEvent.dragOver(titleButton, { dataTransfer });

      expect(screen.getByTestId('layer-drop-indicator')).toBeInTheDocument();

      fireEvent.drop(titleButton, { dataTransfer });
      fireEvent.dragEnd(handle, { dataTransfer });

      expect(
        rectangleButton.compareDocumentPosition(titleButton) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();

      expect(
        screen.queryByTestId('layer-drop-indicator')
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    }
  );

  it('reorders layers using their drag handles while preserving selection and geometry', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const layer = screen.getByRole('button', {
      name: 'Rectángulo'
    });

    await user.click(layer);

    const handle = screen.getByRole('button', {
      name: 'Reordenar capa: Rectángulo'
    });

    const target = screen.getByRole('button', {
      name: 'Título'
    });

    const rectangle = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const title = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    const originalGeometry = rectangle.style.cssText;

    const originalOrder = getLayerOrder();

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    expect(handle).toHaveAttribute('draggable', 'true');
    expect(layer).not.toHaveAttribute('draggable', 'true');

    fireEvent.dragStart(handle, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });

    expect(screen.getByTestId('layer-drop-indicator')).toBeInTheDocument();

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    fireEvent.drop(target, { dataTransfer });
    fireEvent.dragEnd(handle, { dataTransfer });

    expect(getLayerOrder()).toEqual([
      'Rectángulo',
      'Título',
      'Imagen de producto',
      'Forma oculta (oculto)'
    ]);

    expect(
      title.compareDocumentPosition(rectangle) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(rectangle.style.cssText).toBe(originalGeometry);

    expect(rectangle).toHaveAttribute('aria-pressed', 'true');
    expect(layer).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.queryByTestId('layer-drop-indicator')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('cancels layer dragging without modifying the composition', () => {
    renderWorkspace();

    const originalOrder = getLayerOrder();

    const handle = screen.getByRole('button', {
      name: 'Reordenar capa: Rectángulo'
    });

    const target = screen.getByRole('button', {
      name: 'Título'
    });

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    fireEvent.dragStart(handle, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.dragEnd(handle, { dataTransfer });

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(
      screen.queryByTestId('layer-drop-indicator')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('supports keyboard layer reordering without moving the element geometry', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const rectangle = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(rectangle);

    const originalGeometry = rectangle.style.cssText;

    const originalOrder = getLayerOrder();

    const handle = screen.getByRole('button', {
      name: 'Reordenar capa: Rectángulo'
    });

    await user.click(handle);
    await user.keyboard('{ArrowUp}');

    expect(getLayerOrder()).toEqual([
      'Título',
      'Imagen de producto',
      'Rectángulo',
      'Forma oculta (oculto)'
    ]);

    expect(rectangle.style.cssText).toBe(originalGeometry);
    expect(rectangle).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    await user.keyboard('{ArrowDown}');

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(rectangle.style.cssText).toBe(originalGeometry);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('allows reordering hidden layers without changing their visibility', () => {
    renderWorkspace();

    const handle = screen.getByRole('button', {
      name: 'Reordenar capa: Forma oculta'
    });

    const target = screen.getByRole('button', {
      name: 'Título'
    });

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    fireEvent.dragStart(handle, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    fireEvent.dragEnd(handle, { dataTransfer });

    expect(getLayerOrder()[0]).toBe('Forma oculta (oculto)');

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Forma oculta'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('prevents layer reordering in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    const originalOrder = getLayerOrder();

    const handle = screen.getByRole('button', {
      name: 'Reordenar capa: Rectángulo'
    });

    const target = screen.getByRole('button', {
      name: 'Título'
    });

    expect(handle).toBeDisabled();
    expect(handle).toHaveAttribute('draggable', 'false');

    const dataTransfer = {
      effectAllowed: 'none',
      dropEffect: 'none',
      setData: vi.fn()
    };

    fireEvent.dragStart(handle, { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('locks a layer without hiding it and prevents geometry changes', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const element = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    await user.click(element);

    const originalGeometry = element.style.cssText;

    await user.click(
      screen.getByRole('button', {
        name: 'Bloquear capa: Rectángulo'
      })
    );

    expect(element).toBeVisible();

    expect(
      screen.getByRole('button', {
        name: 'Desbloquear capa: Rectángulo'
      })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', {
        name: 'Renombrar capa: Rectángulo'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Reordenar capa: Rectángulo'
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: 'Rotar elemento'
      })
    ).not.toBeInTheDocument();

    await user.click(element);
    await user.keyboard('{ArrowRight}{ArrowDown}');

    expect(element.style.cssText).toBe(originalGeometry);

    await user.click(
      screen.getByRole('button', {
        name: 'Posición'
      })
    );

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('textbox', {
        name: 'Ancho (px)'
      })
    ).toBeDisabled();

    await user.click(
      screen.getByRole('button', {
        name: 'Desbloquear capa: Rectángulo'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Reordenar capa: Rectángulo'
      })
    ).toBeEnabled();

    expect(
      screen.getByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', {
        name: 'Rotar elemento'
      })
    ).toBeInTheDocument();

    expect(element.style.cssText).toBe(originalGeometry);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('allows hiding and showing a locked layer', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Bloquear capa: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Ocultar capa: Rectángulo'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar capa: Rectángulo'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeVisible();

    expect(
      screen.getByRole('button', {
        name: 'Desbloquear capa: Rectángulo'
      })
    ).toBeEnabled();
  });

  it('prevents direct text editing on a locked layer', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Bloquear capa: Título'
      })
    );

    const text = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Título'
    });

    await user.dblClick(text);

    expect(
      screen.queryByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Desbloquear capa: Título'
      })
    );

    await user.dblClick(text);

    expect(
      screen.getByRole('textbox', {
        name: 'Editar contenido del texto'
      })
    ).toBeInTheDocument();
  });

  it('prevents changing layer locks in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', {
        name: 'Bloquear capa: Rectángulo'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  async function openLayerDeletion(
    user: ReturnType<typeof userEvent.setup>,
    name: string
  ) {
    await user.click(
      screen.getByRole('button', {
        name: `Acciones de capa: ${name}`
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Eliminar capa'
      })
    );

    return screen.getByRole('dialog', {
      name: '¿Eliminar capa?'
    });
  }

  it('deletes the selected layer only after confirmation', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await openPosition(user);

    const dialog = await openLayerDeletion(user, 'Rectángulo');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo',
        hidden: true
      })
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Eliminar capa'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Rectángulo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('group', {
        name: 'Herramientas del elemento seleccionado'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('textbox', {
        name: 'Horizontal (px)'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('cancels layer deletion without modifying the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const originalOrder = getLayerOrder();

    const dialog = await openLayerDeletion(user, 'Rectángulo');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('deletes an unselected hidden layer while preserving the current selection', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const selected = screen.getByRole('button', {
      name: 'Rectángulo'
    });

    await user.click(selected);

    const dialog = await openLayerDeletion(user, 'Forma oculta');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Eliminar capa'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Forma oculta (oculto)'
      })
    ).not.toBeInTheDocument();

    expect(selected).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('prevents deleting locked layers', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Bloquear capa: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de capa: Rectángulo'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Eliminar capa'
      })
    ).toBeDisabled();

    expect(
      screen.getByText('Desbloqueá la capa para eliminarla.')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('dialog', { name: /^¿Eliminar / })
    ).not.toBeInTheDocument();
  });

  it('cancels contextual layer deletion with Escape without changing the composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const originalOrder = getLayerOrder();

    const dialog = await openLayerDeletion(user, 'Rectángulo');

    expect(
      within(dialog).getByTestId('contextual-delete-confirmation')
    ).toBeInTheDocument();

    expect(
      within(dialog).getByRole('button', {
        name: 'Cancelar'
      })
    ).toHaveFocus();

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    ).toBeVisible();

    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('dialog', {
        name: '¿Eliminar capa?'
      })
    ).not.toBeInTheDocument();

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('cancels contextual page deletion when clicking outside the confirmation', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de Página 1'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Eliminar página'
      })
    );

    expect(
      screen.getByRole('dialog', {
        name: '¿Eliminar Página 1?'
      })
    ).toBeInTheDocument();

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Página 2'
      })
    );

    expect(
      screen.queryByRole('dialog', {
        name: '¿Eliminar Página 1?'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Página 1'
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Página 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('prevents layer deletion in read-only mode', () => {
    renderWorkspace(createComposition(), false);

    expect(
      screen.getByRole('button', {
        name: 'Acciones de capa: Rectángulo'
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  async function duplicateLayerFromMenu(
    user: ReturnType<typeof userEvent.setup>,
    name: string
  ) {
    await user.click(
      screen.getByRole('button', {
        name: `Acciones de capa: ${name}`
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Duplicar capa'
      })
    );
  }

  it('duplicates a layer directly without opening a confirmation dialog', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const original = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalGeometry = original.style.cssText;

    await duplicateLayerFromMenu(user, 'Rectángulo');

    const copy = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo (copia)'
    });

    expect(copy).toHaveAttribute('aria-pressed', 'true');

    expect(original).toHaveAttribute('aria-pressed', 'false');

    expect(original.style.cssText).toBe(originalGeometry);

    expect(copy.style.width).toBe(original.style.width);

    expect(copy.style.height).toBe(original.style.height);

    expect(copy.style.transform).toBe(original.style.transform);

    expect(parseFloat(copy.style.left)).toBeCloseTo((128 / 1080) * 100);

    expect(parseFloat(copy.style.top)).toBeCloseTo((155 / 1350) * 100);

    expect(getLayerOrder()).toEqual([
      'Título',
      'Imagen de producto',
      'Forma oculta (oculto)',
      'Rectángulo (copia)',
      'Rectángulo'
    ]);

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('contextual-delete-confirmation')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('creates independent copies with unique layer names', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await duplicateLayerFromMenu(user, 'Rectángulo');

    await duplicateLayerFromMenu(user, 'Rectángulo');

    expect(getLayerOrder()).toEqual([
      'Título',
      'Imagen de producto',
      'Forma oculta (oculto)',
      'Rectángulo (copia)',
      'Rectángulo (copia 2)',
      'Rectángulo'
    ]);

    const secondCopy = screen.getByRole('button', {
      name: 'Rectángulo (copia 2)'
    });

    expect(secondCopy).toHaveAttribute('aria-pressed', 'true');

    const original = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalGeometry = original.style.cssText;

    await user.click(secondCopy);
    await user.keyboard('{ArrowRight}');

    expect(original.style.cssText).toBe(originalGeometry);
  });

  it('prevents duplicating locked layers', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    await user.click(
      screen.getByRole('button', {
        name: 'Bloquear capa: Rectángulo'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acciones de capa: Rectángulo'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Duplicar capa'
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: 'Rectángulo (copia)'
      })
    ).not.toBeInTheDocument();
  });

  it('integrates layer operations without modifying the original composition', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const originalOrder = getLayerOrder();

    const original = screen.getByRole('button', {
      name: 'Seleccionar en lienzo: Rectángulo'
    });

    const originalGeometry = original.style.cssText;

    // Duplicar una capa existente.

    await duplicateLayerFromMenu(user, 'Rectángulo');

    const copyName = 'Rectángulo (copia)';

    const copy = screen.getByRole('button', {
      name: `Seleccionar en lienzo: ${copyName}`
    });

    expect(copy).toHaveAttribute('aria-pressed', 'true');

    expect(getLayerOrder()).toHaveLength(originalOrder.length + 1);

    const copyGeometry = copy.style.cssText;

    // Cambiar el orden sin modificar la geometria.

    const handle = screen.getByRole('button', {
      name: `Reordenar capa: ${copyName}`
    });

    await user.click(handle);
    await user.keyboard('{ArrowUp}');

    expect(getLayerOrder().indexOf(copyName)).toBe(2);

    expect(copy.style.cssText).toBe(copyGeometry);

    // Bloquear y proteger la copia.

    await user.click(
      screen.getByRole('button', {
        name: `Bloquear capa: ${copyName}`
      })
    );

    expect(handle).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: `Renombrar capa: ${copyName}`
      })
    ).toBeDisabled();

    await user.click(copy);
    await user.keyboard('{ArrowRight}{ArrowDown}');

    expect(copy.style.cssText).toBe(copyGeometry);

    // Ocultar una capa bloqueada.

    await user.click(
      screen.getByRole('button', {
        name: `Ocultar capa: ${copyName}`
      })
    );

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).not.toBeInTheDocument();

    // Recuperar su visibilidad sin perder el bloqueo.

    await user.click(
      screen.getByRole('button', {
        name: `Mostrar capa: ${copyName}`
      })
    );

    expect(
      screen.getByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).toBeVisible();

    expect(handle).toBeDisabled();

    // Desbloquear la copia.

    await user.click(
      screen.getByRole('button', {
        name: `Desbloquear capa: ${copyName}`
      })
    );

    expect(handle).toBeEnabled();

    // Cancelar una eliminacion contextual.

    const cancelledDialog = await openLayerDeletion(user, copyName);

    await user.click(
      within(cancelledDialog).getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(
      screen.getByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).toBeInTheDocument();

    // Seleccionar el original antes de eliminar la copia.

    await user.click(original);

    const confirmedDialog = await openLayerDeletion(user, copyName);

    await user.click(
      within(confirmedDialog).getByRole('button', {
        name: 'Eliminar capa'
      })
    );

    // Recuperar el estado original de la composicion.

    expect(getLayerOrder()).toEqual(originalOrder);

    expect(original.style.cssText).toBe(originalGeometry);

    expect(original).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByTestId('contextual-delete-confirmation')
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('supports repeated insertion and places new layers on top', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const insertButton = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    await user.click(insertButton);
    await user.click(insertButton);

    const layers = within(
      screen.getByRole('group', {
        name: 'Elementos de Página 1'
      })
    );

    const buttons = layers
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'));

    expect(buttons[0]).toHaveAccessibleName(`${imageAsset.name} 2`);

    expect(buttons[0]).toHaveAttribute('aria-pressed', 'true');

    expect(buttons[1]).toHaveAccessibleName(imageAsset.name);

    const canvas = within(screen.getByTestId('composition-canvas'));

    expect(
      canvas.getByRole('button', {
        name: `Seleccionar en lienzo: ${imageAsset.name} 2`
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('inserts a video into a temporal composition', async () => {
    const user = userEvent.setup();

    renderWorkspace(
      createInitialComposition({
        contentType: 'REEL',
        mode: 'TEMPORAL'
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${videoAsset.name}`
      })
    );

    const canvas = within(screen.getByTestId('composition-canvas'));

    const inserted = canvas.getByRole('button', {
      name: `Seleccionar en lienzo: ${videoAsset.name}`
    });

    expect(inserted).toHaveAttribute('aria-pressed', 'true');

    expect(inserted.querySelector('video')).toHaveAttribute(
      'src',
      getMediaAssetContentUrl(videoAsset.id)
    );

    expect(
      within(screen.getByRole('region', { name: 'Capas' })).getByRole(
        'button',
        { name: videoAsset.name }
      )
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.getByRole('heading', { name: 'Ajustes del video' })
    ).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  function createSubtitleWorkspaceComposition(enabled = true, empty = false) {
    const composition = createGlobalWorkspaceComposition();

    if (composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    composition.tracks.push({
      id: id(110),
      name: 'Subtítulos',
      type: 'SUBTITLE',
      enabled,
      style: {
        transform: {
          x: 90,
          y: 1500,
          width: 900,
          height: 200,
          rotation: 0
        },
        opacity: 1,
        textStyle: {
          fontFamily: 'Arial',
          fontSize: 48,
          fontWeight: 600,
          fontStyle: 'NORMAL',
          color: '#FFFFFF',
          alignment: 'CENTER',
          verticalAlignment: 'MIDDLE',
          lineHeight: 1.2,
          letterSpacing: 0
        }
      },
      items: empty
        ? []
        : [
            {
              id: id(111),
              text: 'Hola a todos',
              startMs: 1000,
              durationMs: 2000,
              words: [
                {
                  text: 'Hola',
                  startMs: 0,
                  durationMs: 600
                },
                {
                  text: 'a',
                  startMs: 600,
                  durationMs: 200
                },
                {
                  text: 'todos',
                  startMs: 800,
                  durationMs: 1200
                }
              ]
            },
            {
              id: id(112),
              text: 'Bienvenidos a Kinetik',
              startMs: 4000,
              durationMs: 3000,
              words: []
            }
          ]
    });

    return composition;
  }

  it('corrects a subtitle from the timeline and preserves the other block', async () => {
    const user = userEvent.setup();
    renderWorkspace(createSubtitleWorkspaceComposition());
    await user.click(
      screen.getByRole('button', { name: 'Editar subtítulo: Hola a todos' })
    );
    const field = await screen.findByRole('textbox', {
      name: 'Editar subtítulo'
    });
    fireEvent.change(field, { target: { value: 'Hola' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    const corrected = await screen.findByRole('button', {
      name: 'Editar subtítulo: Hola'
    });
    expect(corrected).toHaveAttribute('data-duration-ms', '2000');
    await user.click(corrected);
    fireEvent.change(
      await screen.findByRole('textbox', { name: 'Editar subtítulo' }),
      { target: { value: '¡Hola   a todos!' } }
    );
    await user.keyboard('{Enter}');
    expect(
      await screen.findByRole('button', {
        name: 'Editar subtítulo: ¡Hola a todos!'
      })
    ).toHaveAttribute('data-duration-ms', '2000');
    expect(screen.getByText('Bienvenidos a Kinetik')).toBeInTheDocument();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });
  it('cancels subtitle changes and allows free text without word timings', async () => {
    const user = userEvent.setup();
    renderWorkspace(createSubtitleWorkspaceComposition());
    const open = () =>
      user.click(
        screen.getByRole('button', {
          name: 'Editar subtítulo: Bienvenidos a Kinetik'
        })
      );
    await open();
    fireEvent.change(
      await screen.findByRole('textbox', { name: 'Editar subtítulo' }),
      { target: { value: 'Cambio' } }
    );
    await user.keyboard('{Escape}');
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    await open();
    const field = await screen.findByRole('textbox', {
      name: 'Editar subtítulo'
    });
    expect(field).toHaveValue('Bienvenidos a Kinetik');
    fireEvent.change(field, { target: { value: 'Bienvenidos' } });
    await user.click(screen.getByRole('button', { name: 'Aplicar' }));
    expect(
      await screen.findByRole('button', {
        name: 'Editar subtítulo: Bienvenidos'
      })
    ).toHaveAttribute('data-start-ms', '4000');
  });
  it('represents subtitle blocks using their absolute temporal intervals', () => {
    renderWorkspace(createSubtitleWorkspaceComposition());

    const subtitles = screen.getByRole('group', {
      name: 'Pistas de subtítulos'
    });

    const first = within(subtitles)
      .getByText('Hola a todos')
      .closest('[data-timeline-subtitle-block-id]');

    const second = within(subtitles)
      .getByText('Bienvenidos a Kinetik')
      .closest('[data-timeline-subtitle-block-id]');

    expect(first).toHaveAttribute('data-start-ms', '1000');
    expect(first).toHaveAttribute('data-duration-ms', '2000');

    expect(first).toHaveStyle({
      left: '40px',
      width: '80px'
    });

    expect(second).toHaveAttribute('data-start-ms', '4000');
    expect(second).toHaveAttribute('data-duration-ms', '3000');

    expect(second).toHaveStyle({
      left: '160px',
      width: '120px'
    });

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('places visuals above subtitles and audio above the scene row', async () => {
    const user = userEvent.setup();

    renderWorkspace(createSubtitleWorkspaceComposition());

    const insert = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    await user.click(insert);

    const subtitles = screen.getByRole('group', {
      name: 'Pistas de subtítulos'
    });

    const visual = screen.getByRole('group', {
      name: 'Elementos de la línea de tiempo'
    });

    const audio = screen.getByRole('group', {
      name: 'Pistas de audio'
    });

    const main = screen
      .getByRole('button', { name: 'Escena 1' })
      .closest('[data-timeline-main-row]');

    if (!main) {
      throw new Error('Expected main timeline row.');
    }

    expect(
      visual.compareDocumentPosition(subtitles) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(
      subtitles.compareDocumentPosition(audio) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();

    expect(
      audio.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('retains disabled subtitle tracks for inspection', () => {
    renderWorkspace(createSubtitleWorkspaceComposition(false));

    const subtitles = screen.getByRole('group', {
      name: 'Pistas de subtítulos'
    });

    const row = subtitles.querySelector('[data-timeline-subtitle-row]');

    expect(row).toHaveClass('opacity-50');

    expect(within(subtitles).getByText('Hola a todos')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not allocate timeline space for empty subtitle tracks', () => {
    renderWorkspace(createSubtitleWorkspaceComposition(true, true));

    expect(
      screen.queryByRole('group', {
        name: 'Pistas de subtítulos'
      })
    ).not.toBeInTheDocument();
  });

  it('does not display subtitle tracks in static compositions', () => {
    renderWorkspace();

    expect(
      screen.queryByRole('group', {
        name: 'Pistas de subtítulos'
      })
    ).not.toBeInTheDocument();
  });

  function getAudioTimeline() {
    return screen.getByRole('group', {
      name: 'Pistas de audio'
    });
  }

  function getAudioTimelineBlocks() {
    return within(getAudioTimeline()).getAllByRole('button', {
      name: `Seleccionar audio en línea de tiempo: ${audioAsset.name}`
    });
  }

  async function insertTimelineAudio(
    user: ReturnType<typeof userEvent.setup>,
    count = 1
  ) {
    const insert = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    for (let index = 0; index < count; index += 1) {
      await user.click(insert);
    }

    return getAudioTimelineBlocks();
  }

  function mockAudioTrackGeometry() {
    const rows = getAudioTimeline().querySelectorAll<HTMLElement>(
      '[data-timeline-audio-row]'
    );

    expect(rows).toHaveLength(2);

    rows.forEach((row, index) => {
      vi.spyOn(row, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 100 + index * 30, 448, 28)
      );
    });

    return rows;
  }

  it('selects audio independently from visual elements', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [audio] = await insertTimelineAudio(user);

    await user.click(getGlobalTimelineBlock());

    expect(getGlobalTimelineBlock()).toHaveAttribute('aria-pressed', 'true');

    await user.click(audio);

    expect(audio).toHaveAttribute('aria-pressed', 'true');

    expect(getGlobalTimelineBlock()).toHaveAttribute('aria-pressed', 'false');

    await user.click(getGlobalTimelineBlock());

    expect(audio).toHaveAttribute('aria-pressed', 'false');
  });

  it('moves audio horizontally across scene boundaries', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [audio] = await insertTimelineAudio(user);

    elementPointer(audio, 'pointerdown', 40, 114);
    elementPointer(audio, 'pointermove', 240, 114);

    expect(audio).toHaveAttribute('data-start-ms', '5000');

    expect(audio).toHaveAttribute('data-timeline-dragging', 'true');

    elementPointer(audio, 'pointerup', 240, 114);

    expect(audio).toHaveAttribute('data-start-ms', '5000');

    expect(audio).toHaveAttribute('data-duration-ms', '5000');

    expect(audio).not.toHaveAttribute('data-timeline-dragging');

    expect(audio).toHaveStyle({
      left: '200px',
      width: '200px'
    });
  });

  it('moves audio into an existing track and removes the empty source', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [target, source] = await insertTimelineAudio(user, 2);

    const rows = mockAudioTrackGeometry();

    const targetTrackId = target.getAttribute('data-timeline-track-id');

    const clipId = source.getAttribute('data-timeline-audio-clip-id');

    elementPointer(source, 'pointerdown', 40, 144);
    elementPointer(source, 'pointermove', 240, 114);

    expect(source).toHaveAttribute('data-timeline-drop-valid', 'true');

    expect(rows[0]).toHaveAttribute('data-timeline-drop', 'valid');

    elementPointer(source, 'pointerup', 240, 114);

    const moved = getAudioTimelineBlocks().find(
      (block) => block.getAttribute('data-timeline-audio-clip-id') === clipId
    );

    expect(moved).toHaveAttribute('data-timeline-track-id', targetTrackId);

    expect(moved).toHaveAttribute('data-start-ms', '5000');

    expect(moved).toHaveAttribute('aria-pressed', 'true');

    expect(
      getAudioTimeline().querySelectorAll('[data-timeline-audio-row]')
    ).toHaveLength(1);
  });

  it('rejects audio relocation to an occupied interval', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [, source] = await insertTimelineAudio(user, 2);

    const rows = mockAudioTrackGeometry();

    const originalTrackId = source.getAttribute('data-timeline-track-id');

    elementPointer(source, 'pointerdown', 40, 144);
    elementPointer(source, 'pointermove', 40, 114);

    expect(rows[0]).toHaveAttribute('data-timeline-drop', 'invalid');

    expect(source).toHaveAttribute('data-timeline-drop-valid', 'false');

    elementPointer(source, 'pointerup', 40, 114);

    expect(source).toHaveAttribute('data-timeline-track-id', originalTrackId);

    expect(source).toHaveAttribute('data-start-ms', '0');

    expect(
      getAudioTimeline().querySelectorAll('[data-timeline-audio-row]')
    ).toHaveLength(2);
  });

  it('creates an audio track above an existing audio track', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [, source] = await insertTimelineAudio(user, 2);

    mockAudioTrackGeometry();

    const clipId = source.getAttribute('data-timeline-audio-clip-id');

    elementPointer(source, 'pointerdown', 40, 144);
    elementPointer(source, 'pointermove', 40, 98);

    expect(
      getAudioTimeline().querySelector(
        '[data-timeline-insertion-marker="above"]'
      )
    ).toBeInTheDocument();

    elementPointer(source, 'pointerup', 40, 98);

    const rows = getAudioTimeline().querySelectorAll(
      '[data-timeline-audio-row]'
    );

    const firstClip = rows[0].querySelector('[data-timeline-audio-clip-id]');

    expect(rows).toHaveLength(2);

    expect(firstClip).toHaveAttribute('data-timeline-audio-clip-id', clipId);

    expect(firstClip).toHaveAttribute('data-start-ms', '0');
  });

  it.each(['escape', 'pointercancel'])(
    'cancels audio movement through %s',
    async (method) => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      elementPointer(audio, 'pointerdown', 40, 114);
      elementPointer(audio, 'pointermove', 120, 114);

      expect(audio).toHaveAttribute('data-start-ms', '2000');

      if (method === 'escape') {
        fireEvent.keyDown(audio, {
          key: 'Escape'
        });
      } else {
        elementPointer(audio, 'pointercancel', 120, 114);
      }

      elementPointer(audio, 'pointerup', 120, 114);

      expect(audio).toHaveAttribute('data-start-ms', '0');

      expect(audio).not.toHaveAttribute('data-timeline-dragging');
    }
  );

  it('keeps audio tracks separate from visual tracks during dragging', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const [, source] = await insertTimelineAudio(user, 2);

    mockAudioTrackGeometry();

    const originalTrackId = source.getAttribute('data-timeline-track-id');

    elementPointer(source, 'pointerdown', 40, 144);
    elementPointer(source, 'pointermove', 120, 20);

    expect(source).toHaveAttribute('data-timeline-drop-valid', 'false');

    elementPointer(source, 'pointerup', 120, 20);

    expect(source).toHaveAttribute('data-timeline-track-id', originalTrackId);

    expect(source).toHaveAttribute('data-start-ms', '0');
  });

  describe('timeline track administration', () => {
    async function openTrackMenu(
      user: ReturnType<typeof userEvent.setup>,
      name: string
    ) {
      await user.click(
        screen.getByRole('button', {
          name: `Acciones de pista: ${name}`
        })
      );

      return screen.findByRole('dialog', {
        name: 'Administrar pista'
      });
    }

    it('renames visual tracks without modifying their timing', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const dialog = await openTrackMenu(user, 'Pista visual');

      const name = within(dialog).getByRole('textbox', {
        name: 'Nombre de la pista'
      });

      await user.clear(name);
      await user.type(name, 'Imágenes principales');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Aplicar nombre'
        })
      );

      const block = screen.getByRole('button', {
        name: 'Seleccionar en línea de tiempo: Forma global, Imágenes principales'
      });

      expect(block).toHaveAttribute('data-start-ms', '3000');

      expect(block).toHaveAttribute('data-duration-ms', '4000');

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    });

    it('disables and restores a visual track without removing its elements', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      await user.click(getGlobalTimelineBlock());

      const dialog = await openTrackMenu(user, 'Pista visual');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Desactivar pista'
        })
      );

      expect(getGlobalTimelineBlock()).toBeDisabled();

      expect(
        screen.queryByRole('button', {
          name: 'Seleccionar en lienzo: Forma global'
        })
      ).not.toBeInTheDocument();

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Activar pista'
        })
      );

      expect(getGlobalTimelineBlock()).toBeEnabled();

      expect(
        screen.getByRole('button', {
          name: 'Seleccionar en lienzo: Forma global'
        })
      ).toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('changes audio classification without changing the clip interval', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      const dialog = await openTrackMenu(user, 'Música');

      await user.selectOptions(
        within(dialog).getByRole('combobox', {
          name: 'Tipo de audio'
        }),
        'NARRATION'
      );

      expect(
        getAudioTimeline().querySelector('[data-timeline-audio-row]')
      ).toHaveAttribute('data-timeline-audio-purpose', 'NARRATION');

      expect(audio).toHaveAttribute('data-start-ms', '0');

      expect(audio).toHaveAttribute('data-duration-ms', '5000');
    });

    it('silences and restores audio tracks without removing their clips', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      const dialog = await openTrackMenu(user, 'Música');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Silenciar pista'
        })
      );

      expect(audio).toBeDisabled();

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Activar sonido'
        })
      );

      expect(audio).toBeEnabled();

      expect(audio).toHaveAttribute('data-duration-ms', '5000');
    });

    it('removes a selected audio clip and its empty track after confirmation', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      await user.click(audio);

      const dialog = await openTrackMenu(user, 'Música');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Eliminar audio'
        })
      );

      expect(audio).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Confirmar eliminación'
        })
      );

      expect(
        screen.queryByRole('group', {
          name: 'Pistas de audio'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: `Agregar a la línea de tiempo: ${audioAsset.name}`
        })
      ).toBeEnabled();
    });

    it('opens audio administration through the contextual mouse action', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      fireEvent.contextMenu(audio);

      const dialog = await screen.findByRole('dialog', {
        name: 'Administrar pista'
      });

      expect(
        within(dialog).getByRole('button', {
          name: 'Eliminar audio'
        })
      ).toBeInTheDocument();
    });

    it('removes subtitle tracks only after confirmation', async () => {
      const user = userEvent.setup();

      renderWorkspace(createSubtitleWorkspaceComposition());

      const dialog = await openTrackMenu(user, 'Subtítulos');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Eliminar pista'
        })
      );

      expect(
        screen.getByRole('group', {
          name: 'Pistas de subtítulos'
        })
      ).toBeInTheDocument();

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Confirmar eliminación'
        })
      );

      expect(
        screen.queryByRole('group', {
          name: 'Pistas de subtítulos'
        })
      ).not.toBeInTheDocument();

      expect(getGlobalTimelineBlock()).toBeInTheDocument();
    });

    it('preserves a track when its deletion is cancelled', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const dialog = await openTrackMenu(user, 'Pista visual');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Eliminar pista'
        })
      );

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Cancelar'
        })
      );

      expect(getGlobalTimelineBlock()).toBeInTheDocument();

      expect(screen.getByText('Todo guardado')).toBeInTheDocument();
    });

    it('protects tracks containing locked visual elements', async () => {
      const user = userEvent.setup();

      const composition = createGlobalWorkspaceComposition();

      if (composition.mode !== 'TEMPORAL') {
        throw new Error('Expected temporal composition.');
      }

      const track = composition.tracks[0];

      if (track.type !== 'OVERLAY') {
        throw new Error('Expected overlay track.');
      }

      track.items[0].element.locked = true;

      renderWorkspace(composition);

      const dialog = await openTrackMenu(user, 'Pista visual');

      expect(
        within(dialog).getByRole('button', {
          name: 'Eliminar pista'
        })
      ).toBeDisabled();
    });

    it('does not expose track administration in read-only mode', () => {
      renderWorkspace(createSubtitleWorkspaceComposition(), false);

      expect(
        screen.queryByRole('button', {
          name: 'Acciones de pista: Pista visual'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByRole('button', {
          name: 'Acciones de pista: Subtítulos'
        })
      ).not.toBeInTheDocument();
    });
  });

  describe('interactive audio trimming and settings', () => {
    function getAudioTrimHandle(
      audio: HTMLElement,
      edge: 'trim-start' | 'trim-end'
    ): HTMLElement {
      const handle = audio.querySelector<HTMLElement>(
        `[data-timeline-trim-edge="${edge}"]`
      );

      if (!handle) {
        throw new Error('Expected audio trim handle.');
      }

      return handle;
    }

    async function openAudioSettings(
      user: ReturnType<typeof userEvent.setup>,
      audio: HTMLElement
    ) {
      await user.click(audio);

      await user.click(
        screen.getByRole('button', {
          name: `Ajustes del audio: ${audioAsset.name}`
        })
      );

      return screen.findByRole('dialog', {
        name: 'Ajustes del audio'
      });
    }

    it('trims the leading edge and preserves the original end', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      const handle = getAudioTrimHandle(audio, 'trim-start');

      elementPointer(handle, 'pointerdown', 0, 114);
      elementPointer(audio, 'pointermove', 40, 114);

      expect(audio).toHaveAttribute('data-start-ms', '1000');
      expect(audio).toHaveAttribute('data-duration-ms', '4000');
      expect(audio).toHaveAttribute('data-source-start-ms', '1000');

      elementPointer(audio, 'pointerup', 40, 114);

      expect(audio).toHaveAttribute('data-start-ms', '1000');
      expect(audio).toHaveAttribute('data-duration-ms', '4000');
      expect(audio).toHaveAttribute('data-source-start-ms', '1000');
    });

    it('recovers previously trimmed audio through the leading edge', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      elementPointer(
        getAudioTrimHandle(audio, 'trim-start'),
        'pointerdown',
        0,
        114
      );

      elementPointer(audio, 'pointermove', 40, 114);
      elementPointer(audio, 'pointerup', 40, 114);

      elementPointer(
        getAudioTrimHandle(audio, 'trim-start'),
        'pointerdown',
        40,
        114
      );

      elementPointer(audio, 'pointermove', 0, 114);
      elementPointer(audio, 'pointerup', 0, 114);

      expect(audio).toHaveAttribute('data-start-ms', '0');
      expect(audio).toHaveAttribute('data-duration-ms', '5000');
      expect(audio).toHaveAttribute('data-source-start-ms', '0');
    });

    it('trims the trailing edge without moving the source start', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      elementPointer(
        getAudioTrimHandle(audio, 'trim-end'),
        'pointerdown',
        200,
        114
      );

      elementPointer(audio, 'pointermove', 120, 114);
      elementPointer(audio, 'pointerup', 120, 114);

      expect(audio).toHaveAttribute('data-start-ms', '0');
      expect(audio).toHaveAttribute('data-duration-ms', '3000');
      expect(audio).toHaveAttribute('data-source-start-ms', '0');

      expect(audio).toHaveStyle({
        width: '120px'
      });
    });

    it('cancels audio trimming through Escape', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      elementPointer(
        getAudioTrimHandle(audio, 'trim-end'),
        'pointerdown',
        200,
        114
      );

      elementPointer(audio, 'pointermove', 120, 114);

      expect(audio).toHaveAttribute('data-duration-ms', '3000');

      fireEvent.keyDown(audio, {
        key: 'Escape'
      });

      elementPointer(audio, 'pointerup', 120, 114);

      expect(audio).toHaveAttribute('data-duration-ms', '5000');
    });

    it('does not relocate audio vertically during trimming', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user, 2);

      mockAudioTrackGeometry();

      const originalTrackId = audio.getAttribute('data-timeline-track-id');

      elementPointer(
        getAudioTrimHandle(audio, 'trim-end'),
        'pointerdown',
        200,
        114
      );

      elementPointer(audio, 'pointermove', 120, 144);
      elementPointer(audio, 'pointerup', 120, 144);

      expect(audio).toHaveAttribute('data-duration-ms', '3000');

      expect(audio).toHaveAttribute('data-timeline-track-id', originalTrackId);

      expect(
        getAudioTimeline().querySelectorAll('[data-timeline-audio-row]')
      ).toHaveLength(2);
    });

    it('edits audio duration and volume without moving the clip', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      elementPointer(audio, 'pointerdown', 40, 114);
      elementPointer(audio, 'pointermove', 140, 114);
      elementPointer(audio, 'pointerup', 140, 114);
      expect(audio).toHaveAttribute('data-start-ms', '2500');

      const dialog = await openAudioSettings(user, audio);

      expect(
        within(dialog).queryByRole('textbox', { name: 'Inicio (s)' })
      ).not.toBeInTheDocument();
      expect(within(dialog).queryByText(/^Final:/)).not.toBeInTheDocument();

      const duration = within(dialog).getByRole('textbox', {
        name: 'Duración (s)'
      });

      const volume = within(dialog).getByRole('textbox', {
        name: 'Volumen (%)'
      });

      expect(volume).toHaveValue('100');

      await user.clear(duration);
      await user.type(duration, '3');

      await user.clear(volume);
      await user.type(volume, '75');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Aplicar'
        })
      );

      expect(audio).toHaveAttribute('data-start-ms', '2500');
      expect(audio).toHaveAttribute('data-duration-ms', '3000');
      expect(audio).toHaveAttribute('data-audio-gain', '0.75');
      expect(audio).toHaveAttribute('data-source-start-ms', '0');

      expect(
        screen.queryByRole('dialog', {
          name: 'Ajustes del audio'
        })
      ).not.toBeInTheDocument();
    });

    it('rejects invalid volume without applying timing changes', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      const dialog = await openAudioSettings(user, audio);

      const duration = within(dialog).getByRole('textbox', {
        name: 'Duración (s)'
      });

      const volume = within(dialog).getByRole('textbox', {
        name: 'Volumen (%)'
      });

      await user.clear(duration);
      await user.type(duration, '3');

      await user.clear(volume);
      await user.type(volume, '401');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Aplicar'
        })
      );

      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'entre 0 y 400 %'
      );

      expect(audio).toHaveAttribute('data-duration-ms', '5000');
      expect(audio).toHaveAttribute('data-audio-gain', '1');
    });

    it('rejects invalid timing without applying volume changes', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      const dialog = await openAudioSettings(user, audio);

      const duration = within(dialog).getByRole('textbox', {
        name: 'Duración (s)'
      });

      const volume = within(dialog).getByRole('textbox', {
        name: 'Volumen (%)'
      });

      await user.clear(duration);
      await user.type(duration, '20');

      await user.clear(volume);
      await user.type(volume, '50');

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Aplicar'
        })
      );

      expect(within(dialog).getByRole('alert')).toBeInTheDocument();

      expect(audio).toHaveAttribute('data-duration-ms', '5000');
      expect(audio).toHaveAttribute('data-audio-gain', '1');
    });

    it('removes audio editing controls when the track is disabled', async () => {
      const user = userEvent.setup();

      renderWorkspace(createGlobalWorkspaceComposition());

      const [audio] = await insertTimelineAudio(user);

      await user.click(audio);

      expect(
        screen.getByRole('button', {
          name: `Ajustes del audio: ${audioAsset.name}`
        })
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: 'Acciones de pista: Música'
        })
      );

      const dialog = await screen.findByRole('dialog', {
        name: 'Administrar pista'
      });

      await user.click(
        within(dialog).getByRole('button', {
          name: 'Silenciar pista'
        })
      );

      expect(audio).toBeDisabled();

      expect(audio.querySelectorAll('[data-timeline-trim-edge]')).toHaveLength(
        0
      );

      expect(
        screen.queryByRole('button', {
          name: `Ajustes del audio: ${audioAsset.name}`
        })
      ).not.toBeInTheDocument();
    });
  });

  it('inserts an audio resource into a temporal composition', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const insert = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    expect(insert).toBeEnabled();

    expect(insert).toHaveAttribute('draggable', 'false');

    expect(
      screen.queryByRole('group', {
        name: 'Pistas de audio'
      })
    ).not.toBeInTheDocument();

    await user.click(insert);

    const audio = screen.getByRole('group', {
      name: 'Pistas de audio'
    });

    const clip = within(audio)
      .getByText(audioAsset.name)
      .closest('[data-timeline-audio-clip-id]');

    expect(clip).toHaveAttribute('data-start-ms', '0');
    expect(clip).toHaveAttribute('data-duration-ms', '5000');

    expect(clip).toHaveStyle({
      left: '0px',
      width: '200px'
    });

    expect(audio.querySelector('[data-timeline-audio-row]')).toHaveAttribute(
      'data-timeline-audio-purpose',
      'MUSIC'
    );

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${audioAsset.name}`
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
  });

  it('inserts audio at the absolute start of the selected scene', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const insert = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    );

    await user.click(insert);

    const audio = screen.getByRole('group', {
      name: 'Pistas de audio'
    });

    const clip = within(audio)
      .getByText(audioAsset.name)
      .closest('[data-timeline-audio-clip-id]');

    expect(clip).toHaveAttribute('data-start-ms', '5000');
    expect(clip).toHaveAttribute('data-duration-ms', '5000');

    expect(clip).toHaveStyle({
      left: '200px',
      width: '200px'
    });
  });

  it('creates additional audio tracks for simultaneous clips', async () => {
    const user = userEvent.setup();

    renderWorkspace(createGlobalWorkspaceComposition());

    const insert = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    await user.click(insert);
    await user.click(insert);

    const audio = screen.getByRole('group', {
      name: 'Pistas de audio'
    });

    const rows = audio.querySelectorAll('[data-timeline-audio-row]');

    const clips = audio.querySelectorAll('[data-timeline-audio-clip-id]');

    expect(rows).toHaveLength(2);
    expect(clips).toHaveLength(2);

    expect(clips[0].getAttribute('data-timeline-audio-clip-id')).not.toBe(
      clips[1].getAttribute('data-timeline-audio-clip-id')
    );

    expect(clips[0]).toHaveAttribute('data-start-ms', '0');
    expect(clips[1]).toHaveAttribute('data-start-ms', '0');
  });

  it('prevents audio insertion in read-only temporal content', async () => {
    renderWorkspace(createGlobalWorkspaceComposition(), false);

    expect(
      await screen.findByRole('button', {
        name: `Agregar a la línea de tiempo: ${audioAsset.name}`
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('group', {
        name: 'Pistas de audio'
      })
    ).not.toBeInTheDocument();
  });

  it('keeps incompatible media visible without allowing insertion', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const audio = await screen.findByRole('button', {
      name: `Agregar a la línea de tiempo: ${audioAsset.name}`
    });

    const video = screen.getByRole('button', {
      name: `Agregar al lienzo: ${videoAsset.name}`
    });

    expect(audio).toBeDisabled();
    expect(video).toBeDisabled();

    expect(audio).toHaveAttribute('draggable', 'false');
    expect(video).toHaveAttribute('draggable', 'false');

    expect(
      screen.getByText('Audio: solo en contenido temporal')
    ).toBeInTheDocument();

    expect(screen.getByText('Solo en contenido temporal')).toBeInTheDocument();

    await user.click(audio);
    await user.click(video);

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('blocks unavailable and out-of-scope assets', async () => {
    const pending: MediaAsset = {
      ...imageAsset,
      name: 'Imagen pendiente',
      file: {
        ...imageAsset.file,
        availability: 'DELETION_PENDING'
      }
    };

    const foreign: MediaAsset = {
      ...imageAsset,
      id: id(90),
      name: 'Imagen de otro proyecto',
      scope: {
        type: 'PROJECT',
        projectId: id(91)
      }
    };

    mockWorkspaceAssets([pending, foreign]);

    renderWorkspace();

    expect(
      await screen.findByRole('button', {
        name: 'Agregar al lienzo: Imagen pendiente'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Agregar al lienzo: Imagen de otro proyecto'
      })
    ).toBeDisabled();

    expect(screen.getByText('No disponible')).toBeInTheDocument();

    expect(screen.getByText('Fuera del ámbito')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('disables resource insertion in read-only mode', async () => {
    renderWorkspace(createComposition(), false);

    expect(
      await screen.findByRole('button', {
        name: `Agregar al lienzo: ${imageAsset.name}`
      })
    ).toBeDisabled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('disables resource insertion while saving and restores it afterward', async () => {
    const composition = createComposition();
    const onSave = vi.fn();

    function view(pending: boolean) {
      return (
        <QueryClientProvider client={queryClient}>
          <WorkspaceHarness
            composition={composition}
            save={{
              pending,
              blocked: false,
              error: null,
              onSave
            }}
          />
        </QueryClientProvider>
      );
    }

    const { rerender } = render(view(false));

    const button = await screen.findByRole('button', {
      name: `Agregar al lienzo: ${imageAsset.name}`
    });

    expect(button).toBeEnabled();

    rerender(view(true));

    expect(button).toBeDisabled();

    rerender(view(false));

    expect(button).toBeEnabled();
  });

  it('filters contextual resources by type and search', async () => {
    const user = userEvent.setup();

    renderWorkspace();

    const resources = within(
      screen.getByRole('region', {
        name: 'Recursos del editor'
      })
    );

    await resources.findByText(imageAsset.name);

    await user.click(
      resources.getByRole('button', {
        name: 'Audios'
      })
    );

    expect(resources.getByText(audioAsset.name)).toBeInTheDocument();

    expect(resources.queryByText(imageAsset.name)).not.toBeInTheDocument();

    await user.click(
      resources.getByRole('button', {
        name: 'Todos'
      })
    );

    await user.type(
      resources.getByRole('searchbox', {
        name: 'Buscar recursos'
      }),
      'producto.png'
    );

    expect(resources.getByText(imageAsset.name)).toBeInTheDocument();

    expect(resources.queryByText(audioAsset.name)).not.toBeInTheDocument();
  });

  it('recovers from a failed resource request', async () => {
    vi.mocked(apiClient.get).mockRejectedValueOnce(
      new Error('Resource request failed')
    );

    const user = userEvent.setup();

    renderWorkspace();

    expect(
      await screen.findByText('No se pudieron actualizar los recursos.')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar recursos'
      })
    );

    expect(await screen.findByText(imageAsset.name)).toBeInTheDocument();

    expect(
      screen.getByRole('region', {
        name: 'Lienzo de composición'
      })
    ).toBeInTheDocument();
  });

  it('supports visual inspection in read-only mode', async () => {
    const user = userEvent.setup();

    renderWorkspace(createComposition(), false);

    expect(screen.getByText('Modo de solo lectura.')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Seleccionar en lienzo: Rectángulo'
      })
    );

    expect(
      within(
        screen.getByRole('region', {
          name: 'Propiedades de selección'
        })
      ).getByText('216 × 270')
    ).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });
});
