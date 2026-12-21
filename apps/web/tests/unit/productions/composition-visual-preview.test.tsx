import { act, render, screen } from '@testing-library/react';

import { describe, expect, it } from 'vitest';

import {
  evaluateCompositionFrame,
  staticCompositionDocumentSchema,
  temporalCompositionDocumentSchema,
  type CompositionShapeElement,
  type CompositionTextElement,
  type CompositionSubtitleTrack,
  type MediaAsset
} from '@kinetik/contracts';

import { CompositionVisualPreview } from '@/features/productions/editor/composition-visual-preview';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

import { mockMedia } from './mock-composition-video';

const id = (value: number) =>
  `550e8400-e29b-41d4-a716-${String(value).padStart(12, '0')}`;

const checksum = 'a'.repeat(64);
const date = '2026-12-18T12:00:00.000Z';

const transform = {
  x: 100,
  y: 200,
  width: 500,
  height: 500,
  rotation: 15
};

const common = {
  schemaVersion: 1,

  canvas: {
    width: 1000,
    height: 2000,
    backgroundColor: '#112233'
  },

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

function text(value: number, label: string): CompositionTextElement {
  return {
    id: id(value),
    name: label,
    type: 'TEXT',
    transform,
    visible: true,
    opacity: 1,
    properties: {
      text: label,
      fontFamily: 'Arial',
      fontSize: 50,
      fontWeight: 600,
      fontStyle: 'NORMAL',
      color: '#FFFFFF',
      alignment: 'CENTER',
      verticalAlignment: 'MIDDLE',
      lineHeight: 1.2,
      letterSpacing: 0
    }
  };
}

const shape: CompositionShapeElement = {
  id: id(10),
  name: 'Rectángulo',
  type: 'SHAPE',
  transform,
  visible: true,
  locked: true,
  opacity: 0.75,
  properties: {
    shape: 'RECTANGLE',
    fillColor: '#336699',
    stroke: null,
    cornerRadius: 0
  }
};

const imageAsset: MediaAsset = {
  id: id(100),
  name: 'Imagen',
  description: null,
  scope: {
    type: 'GLOBAL'
  },
  originType: 'IMPORTED',
  licenseInfo: null,
  createdAt: date,
  updatedAt: date,
  file: {
    id: id(101),
    originalFileName: 'imagen.png',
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

const videoAsset: MediaAsset = {
  ...imageAsset,
  id: id(102),
  name: 'Video',
  file: {
    ...imageAsset.file,
    id: id(103),
    originalFileName: 'video.mp4',
    metadata: {
      mediaType: 'VIDEO',
      format: 'MP4',
      width: 1000,
      height: 2000,
      durationMs: 5000,
      videoCodec: 'h264',
      audioCodec: null
    }
  }
};

function createStaticComposition() {
  return staticCompositionDocumentSchema.parse({
    ...common,
    contentType: 'CAROUSEL',
    mode: 'STATIC',
    output: {
      format: 'PNG'
    },
    resources: [
      {
        id: id(200),
        assetFileId: imageAsset.file.id,
        name: 'Imagen',
        checksum,
        mediaType: 'IMAGE'
      }
    ],
    pages: [
      {
        id: id(1),
        name: 'Página 1',
        layers: [
          { element: shape },
          {
            element: {
              ...text(11, 'Texto oculto'),
              visible: false
            }
          },
          {
            element: {
              id: id(12),
              name: 'Imagen',
              type: 'IMAGE',
              transform,
              visible: true,
              opacity: 1,
              properties: {
                resourceId: id(200),
                fit: 'CONTAIN'
              }
            }
          },
          {
            element: text(13, 'Primera página')
          }
        ]
      },
      {
        id: id(2),
        name: 'Página 2',
        layers: [
          {
            element: text(14, 'Segunda página')
          }
        ]
      },
      {
        id: id(3),
        name: 'Página vacía',
        layers: []
      }
    ]
  });
}

function createTemporalComposition() {
  return temporalCompositionDocumentSchema.parse({
    ...common,
    contentType: 'REEL',
    mode: 'TEMPORAL',
    timing: {
      fps: 30
    },
    output: {
      format: 'MP4'
    },
    resources: [
      {
        id: id(201),
        assetFileId: videoAsset.file.id,
        name: 'Video',
        checksum,
        mediaType: 'VIDEO',
        durationMs: 5000
      }
    ],
    scenes: [
      {
        id: id(20),
        name: 'Escena 1',
        durationMs: 1000,
        layers: [
          {
            element: text(30, 'Primera escena'),
            startMs: 0,
            durationMs: 1000
          },
          {
            element: text(31, 'Texto temporal'),
            startMs: 250,
            durationMs: 250
          }
        ]
      },
      {
        id: id(21),
        name: 'Escena 2',
        durationMs: 1000,
        layers: [
          {
            element: text(32, 'Segunda escena'),
            startMs: 0,
            durationMs: 1000
          },
          {
            element: {
              id: id(33),
              name: 'Video',
              type: 'VIDEO',
              transform,
              visible: true,
              opacity: 1,
              properties: {
                resourceId: id(201),
                fit: 'COVER',
                sourceStartMs: 500,
                audioGain: 1
              }
            },
            startMs: 200,
            durationMs: 500
          }
        ]
      }
    ],
    tracks: [
      {
        id: id(40),
        name: 'Superposición',
        type: 'OVERLAY',
        enabled: true,
        items: [
          {
            element: text(41, 'Superposición global'),
            startMs: 750,
            durationMs: 500
          }
        ]
      },
      {
        id: id(42),
        name: 'Pista desactivada',
        type: 'OVERLAY',
        enabled: false,
        items: [
          {
            element: text(43, 'Elemento desactivado'),
            startMs: 0,
            durationMs: 2000
          }
        ]
      }
    ]
  });
}

function createSubtitleComposition() {
  const composition = createTemporalComposition();

  const track: CompositionSubtitleTrack = {
    id: id(60),
    name: 'Subtítulos',
    type: 'SUBTITLE',
    enabled: true,
    style: {
      transform: {
        x: 100,
        y: 1500,
        width: 800,
        height: 300,
        rotation: 5
      },
      opacity: 0.8,
      textStyle: {
        fontFamily: 'Arial',
        fontSize: 48,
        fontWeight: 600,
        fontStyle: 'ITALIC',
        color: '#FFFFFF',
        alignment: 'CENTER',
        verticalAlignment: 'MIDDLE',
        lineHeight: 1.2,
        letterSpacing: 0
      }
    },
    items: [
      {
        id: id(61),
        text: 'Hola, mundo',
        startMs: 750,
        durationMs: 500,
        words: [
          {
            text: 'Hola,',
            startMs: 0,
            durationMs: 200
          },
          {
            text: 'mundo',
            startMs: 200,
            durationMs: 300
          }
        ]
      },
      {
        id: id(62),
        text: 'Segundo subtítulo',
        startMs: 1250,
        durationMs: 250,
        words: []
      }
    ]
  };

  composition.tracks.push(track, {
    ...structuredClone(track),
    id: id(63),
    name: 'Subtítulos desactivados',
    enabled: false,
    items: [
      {
        id: id(64),
        text: 'Subtítulo desactivado',
        startMs: 0,
        durationMs: 2000,
        words: []
      }
    ]
  });

  return temporalCompositionDocumentSchema.parse(composition);
}

function renderedElementIds(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll('[data-composition-preview-element]'),
    (element) => element.getAttribute('data-composition-preview-element')
  );
}

describe('CompositionVisualPreview', () => {
  describe('static compositions', () => {
    it('renders the selected page in visual order', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(1)}
          assets={[imageAsset]}
        />
      );

      expect(renderedElementIds(container)).toEqual([id(10), id(12), id(13)]);

      expect(screen.getByText('Primera página')).toBeInTheDocument();

      expect(screen.queryByText('Texto oculto')).not.toBeInTheDocument();

      expect(screen.queryByText('Segunda página')).not.toBeInTheDocument();

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('preserves canvas properties and element geometry', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(1)}
          assets={[imageAsset]}
        />
      );

      const preview = screen.getByRole('region', {
        name: 'Previsualización de la composición'
      });

      expect(preview.style.aspectRatio).toBe('1000 / 2000');

      expect(preview).toHaveStyle({
        backgroundColor: 'rgb(17, 34, 51)'
      });

      const rectangle = container.querySelector(
        `[data-composition-preview-element="${id(10)}"]`
      );

      expect(rectangle).toHaveStyle({
        left: '10%',
        top: '10%',
        width: '50%',
        height: '25%',
        transform: 'rotate(15deg)',
        opacity: '0.75'
      });
    });

    it('uses the shared image representation', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(1)}
          assets={[imageAsset]}
        />
      );

      const image = container.querySelector('img');

      expect(image).toHaveAttribute(
        'src',
        getMediaAssetContentUrl(imageAsset.id)
      );

      expect(image).toHaveStyle({
        objectFit: 'contain'
      });
    });

    it('represents unavailable resources', () => {
      render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(1)}
          assets={[]}
        />
      );

      expect(screen.getByText('Recurso no disponible')).toBeInTheDocument();
    });

    it('updates the elements when the selected page changes', () => {
      const composition = createStaticComposition();

      const { container, rerender } = render(
        <CompositionVisualPreview
          composition={composition}
          pageId={id(1)}
          assets={[imageAsset]}
        />
      );

      rerender(
        <CompositionVisualPreview
          composition={composition}
          pageId={id(2)}
          assets={[imageAsset]}
        />
      );

      expect(renderedElementIds(container)).toEqual([id(14)]);

      expect(screen.getByText('Segunda página')).toBeInTheDocument();

      expect(screen.queryByText('Primera página')).not.toBeInTheDocument();
    });

    it('renders a valid empty page with its canvas', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(3)}
          assets={[]}
        />
      );

      expect(screen.getByRole('region')).toBeInTheDocument();

      expect(renderedElementIds(container)).toEqual([]);
    });

    it('does not render an unknown page', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createStaticComposition()}
          pageId={id(999)}
          assets={[]}
        />
      );

      expect(container).toBeEmptyDOMElement();
    });
  });

  describe('temporal compositions', () => {
    it.each([
      [0, [30]],
      [249, [30]],
      [250, [30, 31]],
      [499, [30, 31]],
      [500, [30]],
      [749, [30]],
      [750, [30, 41]],
      [999, [30, 41]],
      [1000, [32, 41]],
      [1200, [32, 33, 41]],
      [1250, [32, 33]],
      [1700, [32]],
      [1999, [32]]
    ] as const)(
      'renders active elements in visual order at %s ms',
      (timeMs, expected) => {
        const { container } = render(
          <CompositionVisualPreview
            composition={createTemporalComposition()}
            timeMs={timeMs}
            assets={[videoAsset]}
          />
        );

        expect(renderedElementIds(container)).toEqual(expected.map(id));
      }
    );

    it('renders evaluated frames with the same visual and media timing', () => {
      const composition = createSubtitleComposition();
      const view = (timeMs: number) => (
        <CompositionVisualPreview
          composition={composition}
          frame={evaluateCompositionFrame(composition, timeMs)}
          assets={[videoAsset]}
        />
      );

      const { container, rerender } = render(view(1200));

      expect(renderedElementIds(container)).toEqual([id(32), id(33), id(41)]);

      expect(screen.getByText('Hola, mundo')).toBeVisible();
      expect(
        screen.queryByText('Subtítulo desactivado')
      ).not.toBeInTheDocument();

      const video = container.querySelector('video')!;
      const media = mockMedia(video);

      media.loadMetadata();

      expect(media.seek).toHaveBeenLastCalledWith(0.5);
      expect(media.play).not.toHaveBeenCalled();

      rerender(view(1250));

      expect(renderedElementIds(container)).toEqual([id(32), id(33)]);
      expect(screen.getByText('Segundo subtítulo')).toBeVisible();
      expect(screen.queryByText('Hola, mundo')).not.toBeInTheDocument();
      expect(container.querySelector('video')).toBe(video);
      expect(media.seek).toHaveBeenLastCalledWith(0.55);

      rerender(view(2000));

      expect(container).toBeEmptyDOMElement();
    });

    it('preserves global elements across scene boundaries', () => {
      const composition = createTemporalComposition();

      const { rerender } = render(
        <CompositionVisualPreview
          composition={composition}
          timeMs={999}
          assets={[videoAsset]}
        />
      );

      const overlay = screen.getByText('Superposición global');

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={1000}
          assets={[videoAsset]}
        />
      );

      expect(screen.getByText('Superposición global')).toBe(overlay);

      expect(screen.getByText('Segunda escena')).toBeInTheDocument();

      expect(screen.queryByText('Primera escena')).not.toBeInTheDocument();
    });

    it('represents active videos without starting playback', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createTemporalComposition()}
          timeMs={1200}
          assets={[videoAsset]}
        />
      );

      const video = container.querySelector('video');

      expect(video).toHaveAttribute(
        'src',
        getMediaAssetContentUrl(videoAsset.id)
      );

      expect(video).toHaveStyle({
        objectFit: 'cover'
      });

      expect(video?.muted).toBe(true);

      expect(video?.paused).toBe(true);
    });

    it('synchronizes a trimmed video with the composition clock', async () => {
      const composition = createTemporalComposition();

      const view = (timeMs: number, isPlaying: boolean) => (
        <CompositionVisualPreview
          composition={composition}
          timeMs={timeMs}
          assets={[videoAsset]}
          isPlaying={isPlaying}
        />
      );

      const { container, rerender } = render(view(1250, false));

      const video = container.querySelector('video')!;

      expect(video).toBeInTheDocument();

      const media = mockMedia(video);

      media.loadMetadata();

      expect(media.seek).toHaveBeenLastCalledWith(0.55);

      expect(media.play).not.toHaveBeenCalled();

      await act(async () => {
        rerender(view(1250, true));
      });

      expect(media.play).toHaveBeenCalledTimes(1);
      expect(container.querySelector('video')).toBe(video);

      rerender(view(1450, true));

      expect(media.seek).toHaveBeenLastCalledWith(0.75);

      expect(media.play).toHaveBeenCalledTimes(1);

      rerender(view(1500, false));

      expect(media.pause).toHaveBeenCalledTimes(1);
      expect(media.seek).toHaveBeenLastCalledWith(0.8);

      expect(container.querySelector('video')).toBe(video);

      rerender(view(1700, false));

      expect(container.querySelector('video')).toBeNull();
    });

    it('preserves a global video across scene boundaries', async () => {
      const composition = createTemporalComposition();

      const videoLayer = composition.scenes[1].layers.find(
        (layer) => layer.element.type === 'VIDEO'
      );

      if (!videoLayer || videoLayer.element.type !== 'VIDEO') {
        throw new Error('Expected a video layer.');
      }

      composition.tracks.push({
        id: id(44),
        name: 'Global video',
        type: 'OVERLAY',
        enabled: true,
        items: [
          {
            startMs: 750,
            durationMs: 1000,
            element: {
              ...structuredClone(videoLayer.element),
              id: id(45),
              properties: {
                ...videoLayer.element.properties,
                sourceStartMs: 1000
              }
            }
          }
        ]
      });

      const view = (timeMs: number) => (
        <CompositionVisualPreview
          composition={composition}
          timeMs={timeMs}
          assets={[videoAsset]}
          isPlaying
        />
      );

      const { container, rerender } = render(view(900));

      const video = container.querySelector('video')!;

      const media = mockMedia(video);

      await act(async () => {
        media.loadMetadata();
      });

      expect(media.seek).toHaveBeenLastCalledWith(1.15);

      expect(media.play).toHaveBeenCalledTimes(1);

      expect(screen.getByText('Primera escena')).toBeInTheDocument();

      rerender(view(1100));

      expect(screen.getByText('Segunda escena')).toBeInTheDocument();

      expect(container.querySelector('video')).toBe(video);

      expect(media.seek).toHaveBeenLastCalledWith(1.35);

      expect(media.play).toHaveBeenCalledTimes(1);
    });

    it.each([-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, 2000, 2001])(
      'does not render an unavailable time: %s',
      (timeMs) => {
        const { container } = render(
          <CompositionVisualPreview
            composition={createTemporalComposition()}
            timeMs={timeMs}
            assets={[]}
          />
        );

        expect(container).toBeEmptyDOMElement();
      }
    );

    it('renders subtitle blocks only within their temporal intervals', () => {
      const composition = createSubtitleComposition();

      const { rerender } = render(
        <CompositionVisualPreview
          composition={composition}
          timeMs={749}
          assets={[]}
        />
      );

      expect(screen.queryByText('Hola, mundo')).not.toBeInTheDocument();

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={750}
          assets={[]}
        />
      );

      expect(screen.getByText('Hola, mundo')).toBeVisible();
      expect(
        screen.queryByText('Subtítulo desactivado')
      ).not.toBeInTheDocument();

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={1000}
          assets={[]}
        />
      );

      expect(screen.getByText('Segunda escena')).toBeVisible();
      expect(screen.getByText('Hola, mundo')).toBeVisible();

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={1250}
          assets={[]}
        />
      );

      expect(screen.queryByText('Hola, mundo')).not.toBeInTheDocument();
      expect(screen.getByText('Segundo subtítulo')).toBeVisible();

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={1500}
          assets={[]}
        />
      );

      expect(screen.queryByText('Segundo subtítulo')).not.toBeInTheDocument();
    });

    it('preserves subtitle geometry, opacity and text styling', () => {
      const { container } = render(
        <CompositionVisualPreview
          composition={createSubtitleComposition()}
          timeMs={750}
          assets={[]}
        />
      );

      const block = container.querySelector(
        `[data-composition-subtitle-block-id="${id(61)}"]`
      );

      expect(block).toHaveStyle({
        left: '10%',
        top: '75%',
        width: '80%',
        height: '15%',
        transform: 'rotate(5deg)',
        opacity: '0.8'
      });

      expect(block).toHaveClass('pointer-events-none');

      expect(screen.getByText('Hola, mundo').parentElement).toHaveStyle({
        fontFamily: 'Arial',
        fontWeight: '600',
        fontStyle: 'italic',
        textAlign: 'center'
      });

      const overlay = container.querySelector(
        `[data-composition-preview-element="${id(41)}"]`
      );

      expect(
        overlay!.compareDocumentPosition(block!) &
          Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();

      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('does not modify the composition document', () => {
      const composition = createTemporalComposition();

      const original = structuredClone(composition);

      const { rerender } = render(
        <CompositionVisualPreview
          composition={composition}
          timeMs={750}
          assets={[videoAsset]}
        />
      );

      rerender(
        <CompositionVisualPreview
          composition={composition}
          timeMs={1500}
          assets={[videoAsset]}
        />
      );

      expect(composition).toEqual(original);
    });
  });
});
