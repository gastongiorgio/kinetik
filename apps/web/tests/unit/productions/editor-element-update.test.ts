import type { MediaAsset } from '@kinetik/contracts';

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
    elementId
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

      const layers = getActiveContainer(next).layers;

      expect(layers.map((layer) => layer.element.id)).toEqual([
        firstElementId,
        secondElementId
      ]);

      expect(layers[1]).toEqual(getActiveContainer(state).layers[1]);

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
        resourceId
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

      expect(getActiveContainer(next).layers[0]).toMatchObject({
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
