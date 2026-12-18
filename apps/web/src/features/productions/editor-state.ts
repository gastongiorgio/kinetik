import {
  compositionDocumentSchema,
  convertSceneLayersToGlobalTracks,
  mediaAssetSchema,
  type CompositionResourceReference,
  type MediaAsset,
  productionDraftRevisionSchema,
  productionDraftSchema,
  type CompositionDocument,
  type CompositionPage,
  type CompositionScene,
  type CompositionTemporalElement,
  type CompositionTemporalLayer,
  type CompositionTrack,
  type TemporalCompositionDocument,
  type ProductionDraft,
  type ProductionDraftRevision
} from '@kinetik/contracts';

import { DEFAULT_SCENE_DURATION_MS } from './create-initial-composition';

import { getTotalDurationMs } from './editor-time';
import { removeEmptyVisualTracks } from './editor-visual-tracks';

import { getElementDragPosition } from './editor/editor-element-drag';

import {
  applyElementUpdate,
  type ElementUpdate
} from './editor-element-update';

import {
  canInsertMediaAsset,
  createMediaInsertion,
  type MediaInsertionPoint
} from './create-media-insertion';

import {
  createInitialElement,
  type InitialElementKind
} from './create-initial-element';

export interface EditorState {
  productionId: string;
  composition: CompositionDocument;
  savedComposition: CompositionDocument | null;
  revision: ProductionDraftRevision | null;
  activeContainerId: string;
  selectedElementId: string | null;
}

export type EditorContainer = CompositionPage | CompositionScene;

export type EditorAction =
  | {
      type: 'duplicate-layer';
      containerId: string;
      elementId: string;
      newElementId: string;
      newTrackId?: string;
    }
  | {
      type: 'delete-layer';
      containerId: string;
      elementId: string;
    }
  | {
      type: 'move-layer';
      containerId: string;
      elementId: string;
      targetElementId: string;
      newTrackId?: string;
      newSplitTrackId?: string;
    }
  | {
      type: 'update-element';
      containerId: string;
      elementId: string;
      changes: ElementUpdate;
    }
  | {
      type: 'add-media-element';
      asset: MediaAsset;
      projectId: string;
      elementId: string;
      resourceId: string;
      newTrackId?: string;
      point?: MediaInsertionPoint;
    }
  | {
      type: 'add-element';
      elementId: string;
      newTrackId?: string;
      kind: InitialElementKind;
      textSize?: {
        width: number;
        height: number;
      };
    }
  | {
      type: 'add-container';
      containerId: string;
    }
  | {
      type: 'duplicate-container';
      containerId: string;
      newContainerId: string;
      newElementIds: string[];
    }
  | {
      type: 'delete-container';
      containerId: string;
    }
  | {
      type: 'move-container';
      containerId: string;
      targetContainerId: string;
    }
  | {
      type: 'replace-composition';
      composition: CompositionDocument;
    }
  | {
      type: 'select-container';
      containerId: string;
    }
  | {
      type: 'select-element';
      elementId: string | null;
    }
  | {
      type: 'confirm-save';
      draft: ProductionDraft;
      expectedRevision: ProductionDraftRevision | null;
      submittedComposition: CompositionDocument;
    }
  | {
      type: 'resolve-revision';
      draft: ProductionDraft;
      strategy: 'server' | 'local';
    }
  | {
      type: 'discard-changes';
    };

function sameId(first: string, second: string): boolean {
  return first.toLowerCase() === second.toLowerCase();
}

function sameComposition(
  first: CompositionDocument,
  second: CompositionDocument
): boolean {
  return JSON.stringify(first) === JSON.stringify(second);
}

function getContainers(
  composition: CompositionDocument
): readonly EditorContainer[] {
  return composition.mode === 'STATIC' ? composition.pages : composition.scenes;
}

export function canAddContainer(composition: CompositionDocument): boolean {
  if (composition.mode === 'STATIC') {
    return true;
  }

  const totalDurationMs = getTotalDurationMs(composition.scenes);

  return Number.isSafeInteger(totalDurationMs + DEFAULT_SCENE_DURATION_MS);
}

export function canDuplicateContainer(
  composition: CompositionDocument,
  containerId: string
): boolean {
  const containers = getContainers(composition);

  const index = containers.findIndex((container) =>
    sameId(container.id, containerId)
  );

  if (index === -1) {
    return false;
  }

  if (composition.mode === 'STATIC') {
    return true;
  }

  const durationMs = composition.scenes[index].durationMs;

  const totalDurationMs = getTotalDurationMs(composition.scenes);

  return Number.isSafeInteger(totalDurationMs + durationMs);
}

export function canDeleteContainer(
  composition: CompositionDocument,
  containerId: string
): boolean {
  const containers = getContainers(composition);

  if (containers.length <= 1) {
    return false;
  }

  const index = containers.findIndex((container) =>
    sameId(container.id, containerId)
  );

  if (index === -1) {
    return false;
  }

  if (composition.mode === 'STATIC') {
    return true;
  }

  const nextTotalDurationMs =
    getTotalDurationMs(composition.scenes) -
    composition.scenes[index].durationMs;

  return composition.tracks.every((track) =>
    track.items.every(
      (item) =>
        item.startMs < nextTotalDurationMs &&
        item.durationMs <= nextTotalDurationMs - item.startMs
    )
  );
}

export function canMoveContainer(
  composition: CompositionDocument,
  containerId: string,
  targetContainerId: string
): boolean {
  const containers = getContainers(composition);

  const fromIndex = containers.findIndex((container) =>
    sameId(container.id, containerId)
  );

  const toIndex = containers.findIndex((container) =>
    sameId(container.id, targetContainerId)
  );

  return fromIndex !== -1 && toIndex !== -1 && fromIndex !== toIndex;
}

function moveItem<T>(
  containers: readonly T[],
  fromIndex: number,
  toIndex: number
): T[] {
  const reordered = [...containers];

  const moved = reordered[fromIndex];

  reordered.splice(fromIndex, 1);
  reordered.splice(toIndex, 0, moved);

  return reordered;
}

export function getContainerPositionLabel(
  mode: CompositionDocument['mode'],
  index: number
): string {
  const prefix = mode === 'STATIC' ? 'Página' : 'Escena';

  return `${prefix} ${index + 1}`;
}

function getNextContainerName(composition: CompositionDocument): string {
  const containers = getContainers(composition);

  const prefix = composition.mode === 'STATIC' ? 'Página' : 'Escena';

  const names = new Set(containers.map((container) => container.name));

  let index = containers.length + 1;

  while (names.has(`${prefix} ${index}`)) {
    index += 1;
  }

  return `${prefix} ${index}`;
}

function ensureCompatibleComposition(
  current: CompositionDocument,
  next: CompositionDocument
): void {
  if (current.contentType !== next.contentType || current.mode !== next.mode) {
    throw new Error('The composition must preserve its content type and mode');
  }
}

const DUPLICATE_ELEMENT_OFFSET = 20;

function getDuplicateElementName(
  originalName: string,
  existingNames: readonly string[]
): string {
  const names = new Set(existingNames);

  let index = 1;

  while (true) {
    const suffix = index === 1 ? ' (copia)' : ` (copia ${index})`;

    const prefix = originalName.slice(0, 120 - suffix.length).trimEnd();

    const candidate = `${prefix}${suffix}`;

    if (!names.has(candidate)) {
      return candidate;
    }

    index += 1;
  }
}

function duplicateLayer<T extends { element: CompositionTemporalElement }>(
  layers: readonly T[],
  index: number,
  newElementId: string,
  name: string,
  position: { x: number; y: number }
): T[] {
  // Crear una copia profunda para evitar compartir propiedades
  // mutables entre el elemento original y el duplicado.

  const copy = structuredClone(layers[index]);

  copy.element.id = newElementId;
  copy.element.name = name;

  copy.element.transform = {
    ...copy.element.transform,
    ...position
  };

  // Las capas se almacenan de atras hacia adelante.
  // Insertar la copia inmediatamente delante de la original.

  return [...layers.slice(0, index + 1), copy, ...layers.slice(index + 1)];
}

export interface GlobalVisualLayerLocation {
  trackId: string;
  layer: CompositionTemporalLayer;
}

export function findGlobalVisualLayer(
  composition: CompositionDocument,
  elementId: string
): GlobalVisualLayerLocation | null {
  if (composition.mode !== 'TEMPORAL') {
    return null;
  }

  for (const track of composition.tracks) {
    if (track.type !== 'OVERLAY') {
      continue;
    }

    const layer = track.items.find((item) =>
      sameId(item.element.id, elementId)
    );

    if (layer) {
      return {
        trackId: track.id,
        layer
      };
    }
  }

  return null;
}

function resolveGlobalLayerScene(
  composition: TemporalCompositionDocument,
  layer: CompositionTemporalLayer,
  preferredSceneId: string
): CompositionScene {
  let sceneStartMs = 0;

  let firstMatchingScene: CompositionScene | undefined;

  const layerEndMs = layer.startMs + layer.durationMs;

  for (const scene of composition.scenes) {
    const sceneEndMs = sceneStartMs + scene.durationMs;

    const intersects = layer.startMs < sceneEndMs && layerEndMs > sceneStartMs;

    if (intersects) {
      firstMatchingScene ??= scene;

      if (sameId(scene.id, preferredSceneId)) {
        return scene;
      }
    }

    sceneStartMs = sceneEndMs;
  }

  return firstMatchingScene ?? composition.scenes[0];
}

function reconcileSelection(
  state: EditorState,
  composition: CompositionDocument
): EditorState {
  const containers = getContainers(composition);

  const activeContainer =
    containers.find((container) =>
      sameId(container.id, state.activeContainerId)
    ) ?? containers[0];

  const selectedElementId = state.selectedElementId;

  const selectedElement =
    selectedElementId === null
      ? undefined
      : activeContainer.layers.find((layer) =>
          sameId(layer.element.id, selectedElementId)
        )?.element;

  if (
    !selectedElement &&
    selectedElementId !== null &&
    composition.mode === 'TEMPORAL'
  ) {
    const globalLayer = findGlobalVisualLayer(composition, selectedElementId);

    if (globalLayer) {
      const scene = resolveGlobalLayerScene(
        composition,
        globalLayer.layer,
        activeContainer.id
      );

      return {
        ...state,
        composition,
        activeContainerId: scene.id,
        selectedElementId: globalLayer.layer.element.id
      };
    }
  }

  return {
    ...state,
    composition,
    activeContainerId: activeContainer.id,
    selectedElementId: selectedElement?.id ?? null
  };
}

export function createEditorState(
  productionId: string,
  composition: CompositionDocument,
  revision: ProductionDraftRevision | null = null
): EditorState {
  const validId = productionDraftSchema.shape.productionId.parse(productionId);

  const validComposition = compositionDocumentSchema.parse(composition);

  const validRevision =
    revision === null ? null : productionDraftRevisionSchema.parse(revision);

  return {
    productionId: validId,
    composition: validComposition,
    savedComposition:
      validRevision === null
        ? null
        : compositionDocumentSchema.parse(validComposition),
    revision: validRevision,
    activeContainerId: getContainers(validComposition)[0].id,
    selectedElementId: null
  };
}

/**
 * Normalizes legacy temporal visual layers before a draft
 * enters an editing session.
 *
 * The original persisted draft is never modified.
 * Static and already normalized drafts are returned unchanged.
 */
export function normalizeDraftVisualTracks(
  draft: ProductionDraft,
  createTrackId: () => string
): ProductionDraft {
  let composition = draft.composition;

  if (
    composition.mode === 'TEMPORAL' &&
    composition.scenes.some((scene) => scene.layers.length > 0)
  ) {
    const result = convertSceneLayersToGlobalTracks(composition, createTrackId);

    if (!result.ok) {
      throw new Error(result.message);
    }

    composition = result.composition;
  }

  composition = removeEmptyVisualTracks(composition);

  return composition === draft.composition ? draft : { ...draft, composition };
}

export function createEditorStateFromDraft(
  input: ProductionDraft
): EditorState {
  const draft = productionDraftSchema.parse(input);

  return createEditorState(
    draft.productionId,
    draft.composition,
    draft.revision
  );
}

export function hasUnsavedChanges(state: EditorState): boolean {
  return (
    state.savedComposition === null ||
    !sameComposition(state.composition, state.savedComposition)
  );
}

export function getActiveContainer(state: EditorState): EditorContainer {
  const containers = getContainers(state.composition);

  return (
    containers.find((container) =>
      sameId(container.id, state.activeContainerId)
    ) ?? containers[0]
  );
}

/**
 * Returns the editable visual layers intersecting the active
 * scene, in back-to-front stacking order.
 *
 * This is an editor projection, not a frame-accurate
 * playback representation.
 */
export function getActiveVisualLayers(
  state: EditorState
): readonly { element: CompositionTemporalElement }[] {
  const activeContainer = getActiveContainer(state);

  const composition = state.composition;

  if (composition.mode === 'STATIC') {
    return activeContainer.layers;
  }

  let sceneStartMs = 0;

  for (const scene of composition.scenes) {
    if (sameId(scene.id, activeContainer.id)) {
      const sceneEndMs = sceneStartMs + scene.durationMs;

      const globalLayers = composition.tracks.flatMap((track) =>
        track.type === 'OVERLAY' && track.enabled
          ? track.items.filter(
              (layer) =>
                layer.startMs < sceneEndMs &&
                layer.startMs + layer.durationMs > sceneStartMs
            )
          : []
      );

      return [...scene.layers, ...globalLayers];
    }

    sceneStartMs += scene.durationMs;
  }

  return activeContainer.layers;
}

function getActiveGlobalVisualLayer(
  state: EditorState,
  elementId: string
): GlobalVisualLayerLocation | null {
  const location = findGlobalVisualLayer(state.composition, elementId);

  if (
    !location ||
    !getActiveVisualLayers(state).some((layer) =>
      sameId(layer.element.id, elementId)
    )
  ) {
    return null;
  }

  return location;
}

/**
 * Reorders a global visual element without modifying its
 * temporal interval, geometry or visual properties.
 *
 * Shared tracks are split only when necessary to preserve
 * the requested stacking order of individual elements.
 */
function moveGlobalVisualLayer(
  state: EditorState,
  source: GlobalVisualLayerLocation,
  target: GlobalVisualLayerLocation,
  newTrackId?: string,
  newSplitTrackId?: string
): EditorState {
  const current = state.composition;

  if (
    current.mode !== 'TEMPORAL' ||
    source.layer.element.locked ||
    sameId(source.layer.element.id, target.layer.element.id)
  ) {
    return state;
  }

  const sourceTrackIndex = current.tracks.findIndex((track) =>
    sameId(track.id, source.trackId)
  );

  const targetTrackIndex = current.tracks.findIndex((track) =>
    sameId(track.id, target.trackId)
  );

  const sourceTrack = current.tracks[sourceTrackIndex];
  const targetTrack = current.tracks[targetTrackIndex];

  if (
    sourceTrack?.type !== 'OVERLAY' ||
    targetTrack?.type !== 'OVERLAY' ||
    !sourceTrack.enabled ||
    !targetTrack.enabled
  ) {
    return state;
  }

  const sourceIndex = sourceTrack.items.findIndex((item) =>
    sameId(item.element.id, source.layer.element.id)
  );

  const targetIndex = targetTrack.items.findIndex((item) =>
    sameId(item.element.id, target.layer.element.id)
  );

  if (sourceIndex === -1 || targetIndex === -1) {
    return state;
  }

  let tracks: CompositionTrack[];

  if (sourceTrackIndex === targetTrackIndex) {
    tracks = current.tracks.map((track, index) =>
      index === sourceTrackIndex
        ? {
            ...sourceTrack,
            items: moveItem(sourceTrack.items, sourceIndex, targetIndex)
          }
        : track
    );
  } else {
    const movingForward = sourceTrackIndex < targetTrackIndex;

    const sharedSource = sourceTrack.items.length > 1;

    if (sharedSource && !newTrackId) {
      return state;
    }

    const movingTrack = {
      ...sourceTrack,
      id: sharedSource ? newTrackId! : sourceTrack.id,
      items: [source.layer]
    };

    tracks = current.tracks.flatMap((track, index): CompositionTrack[] => {
      if (index !== sourceTrackIndex) {
        return [track];
      }

      if (!sharedSource) {
        return [];
      }

      return [
        {
          ...sourceTrack,
          items: sourceTrack.items.filter(
            (_, itemIndex) => itemIndex !== sourceIndex
          )
        }
      ];
    });

    const destination = tracks.findIndex((track) =>
      sameId(track.id, target.trackId)
    );

    const activeIds = new Set(
      getActiveVisualLayers(state).map((layer) => layer.element.id)
    );

    const cut = movingForward ? targetIndex + 1 : targetIndex;

    const before = targetTrack.items.slice(0, cut);
    const after = targetTrack.items.slice(cut);

    const needsSplit = (movingForward ? after : before).some((item) =>
      activeIds.has(item.element.id)
    );

    if (needsSplit) {
      if (!newSplitTrackId) {
        return state;
      }

      tracks.splice(
        destination,
        1,
        {
          ...targetTrack,
          id: movingForward ? targetTrack.id : newSplitTrackId,
          items: before
        },
        movingTrack,
        {
          ...targetTrack,
          id: movingForward ? newSplitTrackId : targetTrack.id,
          items: after
        }
      );
    } else {
      tracks.splice(destination + (movingForward ? 1 : 0), 0, movingTrack);
    }
  }

  const result = compositionDocumentSchema.safeParse({
    ...current,
    tracks
  });

  return result.success ? reconcileSelection(state, result.data) : state;
}

export function getSelectedElement(
  state: EditorState
): CompositionTemporalElement | null {
  const selectedElementId = state.selectedElementId;

  if (selectedElementId === null) {
    return null;
  }

  const localElement = getActiveContainer(state).layers.find((layer) =>
    sameId(layer.element.id, selectedElementId)
  )?.element;

  if (localElement) {
    return localElement;
  }

  return (
    findGlobalVisualLayer(state.composition, selectedElementId)?.layer
      .element ?? null
  );
}

function appendElement(
  state: EditorState,
  element: CompositionTemporalElement,
  newTrackId?: string,
  resources: CompositionResourceReference[] = state.composition.resources,
  maxDurationMs: number | null = null
): EditorState {
  const current = state.composition;
  const activeContainer = getActiveContainer(state);

  let candidate: CompositionDocument;

  if (current.mode === 'STATIC') {
    if (element.type === 'VIDEO') {
      return state;
    }

    candidate = {
      ...current,
      resources,
      pages: current.pages.map((page) =>
        sameId(page.id, activeContainer.id)
          ? {
              ...page,
              layers: [...page.layers, { element }]
            }
          : page
      )
    };
  } else {
    if (!newTrackId) {
      return state;
    }

    const sceneIndex = current.scenes.findIndex((scene) =>
      sameId(scene.id, activeContainer.id)
    );

    if (sceneIndex === -1) {
      return state;
    }

    const scene = current.scenes[sceneIndex];

    const startMs = current.scenes
      .slice(0, sceneIndex)
      .reduce((total, previous) => total + previous.durationMs, 0);

    const durationMs = Math.min(
      scene.durationMs,
      maxDurationMs ?? scene.durationMs
    );

    const layer: CompositionTemporalLayer = {
      element,
      startMs,
      durationMs
    };

    const endMs = startMs + durationMs;

    // Reuse the topmost visual track when possible,
    // preserving the insertion's frontmost stacking order.
    const topTrack = [...current.tracks]
      .reverse()
      .find((track) => track.type === 'OVERLAY');

    const canReuse =
      topTrack &&
      topTrack.enabled &&
      topTrack.items.every(
        (item) =>
          item.startMs + item.durationMs <= startMs || item.startMs >= endMs
      );

    candidate = {
      ...current,
      resources,
      tracks: canReuse
        ? current.tracks.map((track) =>
            track.type === 'OVERLAY' && sameId(track.id, topTrack.id)
              ? {
                  ...track,
                  items: [...track.items, layer]
                }
              : track
          )
        : [
            ...current.tracks,
            {
              id: newTrackId,
              name: 'Pista visual',
              enabled: true,
              type: 'OVERLAY',
              items: [layer]
            }
          ]
    };
  }

  const result = compositionDocumentSchema.safeParse(candidate);

  if (!result.success) {
    return state;
  }

  return reconcileSelection(
    {
      ...state,
      selectedElementId: element.id
    },
    result.data
  );
}

export function editorReducer(
  state: EditorState,
  action: EditorAction
): EditorState {
  switch (action.type) {
    case 'duplicate-layer': {
      const current = state.composition;

      const activeContainer = getActiveContainer(state);

      if (!sameId(activeContainer.id, action.containerId)) {
        return state;
      }

      const sourceIndex = activeContainer.layers.findIndex((layer) =>
        sameId(layer.element.id, action.elementId)
      );

      const globalLayer = getActiveGlobalVisualLayer(state, action.elementId);

      const source = globalLayer?.layer ?? activeContainer.layers[sourceIndex];

      if (!source || source.element.locked) {
        return state;
      }

      const element = source.element;

      const name = getDuplicateElementName(
        element.name,
        getActiveVisualLayers(state).map((layer) => layer.element.name)
      );

      const ellipse =
        element.type === 'SHAPE' && element.properties.shape === 'ELLIPSE';

      const position = getElementDragPosition(
        element.transform,
        current.canvas,
        {
          x: DUPLICATE_ELEMENT_OFFSET,
          y: DUPLICATE_ELEMENT_OFFSET
        },
        ellipse
      );

      if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
        return state;
      }

      if (globalLayer && current.mode === 'TEMPORAL') {
        if (!action.newTrackId) {
          return state;
        }

        const trackIndex = current.tracks.findIndex((track) =>
          sameId(track.id, globalLayer.trackId)
        );

        const copy = duplicateLayer(
          [globalLayer.layer],
          0,
          action.newElementId,
          name,
          position
        )[1];

        const result = compositionDocumentSchema.safeParse({
          ...current,
          tracks: [
            ...current.tracks.slice(0, trackIndex + 1),
            {
              id: action.newTrackId,
              name: 'Pista visual',
              type: 'OVERLAY',
              enabled: true,
              items: [copy]
            },
            ...current.tracks.slice(trackIndex + 1)
          ]
        });

        if (!result.success) {
          return state;
        }

        return reconcileSelection(
          {
            ...state,
            selectedElementId: action.newElementId
          },
          result.data
        );
      }

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: current.pages.map((page) =>
                sameId(page.id, activeContainer.id)
                  ? {
                      ...page,
                      layers: duplicateLayer(
                        page.layers,
                        sourceIndex,
                        action.newElementId,
                        name,
                        position
                      )
                    }
                  : page
              )
            }
          : {
              ...current,
              scenes: current.scenes.map((scene) =>
                sameId(scene.id, activeContainer.id)
                  ? {
                      ...scene,
                      layers: duplicateLayer(
                        scene.layers,
                        sourceIndex,
                        action.newElementId,
                        name,
                        position
                      )
                    }
                  : scene
              )
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(
        {
          ...state,
          selectedElementId: action.newElementId
        },
        result.data
      );
    }

    case 'delete-layer': {
      const current = state.composition;
      const activeContainer = getActiveContainer(state);

      if (!sameId(activeContainer.id, action.containerId)) {
        return state;
      }

      const globalLayer = getActiveGlobalVisualLayer(state, action.elementId);

      if (globalLayer && current.mode === 'TEMPORAL') {
        if (globalLayer.layer.element.locked) {
          return state;
        }

        const result = compositionDocumentSchema.safeParse({
          ...current,
          tracks: current.tracks.map((track) =>
            track.type === 'OVERLAY' && sameId(track.id, globalLayer.trackId)
              ? {
                  ...track,
                  items: track.items.filter(
                    (item) => !sameId(item.element.id, action.elementId)
                  )
                }
              : track
          )
        });

        return result.success
          ? reconcileSelection(state, removeEmptyVisualTracks(result.data))
          : state;
      }

      const element = activeContainer.layers.find((layer) =>
        sameId(layer.element.id, action.elementId)
      )?.element;

      if (!element || element.locked) {
        return state;
      }

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: current.pages.map((page) =>
                sameId(page.id, activeContainer.id)
                  ? {
                      ...page,
                      layers: page.layers.filter(
                        (layer) => !sameId(layer.element.id, element.id)
                      )
                    }
                  : page
              )
            }
          : {
              ...current,
              scenes: current.scenes.map((scene) =>
                sameId(scene.id, activeContainer.id)
                  ? {
                      ...scene,
                      layers: scene.layers.filter(
                        (layer) => !sameId(layer.element.id, element.id)
                      )
                    }
                  : scene
              )
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(state, result.data);
    }

    case 'move-layer': {
      const current = state.composition;

      const activeContainer = getActiveContainer(state);

      if (!sameId(activeContainer.id, action.containerId)) {
        return state;
      }

      const globalSource = getActiveGlobalVisualLayer(state, action.elementId);

      const globalTarget = getActiveGlobalVisualLayer(
        state,
        action.targetElementId
      );

      if (globalSource || globalTarget) {
        if (!globalSource || !globalTarget) {
          return state;
        }

        return moveGlobalVisualLayer(
          state,
          globalSource,
          globalTarget,
          action.newTrackId,
          action.newSplitTrackId
        );
      }

      const fromIndex = activeContainer.layers.findIndex((layer) =>
        sameId(layer.element.id, action.elementId)
      );

      const toIndex = activeContainer.layers.findIndex((layer) =>
        sameId(layer.element.id, action.targetElementId)
      );

      if (
        fromIndex === -1 ||
        toIndex === -1 ||
        fromIndex === toIndex ||
        activeContainer.layers[fromIndex].element.locked
      ) {
        return state;
      }

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: current.pages.map((page) =>
                sameId(page.id, activeContainer.id)
                  ? {
                      ...page,
                      layers: moveItem(page.layers, fromIndex, toIndex)
                    }
                  : page
              )
            }
          : {
              ...current,
              scenes: current.scenes.map((scene) =>
                sameId(scene.id, activeContainer.id)
                  ? {
                      ...scene,
                      layers: moveItem(scene.layers, fromIndex, toIndex)
                    }
                  : scene
              )
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(state, result.data);
    }

    case 'update-element': {
      const current = state.composition;
      const activeContainer = getActiveContainer(state);

      if (!sameId(activeContainer.id, action.containerId)) {
        return state;
      }

      const globalLayer = getActiveGlobalVisualLayer(state, action.elementId);

      if (globalLayer && current.mode === 'TEMPORAL') {
        const updatedElement = applyElementUpdate(
          globalLayer.layer.element,
          action.changes
        );

        if (!updatedElement) {
          return state;
        }

        const result = compositionDocumentSchema.safeParse({
          ...current,
          tracks: current.tracks.map((track) =>
            track.type === 'OVERLAY' && sameId(track.id, globalLayer.trackId)
              ? {
                  ...track,
                  items: track.items.map((item) =>
                    sameId(item.element.id, action.elementId)
                      ? {
                          ...item,
                          element: updatedElement
                        }
                      : item
                  )
                }
              : track
          )
        });

        if (!result.success || sameComposition(current, result.data)) {
          return state;
        }

        return reconcileSelection(state, result.data);
      }

      const element = activeContainer.layers.find((layer) =>
        sameId(layer.element.id, action.elementId)
      )?.element;

      if (!element) {
        return state;
      }

      const updatedElement = applyElementUpdate(element, action.changes);

      if (!updatedElement) {
        return state;
      }

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: current.pages.map((page) =>
                sameId(page.id, activeContainer.id)
                  ? {
                      ...page,
                      layers: page.layers.map((layer) =>
                        sameId(layer.element.id, element.id)
                          ? {
                              ...layer,
                              element: updatedElement
                            }
                          : layer
                      )
                    }
                  : page
              )
            }
          : {
              ...current,
              scenes: current.scenes.map((scene) =>
                sameId(scene.id, activeContainer.id)
                  ? {
                      ...scene,
                      layers: scene.layers.map((layer) =>
                        sameId(layer.element.id, element.id)
                          ? {
                              ...layer,
                              element: updatedElement
                            }
                          : layer
                      )
                    }
                  : scene
              )
            }
      );

      if (!result.success || sameComposition(current, result.data)) {
        return state;
      }

      return reconcileSelection(state, result.data);
    }

    case 'add-element': {
      const element = createInitialElement(
        state.composition.canvas,
        action.kind,
        action.elementId,
        getActiveVisualLayers(state).map((layer) => layer.element.name)
      );

      if (element.type === 'TEXT' && action.textSize) {
        const { width, height } = action.textSize;

        return appendElement(
          state,
          {
            ...element,
            transform: {
              ...element.transform,
              width,
              height,
              x: (state.composition.canvas.width - width) / 2,
              y: (state.composition.canvas.height - height) / 2
            }
          },
          action.newTrackId
        );
      }

      return appendElement(state, element, action.newTrackId);
    }

    case 'add-media-element': {
      const asset = mediaAssetSchema.safeParse(action.asset);

      if (
        !asset.success ||
        !canInsertMediaAsset(
          asset.data,
          state.composition.mode,
          action.projectId,
          state.productionId
        )
      ) {
        return state;
      }

      const insertion = createMediaInsertion(
        state.composition,
        asset.data,
        action.elementId,
        action.resourceId,
        getActiveVisualLayers(state).map((layer) => layer.element.name),
        action.point
      );

      if (!insertion) {
        return state;
      }

      return appendElement(
        state,
        insertion.element,
        action.newTrackId,
        insertion.resources,
        insertion.maxDurationMs
      );
    }

    case 'add-container': {
      if (!canAddContainer(state.composition)) {
        return state;
      }

      const current = state.composition;

      const container = {
        id: action.containerId,
        name: getNextContainerName(current),
        layers: []
      };

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: [...current.pages, container]
            }
          : {
              ...current,
              scenes: [
                ...current.scenes,
                {
                  ...container,
                  durationMs: DEFAULT_SCENE_DURATION_MS
                }
              ]
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(
        {
          ...state,
          activeContainerId: action.containerId,
          selectedElementId: null
        },
        result.data
      );
    }

    case 'duplicate-container': {
      const current = state.composition;

      if (!canDuplicateContainer(current, action.containerId)) {
        return state;
      }

      const containers = getContainers(current);

      const index = containers.findIndex((container) =>
        sameId(container.id, action.containerId)
      );

      const source = containers[index];

      if (!source || source.layers.length !== action.newElementIds.length) {
        return state;
      }

      const name = getNextContainerName(current);

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: [
                ...current.pages.slice(0, index + 1),
                {
                  ...current.pages[index],
                  id: action.newContainerId,
                  name,
                  layers: current.pages[index].layers.map(
                    (layer, layerIndex) => ({
                      ...layer,
                      element: {
                        ...layer.element,
                        id: action.newElementIds[layerIndex]
                      }
                    })
                  )
                },
                ...current.pages.slice(index + 1)
              ]
            }
          : {
              ...current,
              scenes: [
                ...current.scenes.slice(0, index + 1),
                {
                  ...current.scenes[index],
                  id: action.newContainerId,
                  name,
                  layers: current.scenes[index].layers.map(
                    (layer, layerIndex) => ({
                      ...layer,
                      element: {
                        ...layer.element,
                        id: action.newElementIds[layerIndex]
                      }
                    })
                  )
                },
                ...current.scenes.slice(index + 1)
              ]
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(
        {
          ...state,
          activeContainerId: action.newContainerId,
          selectedElementId: null
        },
        result.data
      );
    }

    case 'delete-container': {
      const current = state.composition;

      if (!canDeleteContainer(current, action.containerId)) {
        return state;
      }

      const index = getContainers(current).findIndex((container) =>
        sameId(container.id, action.containerId)
      );

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: current.pages.filter(
                (page) => !sameId(page.id, action.containerId)
              )
            }
          : {
              ...current,
              scenes: current.scenes.filter(
                (scene) => !sameId(scene.id, action.containerId)
              )
            }
      );

      if (!result.success) {
        return state;
      }

      if (!sameId(state.activeContainerId, action.containerId)) {
        return reconcileSelection(state, result.data);
      }

      const remaining = getContainers(result.data);

      const nextContainer = remaining[Math.min(index, remaining.length - 1)];

      return reconcileSelection(
        {
          ...state,
          activeContainerId: nextContainer.id,
          selectedElementId: null
        },
        result.data
      );
    }

    case 'move-container': {
      const current = state.composition;

      if (
        !canMoveContainer(current, action.containerId, action.targetContainerId)
      ) {
        return state;
      }

      const containers = getContainers(current);

      const fromIndex = containers.findIndex((container) =>
        sameId(container.id, action.containerId)
      );

      const toIndex = containers.findIndex((container) =>
        sameId(container.id, action.targetContainerId)
      );

      const result = compositionDocumentSchema.safeParse(
        current.mode === 'STATIC'
          ? {
              ...current,
              pages: moveItem(current.pages, fromIndex, toIndex)
            }
          : {
              ...current,
              scenes: moveItem(current.scenes, fromIndex, toIndex)
            }
      );

      if (!result.success) {
        return state;
      }

      return reconcileSelection(state, result.data);
    }

    case 'replace-composition': {
      const composition = compositionDocumentSchema.parse(action.composition);

      ensureCompatibleComposition(state.composition, composition);

      if (sameComposition(state.composition, composition)) {
        return state;
      }

      return reconcileSelection(state, composition);
    }

    case 'select-container': {
      const container = getContainers(state.composition).find((candidate) =>
        sameId(candidate.id, action.containerId)
      );

      if (!container || sameId(container.id, state.activeContainerId)) {
        return state;
      }

      return {
        ...state,
        activeContainerId: container.id,
        selectedElementId: null
      };
    }

    case 'select-element': {
      const elementId = action.elementId;

      if (elementId === null) {
        if (state.selectedElementId === null) {
          return state;
        }

        return {
          ...state,
          selectedElementId: null
        };
      }

      const element = getActiveContainer(state).layers.find((layer) =>
        sameId(layer.element.id, elementId)
      )?.element;

      if (element) {
        if (element.id === state.selectedElementId) {
          return state;
        }

        return {
          ...state,
          selectedElementId: element.id
        };
      }

      if (state.composition.mode !== 'TEMPORAL') {
        return state;
      }

      const globalLayer = findGlobalVisualLayer(state.composition, elementId);

      if (!globalLayer) {
        return state;
      }

      const scene = resolveGlobalLayerScene(
        state.composition,
        globalLayer.layer,
        state.activeContainerId
      );

      if (
        scene.id === state.activeContainerId &&
        globalLayer.layer.element.id === state.selectedElementId
      ) {
        return state;
      }

      return {
        ...state,
        activeContainerId: scene.id,
        selectedElementId: globalLayer.layer.element.id
      };
    }

    case 'confirm-save': {
      if (
        !sameId(state.productionId, action.draft.productionId) ||
        state.revision !== action.expectedRevision
      ) {
        return state;
      }

      const draft = productionDraftSchema.parse(action.draft);

      const expectedNextRevision = (state.revision ?? 0) + 1;

      if (draft.revision !== expectedNextRevision) {
        throw new Error('Unexpected confirmed draft revision');
      }

      ensureCompatibleComposition(state.composition, draft.composition);

      const submittedComposition = compositionDocumentSchema.parse(
        action.submittedComposition
      );

      ensureCompatibleComposition(state.composition, submittedComposition);

      const currentComposition = sameComposition(
        state.composition,
        submittedComposition
      )
        ? compositionDocumentSchema.parse(draft.composition)
        : state.composition;

      return reconcileSelection(
        {
          ...state,
          revision: draft.revision,
          savedComposition: compositionDocumentSchema.parse(draft.composition)
        },
        currentComposition
      );
    }

    case 'resolve-revision': {
      const draft = productionDraftSchema.parse(action.draft);

      if (
        !sameId(state.productionId, draft.productionId) ||
        state.composition.contentType !== draft.composition.contentType ||
        draft.revision <= (state.revision ?? 0)
      ) {
        return state;
      }

      return reconcileSelection(
        {
          ...state,
          revision: draft.revision,
          savedComposition: compositionDocumentSchema.parse(draft.composition)
        },
        action.strategy === 'server'
          ? compositionDocumentSchema.parse(draft.composition)
          : state.composition
      );
    }

    case 'discard-changes': {
      if (state.savedComposition === null || !hasUnsavedChanges(state)) {
        return state;
      }

      return reconcileSelection(
        state,
        compositionDocumentSchema.parse(state.savedComposition)
      );
    }
  }
}
