import type {
  CompositionDocument,
  CompositionShapeElement,
  ProductionDraft,
  StaticCompositionDocument,
  TemporalCompositionDocument
} from '@kinetik/contracts';

import { convertSceneLayersToGlobalTracks } from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import {
  createEditorState,
  createEditorStateFromDraft,
  editorReducer,
  findGlobalVisualLayer,
  getActiveContainer,
  getActiveVisualLayers,
  getSelectedElement,
  normalizeDraftVisualTracks,
  hasUnsavedChanges,
  type EditorState
} from '@/features/productions/editor-state';

const productionId = '550e8400-e29b-41d4-a716-446655440001';

const anotherProductionId = '550e8400-e29b-41d4-a716-446655440002';

const firstContainerId = '550e8400-e29b-41d4-a716-446655440003';

const secondContainerId = '550e8400-e29b-41d4-a716-446655440004';

const firstElementId = '550e8400-e29b-41d4-a716-446655440005';

const secondElementId = '550e8400-e29b-41d4-a716-446655440006';

const firstElement: CompositionShapeElement = {
  id: firstElementId,
  name: 'Rectángulo 1',
  type: 'SHAPE',
  transform: {
    x: 100,
    y: 100,
    width: 300,
    height: 200,
    rotation: 0
  },
  opacity: 1,
  visible: true,
  properties: {
    shape: 'RECTANGLE',
    fillColor: '#336699',
    stroke: null,
    cornerRadius: 0
  }
};

const secondElement: CompositionShapeElement = {
  ...firstElement,
  id: secondElementId,
  name: 'Rectángulo 2'
};

function createStaticComposition(): StaticCompositionDocument {
  const composition = createInitialComposition(
    {
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    },
    () => firstContainerId
  );

  if (composition.mode !== 'STATIC') {
    throw new Error('Expected static composition');
  }

  return {
    ...composition,
    pages: [
      {
        id: firstContainerId,
        name: 'Página 1',
        layers: [
          {
            element: firstElement
          }
        ]
      },
      {
        id: secondContainerId,
        name: 'Página 2',
        layers: [
          {
            element: secondElement
          }
        ]
      }
    ]
  };
}

function createTemporalComposition(): TemporalCompositionDocument {
  const composition = createInitialComposition(
    {
      contentType: 'REEL',
      mode: 'TEMPORAL'
    },
    () => firstContainerId
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition');
  }

  return {
    ...composition,
    scenes: [
      {
        id: firstContainerId,
        name: 'Escena 1',
        durationMs: 5000,
        layers: [
          {
            element: firstElement,
            startMs: 0,
            durationMs: 5000
          }
        ]
      },
      {
        id: secondContainerId,
        name: 'Escena 2',
        durationMs: 5000,
        layers: [
          {
            element: secondElement,
            startMs: 0,
            durationMs: 5000
          }
        ]
      }
    ]
  };
}

function createDraft(
  composition: CompositionDocument,
  revision = 1
): ProductionDraft {
  return {
    productionId,
    composition,
    revision,
    createdAt: '2026-12-09T12:00:00.000Z',
    updatedAt: '2026-12-09T12:00:00.000Z'
  };
}

function changeBackground(
  state: EditorState,
  backgroundColor: string
): EditorState {
  return editorReducer(state, {
    type: 'replace-composition',
    composition: {
      ...state.composition,
      canvas: {
        ...state.composition.canvas,
        backgroundColor
      }
    }
  });
}

describe('Global visual layer selection', () => {
  const trackId = '550e8400-e29b-41d4-a716-446655440090';

  const globalElementId = '550e8400-e29b-41d4-a716-446655440091';

  function createGlobalComposition(
    startMs = 4000,
    durationMs = 3000
  ): TemporalCompositionDocument {
    const composition = createTemporalComposition();

    composition.tracks.push({
      id: trackId,
      name: 'Pista visual',
      enabled: true,
      type: 'OVERLAY',
      items: [
        {
          element: {
            ...structuredClone(firstElement),
            id: globalElementId,
            name: 'Forma global'
          },
          startMs,
          durationMs
        }
      ]
    });

    return composition;
  }

  it.each([true, false])(
    'reorders global visual layers with safe area enabled=%s',
    (enabled) => {
      const composition = createGlobalComposition(0, 5000);

      composition.safeArea.enabled = enabled;

      const targetTrackId = '550e8400-e29b-41d4-a716-446655440101';
      const targetElementId = '550e8400-e29b-41d4-a716-446655440102';

      composition.tracks.push({
        id: targetTrackId,
        name: 'Pista superior',
        type: 'OVERLAY',
        enabled: true,
        items: [
          {
            element: {
              ...structuredClone(secondElement),
              id: targetElementId
            },
            startMs: 0,
            durationMs: 5000
          }
        ]
      });

      const state = editorReducer(
        createEditorState(productionId, composition, 1),
        {
          type: 'select-element',
          elementId: globalElementId
        }
      );

      const moved = editorReducer(state, {
        type: 'move-layer',
        containerId: firstContainerId,
        elementId: globalElementId,
        targetElementId
      });

      expect(
        getActiveVisualLayers(moved).map((layer) => layer.element.id)
      ).toEqual([firstElementId, targetElementId, globalElementId]);

      expect(findGlobalVisualLayer(moved.composition, globalElementId)).toEqual(
        findGlobalVisualLayer(state.composition, globalElementId)
      );

      expect(moved.selectedElementId).toBe(globalElementId);

      expect(moved.composition.safeArea).toEqual(state.composition.safeArea);

      expect(hasUnsavedChanges(moved)).toBe(true);

      const restored = editorReducer(moved, {
        type: 'move-layer',
        containerId: firstContainerId,
        elementId: globalElementId,
        targetElementId
      });

      expect(restored.composition).toEqual(state.composition);
      expect(hasUnsavedChanges(restored)).toBe(false);
    }
  );

  it('reorders shared global tracks without modifying other elements', () => {
    const composition = createGlobalComposition(0, 1000);

    const sourceTrack = composition.tracks[0];

    if (sourceTrack.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    const remainingElementId = '550e8400-e29b-41d4-a716-446655440103';
    const targetTrackId = '550e8400-e29b-41d4-a716-446655440104';
    const targetElementId = '550e8400-e29b-41d4-a716-446655440105';
    const followingElementId = '550e8400-e29b-41d4-a716-446655440106';
    const newTrackId = '550e8400-e29b-41d4-a716-446655440107';
    const newSplitTrackId = '550e8400-e29b-41d4-a716-446655440108';

    sourceTrack.items.push({
      element: {
        ...structuredClone(firstElement),
        id: remainingElementId
      },
      startMs: 6000,
      durationMs: 1000
    });

    composition.tracks.push({
      id: targetTrackId,
      name: 'Pista compartida',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(secondElement),
            id: targetElementId
          },
          startMs: 0,
          durationMs: 2000
        },
        {
          element: {
            ...structuredClone(secondElement),
            id: followingElementId
          },
          startMs: 2000,
          durationMs: 3000
        }
      ]
    });

    const state = createEditorState(productionId, composition, 1);

    const moved = editorReducer(state, {
      type: 'move-layer',
      containerId: firstContainerId,
      elementId: globalElementId,
      targetElementId,
      newTrackId,
      newSplitTrackId
    });

    expect(
      getActiveVisualLayers(moved).map((layer) => layer.element.id)
    ).toEqual([
      firstElementId,
      targetElementId,
      globalElementId,
      followingElementId
    ]);

    for (const id of [
      globalElementId,
      remainingElementId,
      targetElementId,
      followingElementId
    ]) {
      expect(findGlobalVisualLayer(moved.composition, id)?.layer).toEqual(
        findGlobalVisualLayer(state.composition, id)?.layer
      );
    }

    expect(
      findGlobalVisualLayer(moved.composition, remainingElementId)?.trackId
    ).toBe(trackId);

    expect(
      findGlobalVisualLayer(moved.composition, globalElementId)?.trackId
    ).toBe(newTrackId);

    expect(
      findGlobalVisualLayer(moved.composition, targetElementId)?.trackId
    ).toBe(targetTrackId);

    expect(
      findGlobalVisualLayer(moved.composition, followingElementId)?.trackId
    ).toBe(newSplitTrackId);

    expect(hasUnsavedChanges(moved)).toBe(true);
  });

  it('reorders global elements within the same visual track', () => {
    const composition = createGlobalComposition(0, 1000);

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    const targetElementId = '550e8400-e29b-41d4-a716-446655440109';

    track.items.push({
      element: {
        ...structuredClone(secondElement),
        id: targetElementId
      },
      startMs: 2000,
      durationMs: 1000
    });

    const state = createEditorState(productionId, composition, 1);

    const moved = editorReducer(state, {
      type: 'move-layer',
      containerId: firstContainerId,
      elementId: globalElementId,
      targetElementId
    });

    expect(
      getActiveVisualLayers(moved).map((layer) => layer.element.id)
    ).toEqual([firstElementId, targetElementId, globalElementId]);

    if (moved.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(moved.composition.tracks).toHaveLength(1);

    expect(findGlobalVisualLayer(moved.composition, globalElementId)).toEqual(
      findGlobalVisualLayer(state.composition, globalElementId)
    );
  });

  it('prevents reordering locked global layers', () => {
    const composition = createGlobalComposition(0, 5000);

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    track.items[0].element.locked = true;

    const targetElementId = '550e8400-e29b-41d4-a716-446655440110';

    composition.tracks.push({
      id: '550e8400-e29b-41d4-a716-446655440111',
      name: 'Otra pista',
      type: 'OVERLAY',
      enabled: true,
      items: [
        {
          element: {
            ...structuredClone(secondElement),
            id: targetElementId
          },
          startMs: 0,
          durationMs: 5000
        }
      ]
    });

    const state = createEditorState(productionId, composition, 1);

    const moved = editorReducer(state, {
      type: 'move-layer',
      containerId: firstContainerId,
      elementId: globalElementId,
      targetElementId
    });

    expect(moved).toBe(state);
    expect(hasUnsavedChanges(moved)).toBe(false);
  });

  it('projects global visual layers across intersecting scenes', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    expect(
      getActiveVisualLayers(state).map((layer) => layer.element.id)
    ).toEqual([firstElementId, globalElementId]);

    const next = editorReducer(state, {
      type: 'select-container',
      containerId: secondContainerId
    });

    expect(
      getActiveVisualLayers(next).map((layer) => layer.element.id)
    ).toEqual([secondElementId, globalElementId]);

    expect(next.composition).toBe(state.composition);
    expect(hasUnsavedChanges(next)).toBe(false);
  });

  it('excludes global layers ending at the next scene boundary', () => {
    const state = createEditorState(
      productionId,
      createGlobalComposition(3000, 2000),
      1
    );

    const next = editorReducer(state, {
      type: 'select-container',
      containerId: secondContainerId
    });

    expect(
      getActiveVisualLayers(next).map((layer) => layer.element.id)
    ).toEqual([secondElementId]);
  });

  it('excludes disabled global tracks from the visual projection', () => {
    const composition = createGlobalComposition();

    composition.tracks[0].enabled = false;

    const state = createEditorState(productionId, composition, 1);

    expect(
      getActiveVisualLayers(state).map((layer) => layer.element.id)
    ).toEqual([firstElementId]);
  });

  it('updates global properties without changing temporal intervals', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const updated = editorReducer(state, {
      type: 'update-element',
      containerId: firstContainerId,
      elementId: globalElementId,
      changes: {
        type: 'SHAPE',
        name: 'Forma modificada',
        opacity: 0.4
      }
    });

    expect(
      findGlobalVisualLayer(updated.composition, globalElementId)
    ).toMatchObject({
      trackId,
      layer: {
        startMs: 4000,
        durationMs: 3000,
        element: {
          name: 'Forma modificada',
          opacity: 0.4
        }
      }
    });

    expect(
      findGlobalVisualLayer(state.composition, globalElementId)?.layer.element
        .name
    ).toBe('Forma global');

    expect(hasUnsavedChanges(updated)).toBe(true);
  });

  it('deletes a global element without deleting its scenes', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    const updated = editorReducer(selected, {
      type: 'delete-layer',
      containerId: firstContainerId,
      elementId: globalElementId
    });

    expect(
      findGlobalVisualLayer(updated.composition, globalElementId)
    ).toBeNull();

    expect(updated.selectedElementId).toBeNull();

    if (
      updated.composition.mode !== 'TEMPORAL' ||
      state.composition.mode !== 'TEMPORAL'
    ) {
      throw new Error('Expected temporal compositions.');
    }

    expect(updated.composition.scenes).toEqual(state.composition.scenes);
  });

  it('duplicates a global layer into an independent overlay track', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const newElementId = '550e8400-e29b-41d4-a716-446655440092';

    const newTrackId = '550e8400-e29b-41d4-a716-446655440093';

    const duplicated = editorReducer(state, {
      type: 'duplicate-layer',
      containerId: firstContainerId,
      elementId: globalElementId,
      newElementId,
      newTrackId
    });

    expect(
      findGlobalVisualLayer(duplicated.composition, newElementId)
    ).toMatchObject({
      trackId: newTrackId,
      layer: {
        startMs: 4000,
        durationMs: 3000,
        element: {
          id: newElementId,
          name: 'Forma global (copia)'
        }
      }
    });

    expect(
      findGlobalVisualLayer(duplicated.composition, globalElementId)?.trackId
    ).toBe(trackId);

    expect(duplicated.selectedElementId).toBe(newElementId);

    expect(hasUnsavedChanges(duplicated)).toBe(true);
  });

  it('protects locked global layers from modification and deletion', () => {
    const composition = createGlobalComposition();

    const location = findGlobalVisualLayer(composition, globalElementId);

    if (!location) {
      throw new Error('Expected global layer.');
    }

    location.layer.element.locked = true;

    const state = createEditorState(productionId, composition, 1);

    expect(
      editorReducer(state, {
        type: 'update-element',
        containerId: firstContainerId,
        elementId: globalElementId,
        changes: {
          type: 'SHAPE',
          opacity: 0.5
        }
      })
    ).toBe(state);

    expect(
      editorReducer(state, {
        type: 'delete-layer',
        containerId: firstContainerId,
        elementId: globalElementId
      })
    ).toBe(state);
  });

  it('rejects scene deletion when global elements would exceed the remaining duration', () => {
    const state = createEditorState(
      productionId,
      createGlobalComposition(4000, 3000),
      1
    );

    for (const containerId of [firstContainerId, secondContainerId]) {
      expect(
        editorReducer(state, {
          type: 'delete-container',
          containerId
        })
      ).toBe(state);
    }

    expect(hasUnsavedChanges(state)).toBe(false);
  });

  it('protects disabled global tracks when reducing the composition duration', () => {
    const composition = createGlobalComposition(4000, 3000);

    composition.tracks[0].enabled = false;

    const state = createEditorState(productionId, composition, 1);

    expect(
      editorReducer(state, {
        type: 'delete-container',
        containerId: secondContainerId
      })
    ).toBe(state);
  });

  function createConvertedDraftState() {
    const original = createTemporalComposition();

    const initial = createEditorStateFromDraft(createDraft(original, 3));

    if (initial.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const result = convertSceneLayersToGlobalTracks(
      initial.composition,
      () => trackId
    );

    if (!result.ok) {
      throw new Error(result.message);
    }

    const converted = editorReducer(initial, {
      type: 'replace-composition',
      composition: result.composition
    });

    return { original, initial, converted };
  }

  it('preserves a legacy draft until its conversion is saved', () => {
    const { original, initial, converted } = createConvertedDraftState();

    expect(initial.composition).toEqual(original);
    expect(hasUnsavedChanges(initial)).toBe(false);

    expect(converted.savedComposition).toEqual(original);
    expect(converted.revision).toBe(3);
    expect(hasUnsavedChanges(converted)).toBe(true);

    if (converted.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(
      converted.composition.scenes.every((scene) => scene.layers.length === 0)
    ).toBe(true);

    expect(
      findGlobalVisualLayer(converted.composition, firstElementId)?.trackId
    ).toBe(trackId);
  });

  it('restores the legacy representation when discarding a conversion', () => {
    const { original, converted } = createConvertedDraftState();

    const restored = editorReducer(converted, {
      type: 'discard-changes'
    });

    expect(restored.composition).toEqual(original);
    expect(restored.revision).toBe(3);
    expect(hasUnsavedChanges(restored)).toBe(false);

    expect(
      findGlobalVisualLayer(restored.composition, firstElementId)
    ).toBeNull();
  });

  it('reopens a saved converted draft without losing its global tracks', () => {
    const { converted } = createConvertedDraftState();

    const draft = createDraft(converted.composition, 4);

    const saved = editorReducer(converted, {
      type: 'confirm-save',
      draft,
      expectedRevision: 3,
      submittedComposition: converted.composition
    });

    expect(saved.revision).toBe(4);
    expect(hasUnsavedChanges(saved)).toBe(false);

    const reopened = createEditorStateFromDraft(draft);

    expect(reopened.composition).toEqual(converted.composition);

    expect(reopened.revision).toBe(4);
    expect(hasUnsavedChanges(reopened)).toBe(false);

    expect(
      findGlobalVisualLayer(reopened.composition, secondElementId)
    ).toMatchObject({
      trackId,
      layer: {
        startMs: 5000,
        durationMs: 5000
      }
    });
  });

  it('normalizes a legacy draft before initializing its editing session', () => {
    const original = createDraft(createTemporalComposition(), 3);

    const snapshot = structuredClone(original);

    const normalized = normalizeDraftVisualTracks(original, () => trackId);

    const state = createEditorStateFromDraft(normalized);

    expect(original).toEqual(snapshot);

    expect(state.revision).toBe(3);

    expect(normalized.productionId).toBe(original.productionId);

    expect(normalized.createdAt).toBe(original.createdAt);
    expect(normalized.updatedAt).toBe(original.updatedAt);

    expect(hasUnsavedChanges(state)).toBe(false);

    if (state.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(
      state.composition.scenes.every((scene) => scene.layers.length === 0)
    ).toBe(true);

    expect(
      findGlobalVisualLayer(state.composition, firstElementId)
    ).toMatchObject({
      trackId,
      layer: {
        startMs: 0,
        durationMs: 5000
      }
    });

    expect(
      findGlobalVisualLayer(state.composition, secondElementId)
    ).toMatchObject({
      trackId,
      layer: {
        startMs: 5000,
        durationMs: 5000
      }
    });
  });

  it('does not normalize already global or static drafts again', () => {
    const globalDraft = normalizeDraftVisualTracks(
      createDraft(createTemporalComposition(), 3),
      () => trackId
    );

    const staticDraft = createDraft(createStaticComposition(), 3);

    function unexpectedTrackId(): string {
      throw new Error('Track creation was not expected.');
    }

    expect(normalizeDraftVisualTracks(globalDraft, unexpectedTrackId)).toBe(
      globalDraft
    );

    expect(normalizeDraftVisualTracks(staticDraft, unexpectedTrackId)).toBe(
      staticDraft
    );
  });

  it('preserves normalized tracks through saving and reopening', () => {
    const normalized = normalizeDraftVisualTracks(
      createDraft(createTemporalComposition(), 3),
      () => trackId
    );

    const initial = createEditorStateFromDraft(normalized);

    const changed = changeBackground(initial, '#123456');

    expect(hasUnsavedChanges(changed)).toBe(true);

    const savedDraft = createDraft(changed.composition, 4);

    const saved = editorReducer(changed, {
      type: 'confirm-save',
      draft: savedDraft,
      expectedRevision: 3,
      submittedComposition: changed.composition
    });

    const reopened = createEditorStateFromDraft(
      normalizeDraftVisualTracks(savedDraft, () => {
        throw new Error('Unexpected repeated conversion.');
      })
    );

    expect(saved.revision).toBe(4);
    expect(hasUnsavedChanges(saved)).toBe(false);

    expect(reopened.composition).toEqual(saved.composition);

    expect(hasUnsavedChanges(reopened)).toBe(false);
  });

  it('removes a visual track when its last element is deleted', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const snapshot = structuredClone(state.composition);

    const next = editorReducer(state, {
      type: 'delete-layer',
      containerId: firstContainerId,
      elementId: globalElementId
    });

    if (next.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(next.composition.tracks).toHaveLength(0);

    expect(next.composition.resources).toEqual(state.composition.resources);

    expect(next.composition.scenes).toEqual(createGlobalComposition().scenes);

    expect(state.composition).toEqual(snapshot);
    expect(hasUnsavedChanges(next)).toBe(true);

    const restored = editorReducer(next, {
      type: 'discard-changes'
    });

    expect(restored.composition).toEqual(snapshot);
    expect(hasUnsavedChanges(restored)).toBe(false);
  });

  it('retains visual tracks that still contain elements after deletion', () => {
    const composition = createGlobalComposition();

    const track = composition.tracks[0];

    if (track.type !== 'OVERLAY') {
      throw new Error('Expected overlay track.');
    }

    const remainingElementId = '550e8400-e29b-41d4-a716-446655440094';

    track.items.push({
      element: {
        ...structuredClone(firstElement),
        id: remainingElementId
      },
      startMs: 0,
      durationMs: 1000
    });

    const state = createEditorState(productionId, composition, 1);

    const next = editorReducer(state, {
      type: 'delete-layer',
      containerId: firstContainerId,
      elementId: globalElementId
    });

    if (next.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(next.composition.tracks).toHaveLength(1);

    expect(next.composition.tracks[0]).toMatchObject({
      id: trackId,
      items: [
        {
          element: { id: remainingElementId },
          startMs: 0,
          durationMs: 1000
        }
      ]
    });
  });

  it('removes empty visual tracks when normalizing existing drafts', () => {
    const composition = createGlobalComposition();

    composition.scenes = composition.scenes.map((scene) => ({
      ...scene,
      layers: []
    }));

    const emptyTrackId = '550e8400-e29b-41d4-a716-446655440095';

    const audioTrackId = '550e8400-e29b-41d4-a716-446655440096';

    composition.tracks.unshift({
      id: emptyTrackId,
      name: 'Pista visual vacía',
      enabled: true,
      type: 'OVERLAY',
      items: []
    });

    composition.tracks.push({
      id: audioTrackId,
      name: 'Música',
      enabled: true,
      type: 'AUDIO',
      purpose: 'MUSIC',
      items: []
    });

    const draft = createDraft(composition, 3);

    const snapshot = structuredClone(draft);

    const normalized = normalizeDraftVisualTracks(draft, () => {
      throw new Error('Unexpected track creation.');
    });

    if (normalized.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    expect(normalized.composition.tracks.map((track) => track.id)).toEqual([
      trackId,
      audioTrackId
    ]);

    expect(normalized.composition.tracks).toEqual(composition.tracks.slice(1));

    expect(draft).toEqual(snapshot);
    expect(normalized.revision).toBe(3);

    expect(hasUnsavedChanges(createEditorStateFromDraft(normalized))).toBe(
      false
    );
  });

  it('locates a visual element in a global track', () => {
    const composition = createGlobalComposition();

    expect(findGlobalVisualLayer(composition, globalElementId)).toMatchObject({
      trackId,
      layer: {
        element: {
          id: globalElementId
        },
        startMs: 4000,
        durationMs: 3000
      }
    });
  });

  it('selects a global element without modifying the draft', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    expect(selected.selectedElementId).toBe(globalElementId);

    expect(selected.activeContainerId).toBe(firstContainerId);

    expect(getSelectedElement(selected)?.id).toBe(globalElementId);

    expect(selected.composition).toBe(state.composition);

    expect(hasUnsavedChanges(selected)).toBe(false);
  });

  it('selects the first intersecting scene when necessary', () => {
    const state = createEditorState(
      productionId,
      createGlobalComposition(6000, 2000),
      1
    );

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    expect(selected.activeContainerId).toBe(secondContainerId);

    expect(selected.selectedElementId).toBe(globalElementId);

    expect(hasUnsavedChanges(selected)).toBe(false);
  });

  it('preserves an active scene intersecting the global element', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const secondScene = editorReducer(state, {
      type: 'select-container',
      containerId: secondContainerId
    });

    const selected = editorReducer(secondScene, {
      type: 'select-element',
      elementId: globalElementId
    });

    expect(selected.activeContainerId).toBe(secondContainerId);

    expect(getSelectedElement(selected)?.id).toBe(globalElementId);
  });

  it('preserves selection after converting local layers to global tracks', () => {
    const state = createEditorState(
      productionId,
      createTemporalComposition(),
      1
    );

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: firstElementId
    });

    if (selected.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const result = convertSceneLayersToGlobalTracks(
      selected.composition,
      () => trackId
    );

    if (!result.ok) {
      throw new Error(result.message);
    }

    const converted = editorReducer(selected, {
      type: 'replace-composition',
      composition: result.composition
    });

    expect(converted.selectedElementId).toBe(firstElementId);

    expect(getSelectedElement(converted)?.id).toBe(firstElementId);

    expect(
      findGlobalVisualLayer(converted.composition, firstElementId)?.trackId
    ).toBe(trackId);

    expect(hasUnsavedChanges(converted)).toBe(true);
  });

  it('clears the selection when a global element is removed', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    if (selected.composition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition.');
    }

    const updated = editorReducer(selected, {
      type: 'replace-composition',
      composition: {
        ...selected.composition,
        tracks: []
      }
    });

    expect(updated.selectedElementId).toBeNull();
    expect(getSelectedElement(updated)).toBeNull();
  });

  it('preserves global selection during unrelated changes', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    const changed = changeBackground(selected, '#123456');

    expect(changed.selectedElementId).toBe(globalElementId);

    expect(getSelectedElement(changed)?.id).toBe(globalElementId);
  });

  it('preserves identity when selecting the same global element again', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    expect(
      editorReducer(selected, {
        type: 'select-element',
        elementId: globalElementId
      })
    ).toBe(selected);
  });

  it('ignores nonexistent global elements', () => {
    const state = createEditorState(
      productionId,
      createTemporalComposition(),
      1
    );

    expect(
      editorReducer(state, {
        type: 'select-element',
        elementId: globalElementId
      })
    ).toBe(state);
  });

  it('does not introduce global layer selection into static compositions', () => {
    const state = createEditorState(productionId, createStaticComposition(), 1);

    expect(findGlobalVisualLayer(state.composition, firstElementId)).toBeNull();

    expect(
      editorReducer(state, {
        type: 'select-element',
        elementId: globalElementId
      })
    ).toBe(state);
  });

  it('clears a global selection explicitly without modifying the draft', () => {
    const state = createEditorState(productionId, createGlobalComposition(), 1);

    const selected = editorReducer(state, {
      type: 'select-element',
      elementId: globalElementId
    });

    const cleared = editorReducer(selected, {
      type: 'select-element',
      elementId: null
    });

    expect(cleared.selectedElementId).toBeNull();
    expect(getSelectedElement(cleared)).toBeNull();

    expect(cleared.composition).toBe(state.composition);
    expect(hasUnsavedChanges(cleared)).toBe(false);
  });
});

describe('Production editor state', () => {
  describe('initialization', () => {
    it.each([createStaticComposition, createTemporalComposition])(
      'initializes an independent unsaved document %#',
      (createComposition) => {
        const composition = createComposition();

        const state = createEditorState(productionId, composition);

        expect(state.productionId).toBe(productionId);
        expect(state.composition).toEqual(composition);
        expect(state.composition).not.toBe(composition);
        expect(state.savedComposition).toBeNull();
        expect(state.revision).toBeNull();

        expect(state.activeContainerId).toBe(firstContainerId);

        expect(state.selectedElementId).toBeNull();
        expect(hasUnsavedChanges(state)).toBe(true);
      }
    );

    it.each([createStaticComposition, createTemporalComposition])(
      'initializes a persisted draft without pending changes %#',
      (createComposition) => {
        const draft = createDraft(createComposition(), 3);

        const state = createEditorStateFromDraft(draft);

        expect(state.revision).toBe(3);

        expect(state.composition).toEqual(draft.composition);

        expect(state.savedComposition).toEqual(draft.composition);

        expect(state.composition).not.toBe(state.savedComposition);

        expect(state.composition.canvas).not.toBe(
          state.savedComposition?.canvas
        );

        expect(hasUnsavedChanges(state)).toBe(false);
      }
    );

    it('rejects an invalid production identifier', () => {
      expect(() =>
        createEditorState('invalid-id', createStaticComposition())
      ).toThrow();
    });

    it('rejects an invalid persisted revision', () => {
      expect(() =>
        createEditorState(productionId, createStaticComposition(), 0)
      ).toThrow();
    });
  });

  describe('selection', () => {
    it.each([createStaticComposition, createTemporalComposition])(
      'selects elements in the active container %#',
      (createComposition) => {
        const state = createEditorState(productionId, createComposition(), 1);

        const selected = editorReducer(state, {
          type: 'select-element',
          elementId: firstElementId
        });

        expect(getSelectedElement(selected)).toEqual(firstElement);

        expect(hasUnsavedChanges(selected)).toBe(false);

        const nextContainer = editorReducer(selected, {
          type: 'select-container',
          containerId: secondContainerId
        });

        expect(getActiveContainer(nextContainer).id).toBe(secondContainerId);

        expect(nextContainer.selectedElementId).toBeNull();

        const nextElement = editorReducer(nextContainer, {
          type: 'select-element',
          elementId: secondElementId
        });

        expect(getSelectedElement(nextElement)).toEqual(secondElement);
      }
    );

    it('ignores elements outside the active container', () => {
      const state = createEditorState(productionId, createStaticComposition());

      expect(
        editorReducer(state, {
          type: 'select-element',
          elementId: secondElementId
        })
      ).toBe(state);
    });

    it('ignores unknown containers', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition()
      );

      expect(
        editorReducer(state, {
          type: 'select-container',
          containerId: 'unknown'
        })
      ).toBe(state);
    });

    it('accepts equivalent identifiers with different casing', () => {
      const state = createEditorState(productionId, createStaticComposition());

      const next = editorReducer(state, {
        type: 'select-element',
        elementId: firstElementId.toUpperCase()
      });

      expect(next.selectedElementId).toBe(firstElementId);
    });

    it('clears the selected element explicitly', () => {
      const state = createEditorState(productionId, createStaticComposition());

      const selected = editorReducer(state, {
        type: 'select-element',
        elementId: firstElementId
      });

      const cleared = editorReducer(selected, {
        type: 'select-element',
        elementId: null
      });

      expect(getSelectedElement(cleared)).toBeNull();
    });
  });

  describe('adding elements', () => {
    const newElementId = '550e8400-e29b-41d4-a716-446655440097';

    it.each([createStaticComposition, createTemporalComposition])(
      'adds supported elements to the active container and selects them %#',
      (createComposition) => {
        const composition = createComposition();

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-container',
            containerId: secondContainerId
          }
        );

        for (const kind of ['TEXT', 'RECTANGLE', 'ELLIPSE'] as const) {
          const next = editorReducer(state, {
            type: 'add-element',
            elementId: newElementId,
            newTrackId: '550e8400-e29b-41d4-a716-446655440080',
            kind
          });

          const active = getActiveContainer(next);

          const layer =
            next.composition.mode === 'TEMPORAL'
              ? findGlobalVisualLayer(next.composition, newElementId)?.layer
              : active.layers[active.layers.length - 1];

          if (!layer) {
            throw new Error('Expected an inserted layer.');
          }

          const element = layer.element;

          expect(active.id).toBe(secondContainerId);

          expect(active.layers).toHaveLength(
            next.composition.mode === 'STATIC' ? 2 : 1
          );

          expect(active.layers[0].element).toEqual(secondElement);

          expect(getActiveVisualLayers(next)).toHaveLength(2);

          expect(element.id).toBe(newElementId);
          expect(element.type).toBe(kind === 'TEXT' ? 'TEXT' : 'SHAPE');

          if (element.type === 'SHAPE') {
            expect(element.properties.shape).toBe(kind);
          }

          if (element.type === 'TEXT') {
            expect(element.properties.text).toBe('Escribí tu texto');
          }

          expect(element.visible).toBe(true);
          expect(element.opacity).toBe(1);
          expect(element.transform.rotation).toBe(0);

          expect(element.transform.x + element.transform.width / 2).toBeCloseTo(
            composition.canvas.width / 2
          );

          expect(
            element.transform.y + element.transform.height / 2
          ).toBeCloseTo(composition.canvas.height / 2);

          if ('startMs' in layer && 'durationMs' in active) {
            expect(layer.startMs).toBe(5000);
            expect(layer.durationMs).toBe(active.durationMs);
          } else {
            expect(layer).not.toHaveProperty('startMs');
            expect(layer).not.toHaveProperty('durationMs');
          }

          const nextContainers =
            next.composition.mode === 'STATIC'
              ? next.composition.pages
              : next.composition.scenes;

          const originalContainers =
            composition.mode === 'STATIC'
              ? composition.pages
              : composition.scenes;

          expect(nextContainers[0]).toEqual(originalContainers[0]);
          expect(getSelectedElement(next)).toEqual(element);
          expect(next.savedComposition).toEqual(composition);
          expect(next.revision).toBe(1);
          expect(hasUnsavedChanges(next)).toBe(true);
          expect(state.composition).toEqual(composition);
        }
      }
    );

    it.each([createStaticComposition, createTemporalComposition])(
      'rejects invalid or duplicated composition identifiers %#',
      (createComposition) => {
        const state = createEditorState(productionId, createComposition(), 1);

        for (const elementId of [
          'invalid-id',
          firstContainerId,
          secondContainerId,
          firstElementId,
          secondElementId.toUpperCase()
        ]) {
          expect(
            editorReducer(state, {
              type: 'add-element',
              elementId,
              newTrackId: '550e8400-e29b-41d4-a716-446655440080',
              kind: 'TEXT'
            })
          ).toBe(state);
        }
      }
    );

    it('generates independent elements and sequential names', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const first = editorReducer(state, {
        type: 'add-element',
        elementId: newElementId,
        kind: 'TEXT'
      });

      const second = editorReducer(first, {
        type: 'add-element',
        elementId: '550e8400-e29b-41d4-a716-446655440098',
        kind: 'TEXT'
      });

      expect(getSelectedElement(first)?.name).toBe('Texto 1');
      expect(getSelectedElement(second)?.name).toBe('Texto 2');
      expect(getActiveContainer(first).layers).toHaveLength(2);
      expect(getActiveContainer(second).layers).toHaveLength(3);
    });

    it.each(['TEXT', 'RECTANGLE', 'ELLIPSE'] as const)(
      'uses a contrasting initial color on a dark canvas for %s',
      (kind) => {
        const composition = createStaticComposition();

        const state = createEditorState(productionId, {
          ...composition,
          canvas: {
            ...composition.canvas,
            backgroundColor: '#000000'
          }
        });

        const next = editorReducer(state, {
          type: 'add-element',
          elementId: newElementId,
          kind
        });

        const element = getSelectedElement(next);

        expect(element).not.toBeNull();

        if (kind === 'TEXT') {
          expect(element?.properties).toMatchObject({
            color: '#FFFFFF'
          });
        } else {
          expect(element?.properties).toMatchObject({
            fillColor: '#FFFFFF'
          });
        }
      }
    );

    it('preserves added elements when confirming a draft save', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const changed = editorReducer(state, {
        type: 'add-element',
        elementId: newElementId,
        kind: 'TEXT'
      });

      const saved = editorReducer(changed, {
        type: 'confirm-save',
        draft: createDraft(changed.composition, 2),
        expectedRevision: 1,
        submittedComposition: changed.composition
      });

      expect(saved.revision).toBe(2);
      expect(saved.savedComposition).toEqual(changed.composition);
      expect(saved.selectedElementId).toBe(newElementId);
      expect(hasUnsavedChanges(saved)).toBe(false);
    });
  });

  describe('global visual insertion', () => {
    const firstTrackId = '550e8400-e29b-41d4-a716-446655440080';

    const secondTrackId = '550e8400-e29b-41d4-a716-446655440081';

    const insertedElementId = '550e8400-e29b-41d4-a716-446655440082';

    const nextElementId = '550e8400-e29b-41d4-a716-446655440083';

    function createFirstInsertion() {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      return editorReducer(state, {
        type: 'add-element',
        elementId: insertedElementId,
        newTrackId: firstTrackId,
        kind: 'TEXT'
      });
    }

    it('creates a global track without modifying the existing scenes', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      const next = editorReducer(state, {
        type: 'add-element',
        elementId: insertedElementId,
        newTrackId: firstTrackId,
        kind: 'TEXT'
      });

      expect(
        findGlobalVisualLayer(next.composition, insertedElementId)
      ).toMatchObject({
        trackId: firstTrackId,
        layer: {
          startMs: 0,
          durationMs: 5000,
          element: { type: 'TEXT' }
        }
      });

      if (
        next.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal compositions.');
      }

      expect(next.composition.scenes).toEqual(state.composition.scenes);

      expect(next.selectedElementId).toBe(insertedElementId);

      expect(hasUnsavedChanges(next)).toBe(true);
    });

    it('reuses the top visual track for a non-overlapping element of another type', () => {
      const first = createFirstInsertion();

      const secondScene = editorReducer(first, {
        type: 'select-container',
        containerId: secondContainerId
      });

      const next = editorReducer(secondScene, {
        type: 'add-element',
        elementId: nextElementId,
        newTrackId: secondTrackId,
        kind: 'ELLIPSE'
      });

      if (next.composition.mode !== 'TEMPORAL') {
        throw new Error('Expected temporal composition.');
      }

      expect(next.composition.tracks).toHaveLength(1);

      expect(next.composition.tracks[0]).toMatchObject({
        id: firstTrackId,
        type: 'OVERLAY',
        items: [
          {
            startMs: 0,
            durationMs: 5000,
            element: {
              id: insertedElementId,
              type: 'TEXT'
            }
          },
          {
            startMs: 5000,
            durationMs: 5000,
            element: {
              id: nextElementId,
              type: 'SHAPE'
            }
          }
        ]
      });
    });

    it('creates a higher visual track when the existing interval is occupied', () => {
      const first = createFirstInsertion();

      const next = editorReducer(first, {
        type: 'add-element',
        elementId: nextElementId,
        newTrackId: secondTrackId,
        kind: 'RECTANGLE'
      });

      if (next.composition.mode !== 'TEMPORAL') {
        throw new Error('Expected temporal composition.');
      }

      expect(next.composition.tracks.map((track) => track.id)).toEqual([
        firstTrackId,
        secondTrackId
      ]);

      expect(
        findGlobalVisualLayer(next.composition, nextElementId)
      ).toMatchObject({
        trackId: secondTrackId,
        layer: {
          startMs: 0,
          durationMs: 5000
        }
      });

      expect(next.selectedElementId).toBe(nextElementId);
    });

    it('does not insert into a disabled visual track', () => {
      const first = createFirstInsertion();

      if (first.composition.mode !== 'TEMPORAL') {
        throw new Error('Expected temporal composition.');
      }

      const disabled = editorReducer(first, {
        type: 'replace-composition',
        composition: {
          ...first.composition,
          tracks: first.composition.tracks.map((track) => ({
            ...track,
            enabled: false
          }))
        }
      });

      const secondScene = editorReducer(disabled, {
        type: 'select-container',
        containerId: secondContainerId
      });

      const next = editorReducer(secondScene, {
        type: 'add-element',
        elementId: nextElementId,
        newTrackId: secondTrackId,
        kind: 'RECTANGLE'
      });

      expect(
        findGlobalVisualLayer(next.composition, nextElementId)?.trackId
      ).toBe(secondTrackId);
    });

    it('rejects conflicting track identifiers atomically', () => {
      const first = createFirstInsertion();

      const next = editorReducer(first, {
        type: 'add-element',
        elementId: nextElementId,
        newTrackId: firstTrackId,
        kind: 'RECTANGLE'
      });

      expect(next).toBe(first);
    });

    it('requires a track identifier for temporal insertions', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'add-element',
          elementId: insertedElementId,
          kind: 'TEXT'
        })
      ).toBe(state);
    });
  });

  describe('adding containers', () => {
    const newContainerId = '550e8400-e29b-41d4-a716-446655440099';

    it.each([createStaticComposition, createTemporalComposition])(
      'adds an empty container and selects it without modifying the saved document %#',
      (createComposition) => {
        const composition = createComposition();

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const changed = editorReducer(state, {
          type: 'add-container',
          containerId: newContainerId
        });

        const active = getActiveContainer(changed);

        expect(active.id).toBe(newContainerId);
        expect(active.layers).toEqual([]);
        expect(changed.selectedElementId).toBeNull();
        expect(changed.revision).toBe(1);
        expect(changed.savedComposition).toEqual(composition);
        expect(state.composition).toEqual(composition);
        expect(hasUnsavedChanges(changed)).toBe(true);

        if (changed.composition.mode === 'STATIC') {
          expect(changed.composition.pages).toHaveLength(3);
          expect(active).toEqual({
            id: newContainerId,
            name: 'Página 3',
            layers: []
          });
        } else {
          expect(changed.composition.scenes).toHaveLength(3);
          expect(active).toEqual({
            id: newContainerId,
            name: 'Escena 3',
            durationMs: 5000,
            layers: []
          });
        }
      }
    );

    it.each([firstContainerId, firstElementId, 'invalid-id'])(
      'rejects invalid or conflicting identifiers: %s',
      (id) => {
        const state = createEditorState(
          productionId,
          createStaticComposition(),
          1
        );

        expect(
          editorReducer(state, {
            type: 'add-container',
            containerId: id
          })
        ).toBe(state);
      }
    );

    it('prevents exceeding the safe total temporal duration', () => {
      const composition = createTemporalComposition();

      const state = createEditorState(
        productionId,
        {
          ...composition,
          scenes: [
            {
              id: firstContainerId,
              name: 'Escena 1',
              durationMs: Number.MAX_SAFE_INTEGER,
              layers: []
            }
          ]
        },
        1
      );

      expect(
        editorReducer(state, {
          type: 'add-container',
          containerId: newContainerId
        })
      ).toBe(state);
    });
  });

  describe('duplicating containers', () => {
    const copyId = '550e8400-e29b-41d4-a716-446655440091';
    const copyElementId = '550e8400-e29b-41d4-a716-446655440092';

    it.each([createStaticComposition, createTemporalComposition])(
      'duplicates a container independently and preserves the saved document %#',
      (createComposition) => {
        const composition = createComposition();

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const changed = editorReducer(state, {
          type: 'duplicate-container',
          containerId: firstContainerId,
          newContainerId: copyId,
          newElementIds: [copyElementId]
        });

        const source = getActiveContainer(state);
        const copy = getActiveContainer(changed);

        expect(copy.id).toBe(copyId);
        expect(copy.name).toBe(
          composition.mode === 'STATIC' ? 'Página 3' : 'Escena 3'
        );

        expect(copy.layers).toEqual(
          source.layers.map((layer) => ({
            ...layer,
            element: {
              ...layer.element,
              id: copyElementId
            }
          }))
        );

        expect(copy.layers[0].element).not.toBe(source.layers[0].element);

        expect(copy.layers[0].element.transform).not.toBe(
          source.layers[0].element.transform
        );

        expect(changed.selectedElementId).toBeNull();
        expect(changed.revision).toBe(1);
        expect(changed.savedComposition).toEqual(composition);
        expect(state.composition).toEqual(composition);
        expect(changed.composition.resources).toEqual(composition.resources);

        expect(hasUnsavedChanges(changed)).toBe(true);

        const containers =
          changed.composition.mode === 'STATIC'
            ? changed.composition.pages
            : changed.composition.scenes;

        expect(containers.map((container) => container.id)).toEqual([
          firstContainerId,
          copyId,
          secondContainerId
        ]);

        if ('durationMs' in source && 'durationMs' in copy) {
          expect(copy.durationMs).toBe(source.durationMs);
        }
      }
    );

    it('assigns a different name to repeated copies', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const first = editorReducer(state, {
        type: 'duplicate-container',
        containerId: firstContainerId,
        newContainerId: copyId,
        newElementIds: [copyElementId]
      });

      const second = editorReducer(first, {
        type: 'duplicate-container',
        containerId: firstContainerId,
        newContainerId: '550e8400-e29b-41d4-a716-446655440093',
        newElementIds: ['550e8400-e29b-41d4-a716-446655440094']
      });

      expect(getActiveContainer(second).name).toBe('Página 4');
    });

    it.each([{ ids: [] }, { ids: [firstElementId] }, { ids: ['invalid-id'] }])(
      'rejects invalid or conflicting element identifiers %#',
      ({ ids }) => {
        const state = createEditorState(
          productionId,
          createStaticComposition(),
          1
        );

        expect(
          editorReducer(state, {
            type: 'duplicate-container',
            containerId: firstContainerId,
            newContainerId: copyId,
            newElementIds: ids
          })
        ).toBe(state);
      }
    );

    it('rejects a conflicting container identifier', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'duplicate-container',
          containerId: firstContainerId,
          newContainerId: secondContainerId,
          newElementIds: [copyElementId]
        })
      ).toBe(state);
    });

    it('rejects an unknown source container', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'duplicate-container',
          containerId: copyId,
          newContainerId: copyId,
          newElementIds: [copyElementId]
        })
      ).toBe(state);
    });

    it('preserves global track timing when inserting a copy', () => {
      const composition = createTemporalComposition();

      const state = createEditorState(
        productionId,
        {
          ...composition,
          tracks: [
            {
              id: '550e8400-e29b-41d4-a716-446655440095',
              name: 'Superposición',
              type: 'OVERLAY',
              enabled: true,
              items: [
                {
                  element: {
                    ...firstElement,
                    id: '550e8400-e29b-41d4-a716-446655440096'
                  },
                  startMs: 5000,
                  durationMs: 5000
                }
              ]
            }
          ]
        },
        1
      );

      const earlyCopy = editorReducer(state, {
        type: 'duplicate-container',
        containerId: firstContainerId,
        newContainerId: copyId,
        newElementIds: [copyElementId]
      });

      if (
        earlyCopy.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal compositions.');
      }

      expect(earlyCopy.composition.scenes).toHaveLength(3);

      expect(earlyCopy.composition.scenes.map((scene) => scene.id)).toEqual([
        firstContainerId,
        copyId,
        secondContainerId
      ]);

      expect(earlyCopy.composition.tracks).toEqual(state.composition.tracks);

      const changed = editorReducer(state, {
        type: 'duplicate-container',
        containerId: secondContainerId,
        newContainerId: copyId,
        newElementIds: [copyElementId]
      });

      expect(getActiveContainer(changed).id).toBe(copyId);

      if (
        changed.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal composition');
      }

      expect(changed.composition.tracks).toEqual(state.composition.tracks);
    });

    it('rejects a copy that exceeds the safe temporal duration', () => {
      const composition = createTemporalComposition();

      const state = createEditorState(
        productionId,
        {
          ...composition,
          scenes: [
            {
              id: firstContainerId,
              name: 'Escena 1',
              durationMs: Number.MAX_SAFE_INTEGER,
              layers: []
            }
          ]
        },
        1
      );

      expect(
        editorReducer(state, {
          type: 'duplicate-container',
          containerId: firstContainerId,
          newContainerId: copyId,
          newElementIds: []
        })
      ).toBe(state);
    });
  });

  describe('deleting containers', () => {
    it.each([createStaticComposition, createTemporalComposition])(
      'deletes the active container and selects the next one %#',
      (createComposition) => {
        const composition = createComposition();

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const changed = editorReducer(state, {
          type: 'delete-container',
          containerId: firstContainerId
        });

        expect(getActiveContainer(changed).id).toBe(secondContainerId);

        expect(changed.selectedElementId).toBeNull();

        const containers =
          changed.composition.mode === 'STATIC'
            ? changed.composition.pages
            : changed.composition.scenes;

        expect(containers).toHaveLength(1);
        expect(changed.revision).toBe(1);
        expect(changed.savedComposition).toEqual(composition);
        expect(state.composition).toEqual(composition);
        expect(hasUnsavedChanges(changed)).toBe(true);
      }
    );

    it.each([createStaticComposition, createTemporalComposition])(
      'preserves selection when deleting an inactive container %#',
      (createComposition) => {
        const state = editorReducer(
          createEditorState(productionId, createComposition(), 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const changed = editorReducer(state, {
          type: 'delete-container',
          containerId: secondContainerId
        });

        expect(changed.activeContainerId).toBe(firstContainerId);
        expect(changed.selectedElementId).toBe(firstElementId);
        expect(getSelectedElement(changed)).toEqual(firstElement);
        expect(hasUnsavedChanges(changed)).toBe(true);
      }
    );

    it.each([createStaticComposition, createTemporalComposition])(
      'does not allow deleting the last remaining container %#',
      (createComposition) => {
        const state = createEditorState(productionId, createComposition(), 1);

        const changed = editorReducer(state, {
          type: 'delete-container',
          containerId: secondContainerId
        });

        expect(
          editorReducer(changed, {
            type: 'delete-container',
            containerId: firstContainerId
          })
        ).toBe(changed);
      }
    );

    it('selects the previous container when deleting the last active container', () => {
      const state = editorReducer(
        createEditorState(productionId, createStaticComposition(), 1),
        {
          type: 'select-container',
          containerId: secondContainerId
        }
      );

      const changed = editorReducer(state, {
        type: 'delete-container',
        containerId: secondContainerId
      });

      expect(changed.activeContainerId).toBe(firstContainerId);
      expect(changed.selectedElementId).toBeNull();
    });

    it('ignores an unknown container identifier', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'delete-container',
          containerId: 'unknown'
        })
      ).toBe(state);
    });

    it('preserves global track timing when deleting scenes', () => {
      const composition = createTemporalComposition();

      const state = createEditorState(
        productionId,
        {
          ...composition,
          tracks: [
            {
              id: '550e8400-e29b-41d4-a716-446655440097',
              name: 'Superposición',
              type: 'OVERLAY',
              enabled: true,
              items: [
                {
                  element: {
                    ...firstElement,
                    id: '550e8400-e29b-41d4-a716-446655440098'
                  },
                  startMs: 0,
                  durationMs: 5000
                }
              ]
            }
          ]
        },
        1
      );

      const withoutFirst = editorReducer(state, {
        type: 'delete-container',
        containerId: firstContainerId
      });

      if (
        withoutFirst.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal compositions.');
      }

      expect(withoutFirst.composition.scenes.map((scene) => scene.id)).toEqual([
        secondContainerId
      ]);

      expect(withoutFirst.composition.tracks).toEqual(state.composition.tracks);

      const changed = editorReducer(state, {
        type: 'delete-container',
        containerId: secondContainerId
      });

      if (
        changed.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal composition');
      }

      expect(changed.composition.scenes).toHaveLength(1);

      expect(changed.composition.tracks).toEqual(state.composition.tracks);
    });

    it('preserves resources when their containing page is deleted', () => {
      const composition = createStaticComposition();

      const resourceId = '550e8400-e29b-41d4-a716-446655440081';

      const state = createEditorState(
        productionId,
        {
          ...composition,
          resources: [
            {
              id: resourceId,
              assetFileId: '550e8400-e29b-41d4-a716-446655440082',
              name: 'Imagen de prueba',
              checksum: 'a'.repeat(64),
              mediaType: 'IMAGE'
            }
          ],
          pages: [
            {
              ...composition.pages[0],
              layers: [
                {
                  element: {
                    id: firstElementId,
                    name: 'Imagen',
                    type: 'IMAGE',
                    transform: firstElement.transform,
                    opacity: 1,
                    visible: true,
                    properties: {
                      resourceId,
                      fit: 'CONTAIN'
                    }
                  }
                }
              ]
            },
            composition.pages[1]
          ]
        },
        1
      );

      const changed = editorReducer(state, {
        type: 'delete-container',
        containerId: firstContainerId
      });

      expect(changed).not.toBe(state);

      expect(changed.composition.resources).toEqual(
        state.composition.resources
      );
    });
  });

  describe('moving layers', () => {
    it.each(['STATIC', 'TEMPORAL'] as const)(
      'reorders layers without losing their contents in %s compositions',
      (mode) => {
        const extraElement = {
          ...structuredClone(secondElement),
          id: '550e8400-e29b-41d4-a716-446655440099',
          visible: false
        };

        const composition =
          mode === 'STATIC'
            ? createStaticComposition()
            : createTemporalComposition();

        if (composition.mode === 'STATIC') {
          composition.pages[0].layers.push({
            element: extraElement
          });
        } else {
          composition.scenes[0].layers.push({
            element: extraElement,
            startMs: 500,
            durationMs: 1000
          });
        }

        const original = structuredClone(composition);

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const originalLayers = getActiveContainer(state).layers;

        const changed = editorReducer(state, {
          type: 'move-layer',
          containerId: firstContainerId,
          elementId: firstElementId,
          targetElementId: extraElement.id
        });

        expect(getActiveContainer(changed).layers).toEqual([
          originalLayers[1],
          originalLayers[0]
        ]);

        expect(changed.selectedElementId).toBe(firstElementId);
        expect(changed.activeContainerId).toBe(firstContainerId);
        expect(changed.revision).toBe(1);

        expect(getSelectedElement(changed)).toEqual(firstElement);

        expect(changed.composition.resources).toEqual(original.resources);

        expect(state.composition).toEqual(original);
        expect(changed.savedComposition).toEqual(original);

        const otherContainer =
          changed.composition.mode === 'STATIC'
            ? changed.composition.pages[1]
            : changed.composition.scenes[1];

        const originalOtherContainer =
          original.mode === 'STATIC' ? original.pages[1] : original.scenes[1];

        expect(otherContainer).toEqual(originalOtherContainer);

        expect(hasUnsavedChanges(changed)).toBe(true);

        const restored = editorReducer(changed, {
          type: 'move-layer',
          containerId: firstContainerId,
          elementId: firstElementId,
          targetElementId: extraElement.id
        });

        expect(restored.composition).toEqual(original);
        expect(hasUnsavedChanges(restored)).toBe(false);
      }
    );

    it('rejects missing elements unchanged destinations and inactive containers', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      for (const action of [
        {
          containerId: firstContainerId,
          elementId: 'unknown',
          targetElementId: firstElementId
        },
        {
          containerId: firstContainerId,
          elementId: firstElementId,
          targetElementId: 'unknown'
        },
        {
          containerId: firstContainerId,
          elementId: firstElementId,
          targetElementId: firstElementId
        },
        {
          containerId: firstContainerId,
          elementId: firstElementId,
          targetElementId: secondElementId
        },
        {
          containerId: secondContainerId,
          elementId: firstElementId,
          targetElementId: secondElementId
        }
      ]) {
        expect(
          editorReducer(state, {
            type: 'move-layer',
            ...action
          })
        ).toBe(state);
      }

      expect(hasUnsavedChanges(state)).toBe(false);
    });
  });

  describe('moving containers', () => {
    it.each([createStaticComposition, createTemporalComposition])(
      'reorders containers while preserving their contents %#',
      (createComposition) => {
        const composition = createComposition();

        const state = editorReducer(
          createEditorState(productionId, composition, 1),
          {
            type: 'select-element',
            elementId: firstElementId
          }
        );

        const changed = editorReducer(state, {
          type: 'move-container',
          containerId: firstContainerId,
          targetContainerId: secondContainerId
        });

        const original =
          composition.mode === 'STATIC'
            ? composition.pages
            : composition.scenes;

        const reordered =
          changed.composition.mode === 'STATIC'
            ? changed.composition.pages
            : changed.composition.scenes;

        expect(reordered).toEqual([original[1], original[0]]);

        expect(changed.activeContainerId).toBe(firstContainerId);
        expect(changed.selectedElementId).toBe(firstElementId);
        expect(getSelectedElement(changed)).toEqual(firstElement);

        expect(changed.composition.resources).toEqual(composition.resources);

        expect(changed.savedComposition).toEqual(composition);
        expect(state.composition).toEqual(composition);
        expect(changed.revision).toBe(1);
        expect(hasUnsavedChanges(changed)).toBe(true);

        const restored = editorReducer(changed, {
          type: 'move-container',
          containerId: firstContainerId,
          targetContainerId: secondContainerId
        });

        expect(restored.composition).toEqual(composition);
        expect(hasUnsavedChanges(restored)).toBe(false);
      }
    );

    it('ignores invalid and unchanged destinations', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      for (const [source, target] of [
        ['unknown', secondContainerId],
        [firstContainerId, 'unknown'],
        [firstContainerId, firstContainerId]
      ]) {
        expect(
          editorReducer(state, {
            type: 'move-container',
            containerId: source,
            targetContainerId: target
          })
        ).toBe(state);
      }
    });

    it('moves a container across multiple positions', () => {
      const composition = createStaticComposition();

      const thirdId = '550e8400-e29b-41d4-a716-446655440099';

      const state = createEditorState(
        productionId,
        {
          ...composition,
          pages: [
            ...composition.pages,
            {
              id: thirdId,
              name: 'Página 3',
              layers: []
            }
          ]
        },
        1
      );

      const changed = editorReducer(state, {
        type: 'move-container',
        containerId: firstContainerId,
        targetContainerId: thirdId
      });

      if (changed.composition.mode !== 'STATIC') {
        throw new Error('Expected static composition');
      }

      expect(changed.composition.pages.map((page) => page.id)).toEqual([
        secondContainerId,
        thirdId,
        firstContainerId
      ]);
    });

    it('preserves absolute global track timing when moving scenes', () => {
      const composition = createTemporalComposition();

      const thirdId = '550e8400-e29b-41d4-a716-446655440099';

      const state = createEditorState(
        productionId,
        {
          ...composition,
          scenes: [
            ...composition.scenes,
            {
              id: thirdId,
              name: 'Escena 3',
              durationMs: 5000,
              layers: []
            }
          ],
          tracks: [
            {
              id: '550e8400-e29b-41d4-a716-446655440097',
              name: 'Superposición',
              type: 'OVERLAY',
              enabled: true,
              items: [
                {
                  element: {
                    ...firstElement,
                    id: '550e8400-e29b-41d4-a716-446655440098'
                  },
                  startMs: 0,
                  durationMs: 5000
                }
              ]
            }
          ]
        },
        1
      );

      const reordered = editorReducer(state, {
        type: 'move-container',
        containerId: firstContainerId,
        targetContainerId: secondContainerId
      });

      if (
        reordered.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal compositions.');
      }

      expect(reordered.composition.scenes.map((scene) => scene.id)).toEqual([
        secondContainerId,
        firstContainerId,
        thirdId
      ]);

      expect(reordered.composition.tracks).toEqual(state.composition.tracks);

      const changed = editorReducer(state, {
        type: 'move-container',
        containerId: secondContainerId,
        targetContainerId: thirdId
      });

      if (
        changed.composition.mode !== 'TEMPORAL' ||
        state.composition.mode !== 'TEMPORAL'
      ) {
        throw new Error('Expected temporal composition');
      }

      expect(changed.composition.scenes.map((scene) => scene.id)).toEqual([
        firstContainerId,
        thirdId,
        secondContainerId
      ]);

      expect(changed.composition.tracks).toEqual(state.composition.tracks);
    });
  });

  describe('composition changes', () => {
    it('detects pending changes without modifying the saved document', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const changed = changeBackground(state, '#000000');

      expect(changed.composition.canvas.backgroundColor).toBe('#000000');

      expect(changed.savedComposition?.canvas.backgroundColor).toBe('#FFFFFF');

      expect(state.composition.canvas.backgroundColor).toBe('#FFFFFF');

      expect(hasUnsavedChanges(changed)).toBe(true);
    });

    it('recognizes a manual return to the saved values', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const changed = changeBackground(state, '#000000');

      const restored = changeBackground(changed, '#FFFFFF');

      expect(hasUnsavedChanges(restored)).toBe(false);
    });

    it('preserves state identity for equivalent documents', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'replace-composition',
          composition: createStaticComposition()
        })
      ).toBe(state);
    });

    it('preserves a valid selection when the canvas changes', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const selected = editorReducer(state, {
        type: 'select-element',
        elementId: firstElementId
      });

      const changed = changeBackground(selected, '#123456');

      expect(changed.selectedElementId).toBe(firstElementId);
    });

    it('clears the selection when its element is removed', () => {
      const composition = createStaticComposition();

      const state = editorReducer(
        createEditorState(productionId, composition, 1),
        {
          type: 'select-element',
          elementId: firstElementId
        }
      );

      const changed = editorReducer(state, {
        type: 'replace-composition',
        composition: {
          ...composition,
          pages: [
            {
              ...composition.pages[0],
              layers: []
            },
            composition.pages[1]
          ]
        }
      });

      expect(changed.selectedElementId).toBeNull();
    });

    it('falls back to the first container when the active one is removed', () => {
      const composition = createTemporalComposition();

      const state = createEditorState(productionId, composition, 1);

      const selected = editorReducer(state, {
        type: 'select-element',
        elementId: firstElementId
      });

      const changed = editorReducer(selected, {
        type: 'replace-composition',
        composition: {
          ...composition,
          scenes: [composition.scenes[1]]
        }
      });

      expect(changed.activeContainerId).toBe(secondContainerId);

      expect(changed.selectedElementId).toBeNull();
    });

    it('rejects invalid composition documents', () => {
      const composition = createStaticComposition();

      const state = createEditorState(productionId, composition);

      expect(() =>
        editorReducer(state, {
          type: 'replace-composition',
          composition: {
            ...composition,
            pages: []
          }
        })
      ).toThrow();
    });

    it('rejects replacement with another content type', () => {
      const state = createEditorState(productionId, createStaticComposition());

      expect(() =>
        editorReducer(state, {
          type: 'replace-composition',
          composition: createTemporalComposition()
        })
      ).toThrow('The composition must preserve its content type and mode');
    });

    it('rejects an implicit change of story mode', () => {
      const staticStory = createInitialComposition({
        contentType: 'STORY',
        mode: 'STATIC'
      });

      const animatedStory = createInitialComposition({
        contentType: 'STORY',
        mode: 'TEMPORAL'
      });

      const state = createEditorState(productionId, staticStory);

      expect(() =>
        editorReducer(state, {
          type: 'replace-composition',
          composition: animatedStory
        })
      ).toThrow('The composition must preserve its content type and mode');
    });
  });

  describe('save confirmation', () => {
    it('confirms the first persisted draft', () => {
      const composition = createStaticComposition();

      const state = createEditorState(productionId, composition);

      const saved = editorReducer(state, {
        type: 'confirm-save',
        draft: createDraft(composition),
        expectedRevision: null,
        submittedComposition: state.composition
      });

      expect(saved.revision).toBe(1);

      expect(saved.savedComposition).toEqual(composition);

      expect(hasUnsavedChanges(saved)).toBe(false);
    });

    it('confirms an updated revision', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      const changed = changeBackground(state, '#000000');

      const saved = editorReducer(changed, {
        type: 'confirm-save',
        draft: createDraft(changed.composition, 2),
        expectedRevision: 1,
        submittedComposition: changed.composition
      });

      expect(saved.revision).toBe(2);

      expect(saved.savedComposition).toEqual(changed.composition);

      expect(hasUnsavedChanges(saved)).toBe(false);
    });

    it('preserves edits made while a save is pending', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      const submitted = changeBackground(state, '#000000');

      const editedAgain = changeBackground(submitted, '#123456');

      const saved = editorReducer(editedAgain, {
        type: 'confirm-save',
        draft: createDraft(submitted.composition, 2),
        expectedRevision: 1,
        submittedComposition: submitted.composition
      });

      expect(saved.revision).toBe(2);

      expect(saved.savedComposition?.canvas.backgroundColor).toBe('#000000');

      expect(saved.composition.canvas.backgroundColor).toBe('#123456');

      expect(hasUnsavedChanges(saved)).toBe(true);
    });

    it('ignores confirmations from another production', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        1
      );

      const draft = {
        ...createDraft(state.composition, 2),
        productionId: anotherProductionId
      };

      expect(
        editorReducer(state, {
          type: 'confirm-save',
          draft,
          expectedRevision: 1,
          submittedComposition: state.composition
        })
      ).toBe(state);
    });

    it('ignores confirmations for obsolete expected revisions', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        3
      );

      expect(
        editorReducer(state, {
          type: 'confirm-save',
          draft: createDraft(state.composition, 2),
          expectedRevision: 1,
          submittedComposition: state.composition
        })
      ).toBe(state);
    });

    it('rejects unexpected confirmed revision numbers', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      expect(() =>
        editorReducer(state, {
          type: 'confirm-save',
          draft: createDraft(state.composition, 4),
          expectedRevision: 1,
          submittedComposition: state.composition
        })
      ).toThrow('Unexpected confirmed draft revision');
    });
  });

  describe('revision recovery', () => {
    it.each(['server', 'local'] as const)(
      'resolves a newer revision using the %s strategy',
      (strategy) => {
        const initial = createEditorState(
          productionId,
          createStaticComposition(),
          3
        );

        const local = changeBackground(initial, '#123456');
        const remote = changeBackground(initial, '#654321');

        const resolved = editorReducer(local, {
          type: 'resolve-revision',
          draft: createDraft(remote.composition, 5),
          strategy
        });

        expect(resolved.revision).toBe(5);
        expect(resolved.savedComposition).toEqual(remote.composition);

        expect(resolved.composition).toEqual(
          strategy === 'local' ? local.composition : remote.composition
        );

        expect(hasUnsavedChanges(resolved)).toBe(strategy === 'local');

        expect(local.revision).toBe(3);
        expect(local.composition.canvas.backgroundColor).toBe('#123456');
      }
    );

    it.each([2, 3])(
      'ignores an outdated or identical revision: %s',
      (revision) => {
        const state = createEditorState(
          productionId,
          createStaticComposition(),
          3
        );

        expect(
          editorReducer(state, {
            type: 'resolve-revision',
            draft: createDraft(state.composition, revision),
            strategy: 'server'
          })
        ).toBe(state);
      }
    );

    it('ignores a draft from another production', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        3
      );

      expect(
        editorReducer(state, {
          type: 'resolve-revision',
          draft: {
            ...createDraft(state.composition, 4),
            productionId: anotherProductionId
          },
          strategy: 'server'
        })
      ).toBe(state);
    });

    it('ignores a draft with a different content type', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        3
      );

      expect(
        editorReducer(state, {
          type: 'resolve-revision',
          draft: createDraft(createTemporalComposition(), 4),
          strategy: 'server'
        })
      ).toBe(state);
    });
  });

  describe('discarding changes', () => {
    it('restores the last confirmed composition', () => {
      const state = createEditorState(
        productionId,
        createStaticComposition(),
        2
      );

      const changed = changeBackground(state, '#123456');

      const restored = editorReducer(changed, {
        type: 'discard-changes'
      });

      expect(restored.composition).toEqual(state.composition);

      expect(restored.composition).not.toBe(restored.savedComposition);

      expect(restored.revision).toBe(2);
      expect(hasUnsavedChanges(restored)).toBe(false);
    });

    it('does not discard a document without a saved revision', () => {
      const state = createEditorState(productionId, createStaticComposition());

      expect(
        editorReducer(state, {
          type: 'discard-changes'
        })
      ).toBe(state);
    });

    it('preserves state identity when there are no pending changes', () => {
      const state = createEditorState(
        productionId,
        createTemporalComposition(),
        1
      );

      expect(
        editorReducer(state, {
          type: 'discard-changes'
        })
      ).toBe(state);
    });
  });
});
