import type { MediaAsset } from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  createEditorState,
  editorReducer,
  findGlobalVisualLayer,
  getActiveContainer,
  getSelectedElement,
  hasUnsavedChanges,
  type EditorState
} from '@/features/productions/editor-state';

import {
  asset,
  projectId,
  productionId,
  pendingAsset,
  deletedAsset
} from '../resources/fixtures';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

const elementId = id(90);
const resourceId = id(91);

function createState(mode: 'STATIC' | 'TEMPORAL') {
  return createEditorState(
    productionId,
    createInitialComposition(
      mode === 'STATIC'
        ? { contentType: 'CAROUSEL', mode }
        : { contentType: 'REEL', mode },
      () => id(80)
    ),
    1
  );
}

function insert(
  state: EditorState,
  mediaAsset: MediaAsset = asset,
  nextElementId = elementId,
  nextResourceId = resourceId
) {
  return editorReducer(state, {
    type: 'add-media-element',
    asset: mediaAsset,
    projectId,
    elementId: nextElementId,
    resourceId: nextResourceId,
    newTrackId: id(94)
  });
}

function createVideo(durationMs: number): MediaAsset {
  return {
    ...asset,
    id: id(70),
    name: 'Video de prueba',
    file: {
      ...asset.file,
      id: id(71),
      originalFileName: 'video.mp4',
      metadata: {
        mediaType: 'VIDEO',
        format: 'MP4',
        width: 1920,
        height: 1080,
        durationMs,
        videoCodec: 'h264',
        audioCodec: 'aac'
      }
    }
  };
}

const audio: MediaAsset = {
  ...asset,
  file: {
    ...asset.file,
    originalFileName: 'audio.wav',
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

describe('editor media insertion', () => {
  it('places the element around the requested insertion point', () => {
    const state = createState('STATIC');

    const next = editorReducer(state, {
      type: 'add-media-element',
      asset,
      projectId,
      elementId,
      resourceId,
      point: { x: 540, y: 700 }
    });

    const element = getSelectedElement(next);

    if (!element) {
      throw new Error('Expected an inserted element');
    }

    expect(element.transform.x + element.transform.width / 2).toBeCloseTo(540);

    expect(element.transform.y + element.transform.height / 2).toBeCloseTo(700);
  });

  it.each(['top-left', 'bottom-right'] as const)(
    'keeps the inserted element within the %s canvas corner',
    (corner) => {
      const state = createState('STATIC');
      const canvas = state.composition.canvas;

      const point =
        corner === 'top-left'
          ? { x: 0, y: 0 }
          : { x: canvas.width, y: canvas.height };

      const next = editorReducer(state, {
        type: 'add-media-element',
        asset,
        projectId,
        elementId,
        resourceId,
        point
      });

      const element = getSelectedElement(next);

      if (!element) {
        throw new Error('Expected an inserted element');
      }

      const { x, y, width, height } = element.transform;

      if (corner === 'top-left') {
        expect(x).toBe(0);
        expect(y).toBe(0);
      } else {
        expect(x + width).toBeCloseTo(canvas.width);
        expect(y + height).toBeCloseTo(canvas.height);
      }

      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
    }
  );

  it('rejects invalid insertion points without changing state', () => {
    const state = createState('STATIC');

    for (const point of [
      { x: Number.NaN, y: 0 },
      { x: 0, y: Number.POSITIVE_INFINITY },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
      { x: state.composition.canvas.width + 1, y: 0 },
      { x: 0, y: state.composition.canvas.height + 1 }
    ]) {
      expect(
        editorReducer(state, {
          type: 'add-media-element',
          asset,
          projectId,
          elementId,
          resourceId,
          point
        })
      ).toBe(state);
    }
  });

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'inserts an image preserving its aspect ratio in %s mode',
    (mode) => {
      const state = createState(mode);

      const next = insert(state);

      const element = getSelectedElement(next);

      expect(element).toMatchObject({
        id: elementId,
        type: 'IMAGE',
        name: asset.name,
        properties: {
          resourceId,
          fit: 'CONTAIN'
        },
        opacity: 1,
        visible: true
      });

      if (!element) {
        throw new Error('Expected an inserted element');
      }

      const { width, height, x, y } = element.transform;
      const canvas = state.composition.canvas;

      expect(width / height).toBeCloseTo(1080 / 1920);
      expect(width).toBeLessThanOrEqual(canvas.width * 0.8);
      expect(height).toBeLessThanOrEqual(canvas.height * 0.8);
      expect(x + width / 2).toBeCloseTo(canvas.width / 2);
      expect(y + height / 2).toBeCloseTo(canvas.height / 2);

      expect(next.composition.resources).toEqual([
        {
          id: resourceId,
          assetFileId: asset.file.id,
          checksum: asset.file.checksum,
          name: asset.name,
          mediaType: 'IMAGE'
        }
      ]);

      const layer =
        mode === 'TEMPORAL'
          ? findGlobalVisualLayer(next.composition, elementId)?.layer
          : getActiveContainer(next).layers[0];

      expect(layer).toBeDefined();

      if (mode === 'TEMPORAL') {
        expect(layer).toMatchObject({
          startMs: 0,
          durationMs: 5000
        });
      } else {
        expect(layer).not.toHaveProperty('startMs');
        expect(layer).not.toHaveProperty('durationMs');
      }

      expect(state.composition.resources).toEqual([]);
      expect(next.savedComposition).toEqual(state.composition);
      expect(hasUnsavedChanges(next)).toBe(true);
    }
  );

  it.each([
    [2000, 2000],
    [12000, 5000]
  ])(
    'limits a %i ms video to %i ms without extending the scene',
    (durationMs, expectedDuration) => {
      const state = createState('TEMPORAL');

      const next = insert(state, createVideo(durationMs));

      expect(getActiveContainer(next)).toMatchObject({
        durationMs: 5000,
        layers: []
      });

      expect(findGlobalVisualLayer(next.composition, elementId)).toMatchObject({
        trackId: id(94),
        layer: {
          startMs: 0,
          durationMs: expectedDuration,
          element: {
            type: 'VIDEO',
            properties: {
              resourceId,
              fit: 'CONTAIN',
              sourceStartMs: 0,
              audioGain: 1
            }
          }
        }
      });

      expect(next.composition.resources[0]).toMatchObject({
        mediaType: 'VIDEO',
        durationMs
      });

      expect(next.selectedElementId).toBe(elementId);
    }
  );

  it('inserts a video at the absolute start of the second scene', () => {
    const state = createState('TEMPORAL');

    const secondScene = editorReducer(state, {
      type: 'add-container',
      containerId: id(81)
    });

    const next = insert(secondScene, createVideo(2000));

    expect(findGlobalVisualLayer(next.composition, elementId)).toMatchObject({
      trackId: id(94),
      layer: {
        startMs: 5000,
        durationMs: 2000,
        element: { type: 'VIDEO' }
      }
    });

    expect(getActiveContainer(next).layers).toHaveLength(0);
    expect(next.composition.resources).toHaveLength(1);
  });

  it('reuses a resource across independent containers', () => {
    const initial = createState('STATIC');

    const first = insert(initial);

    const withPage = editorReducer(first, {
      type: 'add-container',
      containerId: id(81)
    });

    const next = insert(withPage, asset, id(92), id(93));

    expect(next.composition.resources).toHaveLength(1);

    expect(getSelectedElement(next)).toMatchObject({
      id: id(92),
      properties: { resourceId }
    });

    if (next.composition.mode !== 'STATIC') {
      throw new Error('Expected static composition');
    }

    expect(next.composition.pages[0].layers[0].element.id).toBe(elementId);

    expect(next.composition.pages[1].layers[0].element.id).toBe(id(92));
  });

  it('creates a separate reference when the checksum differs', () => {
    const state = insert(createState('STATIC'));

    const changedAsset: MediaAsset = {
      ...asset,
      file: {
        ...asset.file,
        checksum: 'cd'.repeat(32)
      }
    };

    const next = insert(state, changedAsset, id(92), id(93));

    expect(next.composition.resources).toHaveLength(2);
    expect(next.composition.resources[0]).toEqual(
      state.composition.resources[0]
    );

    expect(getSelectedElement(next)).toMatchObject({
      name: `${asset.name} 2`,
      properties: { resourceId: id(93) }
    });
  });

  const invalidAssets: [string, MediaAsset][] = [
    ['audio', audio],
    ['pending deletion', pendingAsset],
    ['deleted asset', deletedAsset],
    [
      'another project',
      {
        ...asset,
        scope: {
          type: 'PROJECT',
          projectId: id(60)
        }
      }
    ],
    [
      'another production',
      {
        ...asset,
        scope: {
          type: 'PRODUCTION',
          projectId,
          productionId: id(61)
        }
      }
    ]
  ];

  it.each(invalidAssets)(
    'rejects %s without modifying the document',
    (_label, mediaAsset) => {
      const state = createState('TEMPORAL');

      expect(insert(state, mediaAsset)).toBe(state);
    }
  );

  it('rejects videos in static compositions', () => {
    const state = createState('STATIC');

    expect(insert(state, createVideo(5000))).toBe(state);
  });

  it('rejects invalid identifiers and element collisions atomically', () => {
    const state = createState('STATIC');

    expect(insert(state, asset, 'invalid-id')).toBe(state);

    expect(insert(state, asset, elementId, 'invalid-id')).toBe(state);

    const inserted = insert(state);

    expect(insert(inserted, asset, elementId, id(93))).toBe(inserted);
  });

  it('preserves the media reference after saving the draft', () => {
    const state = insert(createState('TEMPORAL'), createVideo(3000));

    const saved = editorReducer(state, {
      type: 'confirm-save',
      expectedRevision: 1,
      submittedComposition: state.composition,
      draft: {
        productionId,
        composition: state.composition,
        revision: 2,
        createdAt: '2026-12-09T12:00:00.000Z',
        updatedAt: '2026-12-09T12:01:00.000Z'
      }
    });

    expect(saved.revision).toBe(2);
    expect(saved.savedComposition).toEqual(state.composition);
    expect(saved.selectedElementId).toBe(elementId);
    expect(hasUnsavedChanges(saved)).toBe(false);
  });
});
