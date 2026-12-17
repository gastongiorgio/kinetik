import {
  clearSafeAreaPolicyOverrides,
  resolveSafeAreaPolicy,
  type MediaAsset
} from '@kinetik/contracts';

import { describe, expect, it } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import type { InitialElementKind } from '@/features/productions/create-initial-element';

import type { ElementUpdate } from '@/features/productions/editor-element-update';

import {
  createEditorState,
  editorReducer,
  getActiveContainer,
  getSelectedElement,
  hasUnsavedChanges,
  type EditorState
} from '@/features/productions/editor-state';

import { asset, productionId, projectId } from '../resources/fixtures';

const id = (suffix: number) =>
  `550e8400-e29b-41d4-a716-${String(suffix).padStart(12, '0')}`;

const containerId = id(80);
const firstElementId = id(81);
const secondElementId = id(82);
const resourceId = id(83);
const secondContainerId = id(84);

const firstTrackId = id(100);
const secondTrackId = id(101);
const duplicateTrackId = id(102);

function createState(mode: 'STATIC' | 'TEMPORAL') {
  return createEditorState(
    productionId,
    createInitialComposition(
      mode === 'STATIC'
        ? { contentType: 'CAROUSEL', mode }
        : { contentType: 'REEL', mode },
      () => containerId
    ),
    1
  );
}

function addElement(
  state: EditorState,
  kind: InitialElementKind,
  elementId = firstElementId
) {
  return editorReducer(state, {
    type: 'add-element',
    kind,
    elementId,
    ...(state.composition.mode === 'TEMPORAL'
      ? {
          newTrackId:
            elementId === firstElementId ? firstTrackId : secondTrackId
        }
      : {})
  });
}

function selectElement(state: EditorState, elementId: string) {
  return editorReducer(state, {
    type: 'select-element',
    elementId
  });
}

function persisted(state: EditorState) {
  const saved = createEditorState(state.productionId, state.composition, 1);

  return state.selectedElementId
    ? selectElement(saved, state.selectedElementId)
    : saved;
}

function update(
  state: EditorState,
  changes: ElementUpdate,
  elementId = firstElementId
) {
  return editorReducer(state, {
    type: 'update-element',
    containerId: state.activeContainerId,
    elementId,
    changes
  });
}

function getStoredLayers(state: EditorState) {
  const { composition } = state;

  if (composition.mode === 'STATIC') {
    return getActiveContainer(state).layers;
  }

  return composition.tracks.flatMap((track) =>
    track.type === 'OVERLAY' ? track.items : []
  );
}

function getElement(state: EditorState) {
  const element = getSelectedElement(state);

  if (!element) {
    throw new Error('Expected a selected element');
  }

  return element;
}

function createVideoAsset(): MediaAsset {
  return {
    ...asset,
    name: 'Video de prueba',
    file: {
      ...asset.file,
      originalFileName: 'video.mp4',
      metadata: {
        mediaType: 'VIDEO',
        format: 'MP4',
        width: 1080,
        height: 1920,
        durationMs: 10000,
        videoCodec: 'h264',
        audioCodec: 'aac'
      }
    }
  };
}

describe('editor element updates', () => {
  it.each(['STATIC', 'TEMPORAL'] as const)(
    'supports inherited safe area policies in %s mode',
    (mode) => {
      const state = persisted(addElement(createState(mode), 'RECTANGLE'));

      const configured = editorReducer(state, {
        type: 'replace-composition',
        composition: {
          ...state.composition,
          safeArea: {
            ...state.composition.safeArea,
            enabled: true,
            defaultPolicy: 'ENFORCE'
          }
        }
      });

      expect(getElement(configured).safeAreaPolicy).toBeUndefined();

      expect(
        resolveSafeAreaPolicy(
          'SHAPE',
          getElement(configured).safeAreaPolicy,
          configured.composition.safeArea.defaultPolicy
        )
      ).toBe('ENFORCE');

      const overridden = update(configured, {
        type: 'SHAPE',
        safeAreaPolicy: 'FREE'
      });

      expect(getElement(overridden).safeAreaPolicy).toBe('FREE');

      const restored = update(overridden, {
        type: 'SHAPE',
        safeAreaPolicy: null
      });

      expect(getElement(restored)).not.toHaveProperty('safeAreaPolicy');

      expect(getElement(restored).transform).toEqual(
        getElement(configured).transform
      );

      expect(getElement(persisted(restored)).safeAreaPolicy).toBeUndefined();
    }
  );

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'clears editable safe area exceptions collectively in %s mode',
    (mode) => {
      const first = addElement(createState(mode), 'RECTANGLE');

      const overriddenFirst = update(first, {
        type: 'SHAPE',
        safeAreaPolicy: 'FREE'
      });

      const lockedFirst = update(overriddenFirst, {
        type: 'SHAPE',
        locked: true
      });

      const second = addElement(lockedFirst, 'RECTANGLE', secondElementId);

      const overriddenSecond = update(
        second,
        {
          type: 'SHAPE',
          safeAreaPolicy: 'WARN'
        },
        secondElementId
      );

      const snapshot = structuredClone(overriddenSecond.composition);

      const result = editorReducer(overriddenSecond, {
        type: 'replace-composition',
        composition: clearSafeAreaPolicyOverrides(overriddenSecond.composition)
      });

      const firstElement = getElement(selectElement(result, firstElementId));

      const secondElement = getElement(selectElement(result, secondElementId));

      expect(firstElement.safeAreaPolicy).toBe('FREE');
      expect(firstElement.locked).toBe(true);

      expect(secondElement.safeAreaPolicy).toBeUndefined();

      expect(overriddenSecond.composition).toEqual(snapshot);
    }
  );

  it('protects a locked element from clearing its safe area exception', () => {
    const state = addElement(createState('STATIC'), 'RECTANGLE');

    const overridden = update(state, {
      type: 'SHAPE',
      safeAreaPolicy: 'FREE'
    });

    const locked = update(overridden, {
      type: 'SHAPE',
      locked: true
    });

    const result = update(locked, {
      type: 'SHAPE',
      safeAreaPolicy: null
    });

    expect(result).toBe(locked);
    expect(getElement(result).safeAreaPolicy).toBe('FREE');
  });

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'protects locked elements from modifications in %s mode',
    (mode) => {
      const state = persisted(addElement(createState(mode), 'RECTANGLE'));

      const locked = update(state, {
        type: 'SHAPE',
        locked: true
      });

      expect(getElement(locked).locked).toBe(true);
      expect(getElement(locked).visible).toBe(true);
      expect(hasUnsavedChanges(locked)).toBe(true);

      const forbiddenChanges: ElementUpdate[] = [
        {
          type: 'SHAPE',
          transform: { x: 999 }
        },
        {
          type: 'SHAPE',
          transform: { width: 500 }
        },
        {
          type: 'SHAPE',
          transform: { rotation: 90 }
        },
        {
          type: 'SHAPE',
          name: 'Cambio no permitido'
        },
        {
          type: 'SHAPE',
          opacity: 0.5
        },
        {
          type: 'SHAPE',
          properties: { fillColor: '#FF0000' }
        },
        {
          type: 'SHAPE',
          locked: false,
          transform: { x: 999 }
        }
      ];

      for (const changes of forbiddenChanges) {
        expect(update(locked, changes)).toBe(locked);
      }

      const hidden = update(locked, {
        type: 'SHAPE',
        visible: false
      });

      expect(getElement(hidden).locked).toBe(true);
      expect(getElement(hidden).visible).toBe(false);

      const restoredVisibility = update(hidden, {
        type: 'SHAPE',
        visible: true
      });

      const unlocked = update(restoredVisibility, {
        type: 'SHAPE',
        locked: false
      });

      expect(getElement(unlocked).locked).toBeUndefined();

      expect(unlocked.composition).toEqual(state.composition);
      expect(hasUnsavedChanges(unlocked)).toBe(false);

      const moved = update(unlocked, {
        type: 'SHAPE',
        transform: { x: 999 }
      });

      expect(getElement(moved).transform.x).toBe(999);
    }
  );

  it('preserves locked layers when restoring a saved composition', () => {
    const state = persisted(addElement(createState('STATIC'), 'RECTANGLE'));

    const locked = update(state, {
      type: 'SHAPE',
      locked: true
    });

    const restored = persisted(locked);

    expect(getElement(restored).locked).toBe(true);
    expect(hasUnsavedChanges(restored)).toBe(false);

    expect(
      update(restored, {
        type: 'SHAPE',
        transform: { x: 999 }
      })
    ).toBe(restored);
  });

  it('prevents moving a locked layer through the reducer', () => {
    const state = addElement(
      addElement(createState('STATIC'), 'RECTANGLE'),
      'ELLIPSE',
      secondElementId
    );

    const locked = update(state, {
      type: 'SHAPE',
      locked: true
    });

    expect(
      editorReducer(locked, {
        type: 'move-layer',
        containerId,
        elementId: firstElementId,
        targetElementId: secondElementId
      })
    ).toBe(locked);

    const unlocked = update(locked, {
      type: 'SHAPE',
      locked: false
    });

    const reordered = editorReducer(unlocked, {
      type: 'move-layer',
      containerId,
      elementId: firstElementId,
      targetElementId: secondElementId
    });

    expect(
      getActiveContainer(reordered).layers.map((layer) => layer.element.id)
    ).toEqual([secondElementId, firstElementId]);
  });

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'updates common properties without changing layer order in %s mode',
    (mode) => {
      const initial = addElement(
        addElement(createState(mode), 'RECTANGLE'),
        'ELLIPSE',
        secondElementId
      );

      const state = selectElement(persisted(initial), firstElementId);

      const original = getElement(state);

      const next = update(state, {
        type: 'SHAPE',
        name: 'Forma personalizada',
        opacity: 0.5,
        visible: false,
        transform: {
          x: 123.456789,
          rotation: 30
        }
      });

      const changed = getElement(next);

      expect(changed).toEqual({
        ...original,
        name: 'Forma personalizada',
        opacity: 0.5,
        visible: false,
        transform: {
          ...original.transform,
          x: 123.456789,
          rotation: 30
        }
      });

      const layers = getStoredLayers(next);

      expect(layers.map((layer) => layer.element.id)).toEqual([
        firstElementId,
        secondElementId
      ]);

      expect(layers[1]).toEqual(getStoredLayers(state)[1]);

      if (mode === 'TEMPORAL') {
        expect(layers[0]).toMatchObject({
          startMs: 0,
          durationMs: 5000
        });
      }

      expect(next.selectedElementId).toBe(firstElementId);
      expect(next.savedComposition).toBe(state.savedComposition);
      expect(next.revision).toBe(1);
      expect(hasUnsavedChanges(next)).toBe(true);
      expect(hasUnsavedChanges(state)).toBe(false);
    }
  );

  it('updates an unselected element without changing selection', () => {
    const state = addElement(
      addElement(createState('STATIC'), 'RECTANGLE'),
      'ELLIPSE',
      secondElementId
    );

    const next = update(state, {
      type: 'SHAPE',
      visible: false
    });

    expect(getActiveContainer(next).layers[0].element.visible).toBe(false);

    expect(next.selectedElementId).toBe(secondElementId);
  });

  it('ignores unknown elements and stale container identifiers', () => {
    const state = addElement(createState('STATIC'), 'RECTANGLE');

    const changes = {
      type: 'SHAPE',
      opacity: 0.5
    } as const;

    expect(update(state, changes, secondElementId)).toBe(state);

    const otherPage = editorReducer(state, {
      type: 'add-container',
      containerId: secondContainerId
    });

    expect(
      editorReducer(otherPage, {
        type: 'update-element',
        containerId,
        elementId: firstElementId,
        changes
      })
    ).toBe(otherPage);

    expect(update(otherPage, changes)).toBe(otherPage);
  });

  it('preserves state identity for unchanged values', () => {
    const state = persisted(addElement(createState('STATIC'), 'RECTANGLE'));

    const original = getElement(state);

    expect(
      update(state, {
        type: 'SHAPE',
        transform: {
          x: original.transform.x
        },
        opacity: original.opacity
      })
    ).toBe(state);

    expect(
      update(state, {
        type: 'SHAPE'
      })
    ).toBe(state);

    expect(hasUnsavedChanges(state)).toBe(false);
  });

  it('rejects invalid common properties atomically', () => {
    const state = addElement(createState('STATIC'), 'RECTANGLE');

    const invalidUpdates: ElementUpdate[] = [
      {
        type: 'SHAPE',
        name: '   '
      },
      {
        type: 'SHAPE',
        opacity: 1.1
      },
      {
        type: 'SHAPE',
        opacity: -0.1
      },
      {
        type: 'SHAPE',
        transform: { width: 0 }
      },
      {
        type: 'SHAPE',
        transform: { height: -10 }
      },
      {
        type: 'SHAPE',
        transform: { x: Number.NaN }
      },
      {
        type: 'SHAPE',
        transform: { rotation: Number.POSITIVE_INFINITY }
      },
      {
        type: 'SHAPE',
        name: 'Nombre válido',
        opacity: 2
      }
    ];

    for (const changes of invalidUpdates) {
      expect(update(state, changes)).toBe(state);
    }
  });

  it('updates text properties independently', () => {
    const state = addElement(createState('STATIC'), 'TEXT');

    const original = getElement(state);

    const changes = {
      text: 'Un nuevo mensaje',
      color: '#123456',
      fontSize: 72,
      fontWeight: 700,
      alignment: 'LEFT'
    } as const;

    const next = update(state, {
      type: 'TEXT',
      properties: changes
    });

    expect(getElement(next)).toEqual({
      ...original,
      properties: {
        ...original.properties,
        ...changes
      }
    });

    expect(
      update(next, {
        type: 'TEXT',
        properties: {
          fontSize: 0
        }
      })
    ).toBe(next);
  });

  it('updates rectangle appearance and validates corner radius', () => {
    const state = addElement(createState('STATIC'), 'RECTANGLE');

    const next = update(state, {
      type: 'SHAPE',
      transform: {
        width: 200,
        height: 100
      },
      properties: {
        fillColor: '#ABCDEF',
        stroke: {
          color: '#123456',
          width: 4
        },
        cornerRadius: 30
      }
    });

    expect(getElement(next)).toMatchObject({
      type: 'SHAPE',
      transform: {
        width: 200,
        height: 100
      },
      properties: {
        shape: 'RECTANGLE',
        fillColor: '#ABCDEF',
        stroke: {
          color: '#123456',
          width: 4
        },
        cornerRadius: 30
      }
    });

    expect(
      update(next, {
        type: 'SHAPE',
        properties: {
          cornerRadius: 51
        }
      })
    ).toBe(next);

    expect(
      update(next, {
        type: 'SHAPE',
        transform: {
          height: 20
        }
      })
    ).toBe(next);

    const resized = update(next, {
      type: 'SHAPE',
      transform: {
        height: 20
      },
      properties: {
        cornerRadius: 10
      }
    });

    expect(getElement(resized)).toMatchObject({
      transform: { height: 20 },
      properties: { cornerRadius: 10 }
    });
  });

  it('supports ellipse appearance without rectangle-only properties', () => {
    const state = addElement(createState('STATIC'), 'ELLIPSE');

    const next = update(state, {
      type: 'SHAPE',
      properties: {
        fillColor: null,
        stroke: {
          color: '#FF0000',
          width: 3
        }
      }
    });

    expect(getElement(next)).toMatchObject({
      properties: {
        shape: 'ELLIPSE',
        fillColor: null,
        stroke: {
          color: '#FF0000',
          width: 3
        }
      }
    });

    expect(
      update(next, {
        type: 'SHAPE',
        properties: {
          cornerRadius: 10
        }
      })
    ).toBe(next);
  });

  it('rejects element identity and type changes', () => {
    const state = addElement(createState('STATIC'), 'RECTANGLE');

    expect(
      update(state, {
        type: 'TEXT',
        properties: {
          text: 'Invalid element type'
        }
      })
    ).toBe(state);

    const invalidUpdates = [
      {
        type: 'SHAPE',
        id: secondElementId
      },
      {
        type: 'SHAPE',
        properties: {
          shape: 'ELLIPSE'
        }
      }
    ];

    for (const changes of invalidUpdates) {
      expect(update(state, changes as unknown as ElementUpdate)).toBe(state);
    }
  });

  it.each(['IMAGE', 'VIDEO'] as const)(
    'updates %s fit without modifying media references or timing',
    (mediaType) => {
      const mediaAsset = mediaType === 'IMAGE' ? asset : createVideoAsset();

      const state = editorReducer(createState('TEMPORAL'), {
        type: 'add-media-element',
        asset: mediaAsset,
        projectId,
        elementId: firstElementId,
        resourceId,
        newTrackId: firstTrackId
      });

      const original = getElement(state);

      const changes: ElementUpdate =
        mediaType === 'IMAGE'
          ? {
              type: 'IMAGE',
              properties: { fit: 'COVER' }
            }
          : {
              type: 'VIDEO',
              properties: { fit: 'COVER' }
            };

      const next = update(state, changes);

      expect(getElement(next)).toEqual({
        ...original,
        properties: {
          ...original.properties,
          fit: 'COVER'
        }
      });

      expect(next.composition.resources).toEqual(state.composition.resources);

      expect(getStoredLayers(next)[0]).toMatchObject({
        startMs: 0,
        durationMs: 5000
      });

      const invalidUpdate = {
        type: mediaType,
        properties: {
          resourceId: secondElementId
        }
      } as unknown as ElementUpdate;

      expect(update(next, invalidUpdate)).toBe(next);
    }
  );

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'deletes layers while preserving remaining elements and container contents in %s mode',
    (mode) => {
      const state = selectElement(
        persisted(
          addElement(
            addElement(createState(mode), 'RECTANGLE'),
            'ELLIPSE',
            secondElementId
          )
        ),
        firstElementId
      );

      const originalContainer = getActiveContainer(state);
      const originalLayers = getStoredLayers(state);

      expect(originalLayers).toHaveLength(2);

      const removed = editorReducer(state, {
        type: 'delete-layer',
        containerId,
        elementId: secondElementId
      });

      expect(getStoredLayers(removed)).toEqual([originalLayers[0]]);

      if (removed.composition.mode === 'TEMPORAL') {
        expect(getActiveContainer(removed)).toEqual(originalContainer);
        expect(removed.composition.tracks).toHaveLength(1);
      } else {
        expect(getActiveContainer(removed)).toEqual({
          ...originalContainer,
          layers: [originalLayers[0]]
        });
      }

      expect(removed.selectedElementId).toBe(firstElementId);
      expect(removed.activeContainerId).toBe(containerId);
      expect(removed.revision).toBe(1);
      expect(hasUnsavedChanges(removed)).toBe(true);
      expect(hasUnsavedChanges(state)).toBe(false);

      const empty = editorReducer(removed, {
        type: 'delete-layer',
        containerId,
        elementId: firstElementId
      });

      expect(getStoredLayers(empty)).toHaveLength(0);

      expect(getActiveContainer(empty)).toEqual({
        ...originalContainer,
        layers: []
      });

      if (empty.composition.mode === 'TEMPORAL') {
        expect(empty.composition.tracks).toHaveLength(0);
      }

      expect(empty.selectedElementId).toBeNull();

      expect(getActiveContainer(state)).toEqual(originalContainer);
      expect(getStoredLayers(state)).toEqual(originalLayers);

      const restored = editorReducer(empty, {
        type: 'discard-changes'
      });

      expect(restored.composition).toEqual(state.composition);

      expect(hasUnsavedChanges(restored)).toBe(false);
    }
  );

  it('rejects deletion of locked or missing layers and stale containers', () => {
    const initial = persisted(addElement(createState('STATIC'), 'RECTANGLE'));

    const locked = update(initial, {
      type: 'SHAPE',
      locked: true
    });

    expect(
      editorReducer(locked, {
        type: 'delete-layer',
        containerId,
        elementId: firstElementId
      })
    ).toBe(locked);

    expect(
      editorReducer(initial, {
        type: 'delete-layer',
        containerId,
        elementId: secondElementId
      })
    ).toBe(initial);

    expect(
      editorReducer(initial, {
        type: 'delete-layer',
        containerId: secondContainerId,
        elementId: firstElementId
      })
    ).toBe(initial);
  });

  it.each(['IMAGE', 'VIDEO'] as const)(
    'preserves %s resource references after deleting a layer',
    (mediaType) => {
      const state = persisted(
        editorReducer(createState('TEMPORAL'), {
          type: 'add-media-element',
          asset: mediaType === 'IMAGE' ? asset : createVideoAsset(),
          projectId,
          elementId: firstElementId,
          resourceId,
          newTrackId: firstTrackId
        })
      );

      expect(getStoredLayers(state)).toHaveLength(1);
      expect(state.composition.resources).toHaveLength(1);

      const removed = editorReducer(state, {
        type: 'delete-layer',
        containerId,
        elementId: firstElementId
      });

      expect(getStoredLayers(removed)).toHaveLength(0);

      expect(removed.composition.resources).toEqual(
        state.composition.resources
      );

      expect(hasUnsavedChanges(removed)).toBe(true);
    }
  );

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'duplicates layers independently while preserving their contents in %s mode',
    (mode) => {
      const state = selectElement(
        persisted(
          addElement(
            addElement(createState(mode), 'RECTANGLE'),
            'ELLIPSE',
            secondElementId
          )
        ),
        firstElementId
      );

      const originalLayers = getStoredLayers(state);

      const original = getElement(state);

      const newElementId = id(85);

      const duplicated = editorReducer(state, {
        type: 'duplicate-layer',
        containerId,
        elementId: firstElementId,
        newElementId,
        ...(state.composition.mode === 'TEMPORAL'
          ? { newTrackId: duplicateTrackId }
          : {})
      });

      const layers = getStoredLayers(duplicated);

      expect(layers.map((layer) => layer.element.id)).toEqual([
        firstElementId,
        newElementId,
        secondElementId
      ]);

      expect(layers[0]).toEqual(originalLayers[0]);
      expect(layers[2]).toEqual(originalLayers[1]);

      if (duplicated.composition.mode === 'TEMPORAL') {
        expect(duplicated.composition.tracks.map((track) => track.id)).toEqual([
          firstTrackId,
          duplicateTrackId,
          secondTrackId
        ]);

        expect(getActiveContainer(duplicated).layers).toHaveLength(0);
      }

      const copy = getElement(duplicated);

      expect(copy.id).toBe(newElementId);
      expect(copy.name).toBe(`${original.name} (copia)`);
      expect(copy.type).toBe(original.type);

      expect(copy.transform.x).toBeCloseTo(original.transform.x + 20);

      expect(copy.transform.y).toBeCloseTo(original.transform.y + 20);

      expect(copy.transform.width).toBe(original.transform.width);

      expect(copy.transform.height).toBe(original.transform.height);

      expect(copy.transform.rotation).toBe(original.transform.rotation);

      expect(copy.properties).toEqual(original.properties);
      expect(copy.properties).not.toBe(original.properties);

      expect(copy.opacity).toBe(original.opacity);
      expect(copy.visible).toBe(original.visible);

      if (mode === 'TEMPORAL') {
        expect(layers[1]).toMatchObject({
          startMs: 0,
          durationMs: 5000
        });
      }

      expect(duplicated.selectedElementId).toBe(newElementId);
      expect(duplicated.activeContainerId).toBe(containerId);
      expect(duplicated.revision).toBe(1);

      expect(hasUnsavedChanges(duplicated)).toBe(true);
      expect(hasUnsavedChanges(state)).toBe(false);

      const changed = update(
        duplicated,
        {
          type: 'SHAPE',
          opacity: 0.25
        },
        newElementId
      );

      expect(getElement(changed).opacity).toBe(0.25);

      expect(getStoredLayers(changed)[0].element).toEqual(original);

      expect(state.composition).toEqual(duplicated.savedComposition);
    }
  );

  it.each(['IMAGE', 'VIDEO'] as const)(
    'duplicates %s layers without duplicating media resources',
    (mediaType) => {
      const state = persisted(
        editorReducer(createState('TEMPORAL'), {
          type: 'add-media-element',
          asset: mediaType === 'IMAGE' ? asset : createVideoAsset(),
          projectId,
          elementId: firstElementId,
          resourceId,
          newTrackId: firstTrackId
        })
      );

      const duplicated = editorReducer(state, {
        type: 'duplicate-layer',
        containerId,
        elementId: firstElementId,
        newElementId: secondElementId,
        ...(state.composition.mode === 'TEMPORAL'
          ? { newTrackId: duplicateTrackId }
          : {})
      });

      expect(getStoredLayers(duplicated)).toHaveLength(2);

      expect(getElement(duplicated).properties).toEqual(
        getElement(state).properties
      );

      expect(duplicated.composition.resources).toEqual(
        state.composition.resources
      );

      expect(duplicated.composition.resources).toHaveLength(1);

      expect(getStoredLayers(duplicated)[1]).toMatchObject({
        startMs: 0,
        durationMs: 5000
      });

      expect(duplicated.selectedElementId).toBe(secondElementId);
    }
  );

  it('rejects duplication of locked or missing layers and invalid identifiers', () => {
    const state = persisted(addElement(createState('STATIC'), 'RECTANGLE'));

    const locked = update(state, {
      type: 'SHAPE',
      locked: true
    });

    const action = {
      type: 'duplicate-layer',
      containerId,
      elementId: firstElementId,
      newElementId: secondElementId
    } as const;

    expect(editorReducer(locked, action)).toBe(locked);

    expect(
      editorReducer(state, {
        ...action,
        containerId: secondContainerId
      })
    ).toBe(state);

    expect(
      editorReducer(state, {
        ...action,
        elementId: secondElementId
      })
    ).toBe(state);

    expect(
      editorReducer(state, {
        ...action,
        newElementId: firstElementId
      })
    ).toBe(state);

    expect(
      editorReducer(state, {
        ...action,
        newElementId: 'invalid'
      })
    ).toBe(state);
  });

  it('generates unique duplicate names within the maximum name length', () => {
    const originalName = 'A'.repeat(120);

    const state = persisted(
      update(addElement(createState('STATIC'), 'RECTANGLE'), {
        type: 'SHAPE',
        name: originalName
      })
    );

    const firstCopy = editorReducer(state, {
      type: 'duplicate-layer',
      containerId,
      elementId: firstElementId,
      newElementId: secondElementId
    });

    const secondCopy = editorReducer(firstCopy, {
      type: 'duplicate-layer',
      containerId,
      elementId: firstElementId,
      newElementId: id(85)
    });

    const names = getActiveContainer(secondCopy).layers.map(
      (layer) => layer.element.name
    );

    expect(names).toHaveLength(3);

    expect(new Set(names).size).toBe(3);

    expect(names.every((name) => name.length <= 120)).toBe(true);

    expect(getElement(firstCopy).name.endsWith(' (copia)')).toBe(true);

    expect(getElement(secondCopy).name.endsWith(' (copia 2)')).toBe(true);
  });

  it('supports saving and discarding element updates', () => {
    const state = persisted(addElement(createState('STATIC'), 'RECTANGLE'));

    const changed = update(state, {
      type: 'SHAPE',
      name: 'Forma editada',
      opacity: 0.75
    });

    const discarded = editorReducer(changed, {
      type: 'discard-changes'
    });

    expect(discarded.composition).toEqual(state.composition);
    expect(hasUnsavedChanges(discarded)).toBe(false);

    const saved = editorReducer(changed, {
      type: 'confirm-save',
      expectedRevision: 1,
      submittedComposition: changed.composition,
      draft: {
        productionId,
        composition: changed.composition,
        revision: 2,
        createdAt: '2026-12-09T12:00:00.000Z',
        updatedAt: '2026-12-09T12:01:00.000Z'
      }
    });

    expect(saved.revision).toBe(2);
    expect(saved.selectedElementId).toBe(firstElementId);
    expect(hasUnsavedChanges(saved)).toBe(false);

    expect(getElement(saved)).toMatchObject({
      name: 'Forma editada',
      opacity: 0.75
    });
  });
});
