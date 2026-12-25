import type { AudioClipEditHandler } from './editor-timeline-audio';

import {
  removeCompositionTrack,
  updateCompositionTrack,
  type TrackManagementChange
} from '../editor-track-management';

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode
} from 'react';
import {
  clearSafeAreaPolicyOverrides,
  compositionCanvasSchema,
  compositionSafeAreaSchema,
  evaluateCompositionFrame,
  type CompositionSafeArea,
  type CompositionTransform,
  type MediaAsset
} from '@kinetik/contracts';
import {
  CheckCircle2,
  CircleAlert,
  CircleX,
  Eye,
  EyeOff,
  Info,
  Ruler,
  LoaderCircle,
  Lock,
  Magnet,
  Save
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { NotificationToast } from '@/components/ui/notification-toast';

import {
  EditorQueryNotifications,
  type EditorQueryFailure
} from './editor-query-notifications';

import {
  useMediaAssets,
  useProductionResources,
  useRemoveProductionResource
} from '@/features/resources/hooks/use-resources';

import { getResourceErrorMessage } from '@/features/resources/resource-presentation';

import {
  canAddContainer,
  canDeleteContainer,
  canDuplicateContainer,
  canMoveContainer,
  getActiveContainer,
  getActiveVisualLayers,
  findGlobalVisualLayer,
  getSelectedElement,
  hasUnsavedChanges,
  type EditorAction,
  type EditorState
} from '@/features/productions/editor-state';

import {
  createInitialElement,
  type InitialElementKind
} from '@/features/productions/create-initial-element';

import {
  canInsertMediaAsset,
  type MediaInsertionPoint
} from '@/features/productions/create-media-insertion';

import {
  applyElementUpdate,
  type ElementUpdate
} from '../editor-element-update';

import { EditorCanvas } from './editor-canvas';
import { EditorFullscreenPreview } from './editor-fullscreen-preview';
import { useCompositionPlayback } from './use-composition-playback';
import { useCompositionAudioPlayback } from './use-composition-audio-playback';
import { CompositionVideoAudioContext } from './composition-video-audio';

import { createCompositionVideoPlaybackTargets } from './composition-video-playback';
import { EditorSafeAreaMenu } from './editor-safe-area-menu';
import { constrainSafeAreaTransform } from './editor-safe-area-transform';

import { useActiveEditorFonts } from './fonts/editor-font-loading';

import { getElementDragPosition } from './editor-element-drag';

import {
  hasTextLayoutChanged,
  measureInitialTextSize,
  measureTextLayout,
  usesNaturalTextWidth
} from './editor-text-layout';
import { EditorLayersPanel } from './editor-layers-panel';
import { EditorPropertiesPanel } from './editor-properties-panel';
import { EditorResourcePanel } from './editor-resource-panel';
import { EditorResourceLibrary } from './editor-resource-library';
import { EditorResourceImport } from './editor-resource-import';

import { EditorStructurePanel } from './editor-structure-panel';

import { updateSceneDuration } from '../editor-scene-duration';

import {
  canInsertAudioAsset,
  prepareNarrationPlacement,
  planNarrationPauses,
  insertLinkedNarration,
  insertAudioClip,
  relocateAudioClip,
  trimAudioClip,
  setAudioClipInterval,
  setAudioClipGain,
  removeAudioClip,
  type AudioClipDestination
} from '../editor-audio-tracks';

import {
  getGlobalTimeMs,
  getSceneTimeRanges,
  getTotalDurationMs
} from '../editor-time';

import {
  moveGlobalLayer,
  relocateGlobalLayer,
  trimGlobalLayer,
  setGlobalLayerInterval,
  updateSceneLayerTiming,
  type TimelineLayerChange
} from '../editor-layer-timing';

const STRUCTURE_HEIGHT_KEY = 'kinetik.editor.structureHeight.v1';
const TIMELINE_COLLAPSED_KEY = 'kinetik.editor.timelineCollapsed.v1';

const GUIDES_VISIBILITY_KEY = 'kinetik.editor.guidesVisible.v1';
const SAFE_AREA_SHADING_KEY = 'kinetik.editor.safeAreaShading.v1';
const RULERS_VISIBILITY_KEY = 'kinetik.editor.rulersVisible.v1';
const SNAPPING_ENABLED_KEY = 'kinetik.editor.snappingEnabled.v1';

function readVisualPreference(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeVisualPreference(key: string, visible: boolean) {
  try {
    localStorage.setItem(key, String(visible));
  } catch {
    // Visual controls remain available without local storage.
  }
}

const MIN_STRUCTURE_HEIGHT = 144;
const MAX_STRUCTURE_HEIGHT = 360;
const STRUCTURE_RESIZE_STEP = 16;

const KEYBOARD_MOVE_STEP = 1;
const KEYBOARD_FAST_MOVE_STEP = 10;
const KEYBOARD_POSITION_EPSILON = 0.000001;

function clampStructureHeight(height: number, max: number) {
  return Math.min(max, Math.max(MIN_STRUCTURE_HEIGHT, Math.round(height)));
}

function getDefaultStructureHeight(isTemporal: boolean) {
  return isTemporal ? 196 : 160;
}

function readStructureHeight(): number | null {
  try {
    const stored = localStorage.getItem(STRUCTURE_HEIGHT_KEY);

    if (stored === null) {
      return null;
    }

    const height = Number(stored);

    if (!Number.isFinite(height) || height < MIN_STRUCTURE_HEIGHT) {
      return null;
    }

    return clampStructureHeight(height, MAX_STRUCTURE_HEIGHT);
  } catch {
    return null;
  }
}

interface EditorWorkspaceProps {
  queryFailures?: readonly EditorQueryFailure[];
  identity?: ReactNode;
  state: EditorState;
  projectId: string;
  canEdit: boolean;
  dispatch: Dispatch<EditorAction>;
  save?: {
    pending: boolean;
    blocked: boolean;
    error: string | null;
    onSave: () => void;
  };
}

export function EditorWorkspace({
  queryFailures = [],
  identity,
  state,
  projectId,
  canEdit,
  dispatch,
  save
}: EditorWorkspaceProps) {
  const [temporalFrameActive, setTemporalFrameActive] = useState(false);
  const [temporalSelectionOverride, setTemporalSelectionOverride] =
    useState(false);

  const fullscreenTargetRef = useRef<HTMLDivElement>(null);
  const fullscreenTriggerRef = useRef<HTMLElement | null>(null);

  const [fullscreenActive, setFullscreenActive] = useState(false);

  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  useEffect(() => {
    function synchronizeFullscreen() {
      const target = fullscreenTargetRef.current;

      setFullscreenActive(
        target !== null && document.fullscreenElement === target
      );
    }

    document.addEventListener('fullscreenchange', synchronizeFullscreen);

    return () => {
      document.removeEventListener('fullscreenchange', synchronizeFullscreen);
    };
  }, []);

  useEffect(() => {
    if (!fullscreenActive) {
      fullscreenTriggerRef.current?.focus();
      fullscreenTriggerRef.current = null;
    }
  }, [fullscreenActive]);

  const resources = useMediaAssets({
    projectId,
    productionId: state.productionId
  });

  const assets = resources.data ?? [];

  const resourceSelection = useProductionResources(state.productionId);

  const removal = useRemoveProductionResource(state.productionId);

  const selectedAssetIds = new Set(
    (resourceSelection.data?.assetIds ?? []).map((id) => id.toLowerCase())
  );

  const selectedAssets = assets.filter((asset) =>
    selectedAssetIds.has(asset.id.toLowerCase())
  );

  const [geometryPreview, setGeometryPreview] = useState<{
    elementId: string;
    transform: CompositionTransform;
  } | null>(null);

  const failures = [...queryFailures];

  if (resources.isError || resourceSelection.isError) {
    failures.push({
      id: 'resources',
      label: 'recursos',
      message: resources.isError
        ? 'No se pudieron actualizar los recursos.'
        : 'No se pudieron recuperar los recursos del contenido.',
      retrying: resources.isFetching || resourceSelection.isFetching,
      onRetry: () => {
        if (resources.isError) {
          void resources.refetch();
        }

        if (resourceSelection.isError) {
          void resourceSelection.refetch();
        }
      }
    });
  }

  const { composition, revision } = state;

  const isTemporal = composition.mode === 'TEMPORAL';

  const [timelineCollapsed, setTimelineCollapsed] = useState(() =>
    readVisualPreference(TIMELINE_COLLAPSED_KEY)
  );

  const isTimelineCollapsed = isTemporal && timelineCollapsed;

  const playback = useCompositionPlayback(
    composition.mode === 'TEMPORAL' ? getTotalDurationMs(composition.scenes) : 0
  );

  const canRemoveResources =
    canEdit &&
    !playback.isPlaying &&
    !fullscreenActive &&
    !resources.isError &&
    !resourceSelection.isError &&
    !resourceSelection.isPending &&
    !removal.isPending;

  const [audioSelection, setAudioSelection] = useState<string | null>(null);

  const selectedAudioClipId =
    audioSelection &&
    !state.selectedElementId &&
    composition.mode === 'TEMPORAL' &&
    composition.tracks.some(
      (track) =>
        track.type === 'AUDIO' &&
        track.enabled &&
        track.items.some((clip) => clip.id === audioSelection)
    )
      ? audioSelection
      : null;

  if (audioSelection && !selectedAudioClipId) {
    setAudioSelection(null);
  }

  const [canvasZoom, setCanvasZoom] = useState(100);

  const [safeAreaGuidesVisible, setSafeAreaGuidesVisible] = useState(() =>
    readVisualPreference(GUIDES_VISIBILITY_KEY)
  );

  const [safeAreaShadingEnabled, setSafeAreaShadingEnabled] = useState(() =>
    readVisualPreference(SAFE_AREA_SHADING_KEY)
  );

  const [rulersVisible, setRulersVisible] = useState(() =>
    readVisualPreference(RULERS_VISIBILITY_KEY)
  );

  const [snappingEnabled, setSnappingEnabled] = useState(() =>
    readVisualPreference(SNAPPING_ENABLED_KEY)
  );

  function toggleSnapping() {
    const enabled = !snappingEnabled;

    setSnappingEnabled(enabled);
    writeVisualPreference(SNAPPING_ENABLED_KEY, enabled);
  }

  function toggleGuidesVisibility() {
    const visible = !safeAreaGuidesVisible;

    setSafeAreaGuidesVisible(visible);
    writeVisualPreference(GUIDES_VISIBILITY_KEY, visible);
  }

  function changeSafeAreaShading(enabled: boolean) {
    setSafeAreaShadingEnabled(enabled);
    writeVisualPreference(SAFE_AREA_SHADING_KEY, enabled);

    if (enabled && !safeAreaGuidesVisible) {
      setSafeAreaGuidesVisible(true);
      writeVisualPreference(GUIDES_VISIBILITY_KEY, true);
    }
  }

  function toggleRulersVisibility() {
    const visible = !rulersVisible;

    setRulersVisible(visible);
    writeVisualPreference(RULERS_VISIBILITY_KEY, visible);
  }

  const [requestedTimelineZoom, setRequestedTimelineZoom] = useState(100);

  const [previewBackground, setPreviewBackground] = useState<string | null>(
    null
  );

  const [mediaDrag, setMediaDrag] = useState<{
    assetId: string;
    containerId: string;
  } | null>(null);

  const [contextPanel, setContextPanel] = useState<{
    elementId: string;
    kind: 'properties' | 'position';
  } | null>(null);

  const workspaceRef = useRef<HTMLDivElement>(null);

  const [preferredHeight, setPreferredHeight] = useState<number | null>(
    readStructureHeight
  );

  const [structureBounds, setStructureBounds] = useState(() => ({
    max: MAX_STRUCTURE_HEIGHT,
    defaultHeight: getDefaultStructureHeight(isTemporal)
  }));

  const resizeSession = useRef<{
    pointerId: number;
    startY: number;
    startHeight: number;
  } | null>(null);

  const structureHeight = clampStructureHeight(
    preferredHeight ?? structureBounds.defaultHeight,
    structureBounds.max
  );

  useEffect(() => {
    const workspace = workspaceRef.current;

    if (!workspace) {
      return;
    }

    function updateBounds() {
      const availableHeight = workspace!.clientHeight;

      const max =
        availableHeight > 0
          ? Math.max(
              MIN_STRUCTURE_HEIGHT,
              Math.min(MAX_STRUCTURE_HEIGHT, Math.floor(availableHeight / 2))
            )
          : MAX_STRUCTURE_HEIGHT;

      setStructureBounds({
        max,
        defaultHeight: getDefaultStructureHeight(isTemporal)
      });
    }

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateBounds)
        : null;

    observer?.observe(workspace);

    window.addEventListener('resize', updateBounds);

    return () => {
      observer?.disconnect();

      window.removeEventListener('resize', updateBounds);
    };
  }, [isTemporal]);

  useEffect(() => {
    try {
      if (preferredHeight === null) {
        localStorage.removeItem(STRUCTURE_HEIGHT_KEY);
      } else {
        localStorage.setItem(STRUCTURE_HEIGHT_KEY, String(preferredHeight));
      }
    } catch {
      // El editor funciona incluso sin almacenamiento local.
    }
  }, [preferredHeight]);

  function resizeStructure(height: number) {
    setPreferredHeight(clampStructureHeight(height, structureBounds.max));
  }

  function toggleTimelineVisibility() {
    if (!isTemporal) {
      return;
    }

    const collapsed = !timelineCollapsed;

    resizeSession.current = null;
    setTimelineCollapsed(collapsed);
    writeVisualPreference(TIMELINE_COLLAPSED_KEY, collapsed);
  }

  const activeContainer = getActiveContainer(state);

  const selectedSceneStartMs =
    composition.mode === 'TEMPORAL'
      ? (getGlobalTimeMs(
          getSceneTimeRanges(composition.scenes),
          activeContainer.id,
          0
        ) ?? 0)
      : 0;

  const selectedElement = getSelectedElement(state);

  const activeContextPanel =
    contextPanel?.elementId === selectedElement?.id ? contextPanel : null;

  const propertiesOpen = activeContextPanel?.kind === 'properties';

  const positionOpen = activeContextPanel?.kind === 'position';

  const elements = useMemo(
    () => getActiveVisualLayers(state).map((layer) => layer.element),
    [state]
  );

  // El editor y la pantalla completa comparten el fotograma evaluado.
  const evaluatedFrame = useMemo(
    () =>
      temporalFrameActive &&
      composition.mode === 'TEMPORAL' &&
      playback.frameTimeMs !== null
        ? evaluateCompositionFrame(composition, playback.frameTimeMs)
        : null,
    [composition, playback.frameTimeMs, temporalFrameActive]
  );

  const fullscreenFrame = useMemo(
    () =>
      fullscreenActive &&
      !temporalFrameActive &&
      composition.mode === 'TEMPORAL'
        ? evaluateCompositionFrame(composition, selectedSceneStartMs)
        : evaluatedFrame,
    [
      composition,
      evaluatedFrame,
      fullscreenActive,
      selectedSceneStartMs,
      temporalFrameActive
    ]
  );

  const temporalFrame = fullscreenActive ? null : evaluatedFrame;
  const audioPlayback = useCompositionAudioPlayback({
    productionId: state.productionId,
    composition,
    assets,
    frame: playback.positionMs < playback.durationMs ? evaluatedFrame : null,
    isPlaying: playback.isPlaying
  });

  const frameSceneId = temporalFrame?.scene.sceneId;

  const sceneMatchesFrame =
    temporalSelectionOverride ||
    frameSceneId === undefined ||
    activeContainer.id === frameSceneId;

  useEffect(() => {
    if (
      !playback.isPlaying &&
      !temporalSelectionOverride &&
      frameSceneId !== undefined &&
      frameSceneId !== activeContainer.id
    ) {
      dispatch({
        type: 'select-container',
        containerId: frameSceneId
      });
    }
  }, [
    activeContainer.id,
    dispatch,
    frameSceneId,
    playback.isPlaying,
    temporalSelectionOverride
  ]);

  const canvasElements =
    temporalFrame?.layers.map((layer) => layer.element) ?? elements;

  const canvasSubtitles =
    temporalFrame?.subtitles ??
    (!fullscreenActive &&
    !temporalFrameActive &&
    composition.mode === 'TEMPORAL' &&
    composition.tracks.some(
      (track) =>
        track.type === 'SUBTITLE' && track.enabled && track.items.length > 0
    )
      ? (evaluateCompositionFrame(composition, selectedSceneStartMs)
          ?.subtitles ?? [])
      : []);

  const videoPlaybackTargets = createCompositionVideoPlaybackTargets(
    temporalFrame,
    playback.isPlaying
  );

  const activeFonts = useActiveEditorFonts(elements);

  const pendingChanges = useMemo(() => hasUnsavedChanges(state), [state]);

  const canPauseToEdit =
    canEdit &&
    playback.isPlaying &&
    !fullscreenActive &&
    !save?.pending &&
    !activeFonts.pending;

  const canModifyComposition =
    canEdit &&
    !playback.isPlaying &&
    !fullscreenActive &&
    sceneMatchesFrame &&
    !save?.pending &&
    !activeFonts.pending;

  const activeGeometryPreview =
    canModifyComposition &&
    selectedElement &&
    geometryPreview?.elementId === selectedElement.id
      ? geometryPreview.transform
      : null;

  const displayedSelectedElement =
    selectedElement && activeGeometryPreview
      ? {
          ...selectedElement,
          transform: activeGeometryPreview
        }
      : selectedElement;

  const saveStatus = save?.pending
    ? {
        label: 'Guardando cambios...',
        icon: LoaderCircle,
        className: 'text-primary'
      }
    : save?.error
      ? {
          label: 'Error de guardado',
          icon: CircleX,
          className: 'text-destructive'
        }
      : save?.blocked
        ? {
            label: 'Guardado bloqueado',
            icon: Lock,
            className: 'text-warning'
          }
        : pendingChanges
          ? {
              label: 'Cambios sin guardar',
              icon: CircleAlert,
              className: 'text-warning'
            }
          : {
              label: 'Todo guardado',
              icon: CheckCircle2,
              className: 'text-success'
            };

  const SaveStatusIcon = saveStatus.icon;

  const previewComposition =
    previewBackground && canModifyComposition && !selectedElement
      ? {
          ...composition,
          canvas: {
            ...composition.canvas,
            backgroundColor: previewBackground
          }
        }
      : composition;

  function changeBackground(color: string) {
    if (!canModifyComposition) {
      return;
    }

    const result = compositionCanvasSchema.safeParse({
      ...composition.canvas,
      backgroundColor: color
    });

    if (!result.success) {
      return;
    }

    if (
      result.data.backgroundColor.toUpperCase() ===
      composition.canvas.backgroundColor.toUpperCase()
    ) {
      return;
    }

    dispatch({
      type: 'replace-composition',
      composition: {
        ...composition,
        canvas: result.data
      }
    });
  }

  function changeSafeArea(safeArea: CompositionSafeArea) {
    if (!canModifyComposition || activeGeometryPreview) {
      return;
    }

    const result = compositionSafeAreaSchema.safeParse(safeArea);

    if (!result.success) {
      return;
    }

    dispatch({
      type: 'replace-composition',
      composition: {
        ...composition,
        safeArea: result.data
      }
    });
  }

  function resetSafeAreaOverrides() {
    if (!canModifyComposition || activeGeometryPreview) {
      return;
    }

    dispatch({
      type: 'replace-composition',
      composition: clearSafeAreaPolicyOverrides(composition)
    });
  }

  function resizeCanvas(width: number, height: number) {
    if (!canModifyComposition) {
      return;
    }

    dispatch({
      type: 'replace-composition',
      composition: {
        ...composition,
        canvas: {
          ...composition.canvas,
          width,
          height
        }
      }
    });
  }

  function addElement(kind: InitialElementKind) {
    if (!canModifyComposition) {
      return;
    }

    const elementId = crypto.randomUUID();

    const element = createInitialElement(
      composition.canvas,
      kind,
      elementId,
      elements.map((item) => item.name)
    );

    const textSize =
      element.type === 'TEXT'
        ? measureInitialTextSize(element, composition.canvas.width)
        : null;

    dispatch({
      type: 'add-element',
      elementId,
      kind,
      ...(composition.mode === 'TEMPORAL'
        ? { newTrackId: crypto.randomUUID() }
        : {}),
      ...(textSize ? { textSize } : {})
    });
  }

  function removeResource(asset: MediaAsset) {
    if (!canRemoveResources) {
      return;
    }

    removal.mutate(asset.id);
  }

  function getInsertionBlockReason(asset: MediaAsset): string | null {
    if (asset.file.availability !== 'AVAILABLE') {
      return 'No disponible';
    }

    const mediaType = asset.file.metadata.mediaType;

    if (mediaType === 'AUDIO') {
      if (composition.mode === 'STATIC') {
        return 'Audio: solo en contenido temporal';
      }

      const metadata = asset.file.metadata;

      if (
        metadata.mediaType !== 'AUDIO' ||
        typeof metadata.durationMs !== 'number' ||
        !Number.isSafeInteger(metadata.durationMs) ||
        metadata.durationMs <= 0
      ) {
        return 'Duración de audio no disponible';
      }
    }

    if (mediaType === 'VIDEO' && composition.mode === 'STATIC') {
      return 'Solo en contenido temporal';
    }

    if (resources.isError || resourceSelection.isError) {
      return 'Recursos sin actualizar';
    }

    const canInsert =
      mediaType === 'AUDIO'
        ? canInsertAudioAsset(
            asset,
            composition.mode,
            projectId,
            state.productionId
          )
        : canInsertMediaAsset(
            asset,
            composition.mode,
            projectId,
            state.productionId
          );

    if (!canInsert) {
      return 'Fuera del ámbito';
    }

    return canModifyComposition ? null : 'Edición no disponible';
  }

  const draggedAsset = mediaDrag
    ? selectedAssets.find((item) => item.id === mediaDrag.assetId)
    : undefined;

  const draggedAssetId =
    mediaDrag &&
    mediaDrag.containerId === activeContainer.id &&
    draggedAsset &&
    draggedAsset.file.metadata.mediaType !== 'AUDIO' &&
    getInsertionBlockReason(draggedAsset) === null
      ? draggedAsset.id
      : null;

  function startMediaDrag(assetId: string) {
    const asset = selectedAssets.find((item) => item.id === assetId);

    if (
      !asset ||
      asset.file.metadata.mediaType === 'AUDIO' ||
      getInsertionBlockReason(asset) !== null
    ) {
      return;
    }

    setMediaDrag({
      assetId,
      containerId: activeContainer.id
    });
  }

  function endMediaDrag() {
    setMediaDrag(null);
  }

  function dropMediaAsset(assetId: string, point: MediaInsertionPoint) {
    if (assetId !== draggedAssetId) {
      return;
    }

    endMediaDrag();
    addMediaAsset(assetId, point);
  }

  function addMediaAsset(assetId: string, point?: MediaInsertionPoint) {
    const asset = selectedAssets.find((item) => item.id === assetId);

    if (!asset || getInsertionBlockReason(asset) !== null) {
      return;
    }

    if (asset.file.metadata.mediaType === 'AUDIO') {
      if (composition.mode !== 'TEMPORAL' || point || activeGeometryPreview) {
        return;
      }

      const range = getSceneTimeRanges(composition.scenes).find(
        (candidate) => candidate.sceneId === activeContainer.id
      );

      if (!range) {
        return;
      }

      const result = insertAudioClip(composition, {
        asset,
        projectId,
        productionId: state.productionId,
        trackId: crypto.randomUUID(),
        clipId: crypto.randomUUID(),
        resourceId: crypto.randomUUID(),
        purpose: 'MUSIC',
        startMs: range.startMs
      });

      if (result.ok) {
        dispatch({
          type: 'replace-composition',
          composition: result.composition
        });
      }

      return;
    }

    const metadata = asset.file.metadata;

    if (
      temporalFrameActive &&
      isTemporal &&
      metadata.mediaType === 'VIDEO' &&
      typeof metadata.durationMs === 'number' &&
      playback.frameTimeMs !== null &&
      playback.frameTimeMs >= selectedSceneStartMs + metadata.durationMs
    ) {
      playback.seek(selectedSceneStartMs);
    }

    dispatch({
      type: 'add-media-element',
      asset,
      projectId,
      elementId: crypto.randomUUID(),
      resourceId: crypto.randomUUID(),
      ...(composition.mode === 'TEMPORAL'
        ? { newTrackId: crypto.randomUUID() }
        : {}),
      ...(point ? { point } : {})
    });
  }

  function changeSceneDuration(id: string, durationMs: number): string | null {
    if (!canModifyComposition) {
      return 'El contenido no admite modificaciones.';
    }

    const result = updateSceneDuration(composition, id, durationMs);

    if (!result.ok) {
      return result.message;
    }

    if (result.composition !== composition) {
      dispatch({
        type: 'replace-composition',
        composition: result.composition
      });
    }

    return null;
  }

  function addContainer() {
    if (!canModifyComposition || !canAddContainer(composition)) {
      return;
    }

    setTemporalFrameActive(false);

    dispatch({
      type: 'add-container',
      containerId: crypto.randomUUID()
    });
  }

  function duplicateContainer(id: string) {
    if (!canModifyComposition || !canDuplicateContainer(composition, id)) {
      return;
    }

    const containers =
      composition.mode === 'STATIC' ? composition.pages : composition.scenes;

    const source = containers.find((container) => container.id === id);

    if (!source) {
      return;
    }

    setTemporalFrameActive(false);

    dispatch({
      type: 'duplicate-container',
      containerId: source.id,
      newContainerId: crypto.randomUUID(),
      newElementIds: source.layers.map(() => crypto.randomUUID())
    });
  }

  function deleteContainer(id: string) {
    if (!canModifyComposition || !canDeleteContainer(composition, id)) {
      return;
    }

    setTemporalFrameActive(false);

    dispatch({
      type: 'delete-container',
      containerId: id
    });
  }

  function moveContainer(id: string, targetId: string) {
    if (!canModifyComposition || !canMoveContainer(composition, id, targetId)) {
      return;
    }

    setTemporalFrameActive(false);

    dispatch({
      type: 'move-container',
      containerId: id,
      targetContainerId: targetId
    });
  }

  function selectContainer(id: string) {
    if (composition.mode === 'TEMPORAL') {
      const positionMs = getGlobalTimeMs(
        getSceneTimeRanges(composition.scenes),
        id,
        0
      );

      if (positionMs !== null) {
        playback.pause();
        playback.seek(positionMs);
        setTemporalFrameActive(false);
      }
    }

    setAudioSelection(null);
    setContextPanel(null);
    endMediaDrag();
    dispatch({
      type: 'select-container',
      containerId: id
    });
  }

  function toggleContextPanel(kind: 'properties' | 'position') {
    if (!selectedElement) {
      return;
    }

    setContextPanel(
      activeContextPanel?.kind === kind
        ? null
        : {
            elementId: selectedElement.id,
            kind
          }
    );
  }

  function updateElement(
    elementId: string,
    changes: ElementUpdate,
    constrainGeometry = false
  ): boolean {
    const element = elements.find((candidate) => candidate.id === elementId);

    if (!canModifyComposition || !element) {
      return false;
    }

    const updated = applyElementUpdate(element, changes);

    if (!updated) {
      return false;
    }

    let finalChanges: ElementUpdate = changes;

    if (
      element.type === 'TEXT' &&
      changes.type === 'TEXT' &&
      changes.transform?.width !== undefined &&
      changes.transform.width !== element.transform.width &&
      changes.properties?.widthMode === undefined
    ) {
      finalChanges = {
        ...changes,
        properties: {
          ...changes.properties,
          widthMode: 'FIXED'
        }
      };
    }

    if (
      element.type === 'TEXT' &&
      updated.type === 'TEXT' &&
      changes.type === 'TEXT' &&
      changes.transform?.height === undefined &&
      hasTextLayoutChanged(element, updated)
    ) {
      const naturalWidth =
        changes.transform?.width === undefined &&
        usesNaturalTextWidth(element, composition.canvas.width);

      const transform = measureTextLayout(
        updated,
        composition.canvas,
        composition.safeArea,
        naturalWidth
      );

      if (transform && finalChanges.type === 'TEXT') {
        finalChanges = {
          ...finalChanges,
          transform
        };

        // Conservar el ancho automatico de los textos
        // anteriores al campo widthMode cuando se adapten
        // a un ancho diferente al natural del lienzo.
        if (naturalWidth && updated.properties.widthMode === undefined) {
          finalChanges = {
            ...finalChanges,
            properties: {
              ...finalChanges.properties,
              widthMode: 'AUTO'
            }
          };
        }
      }
    }

    if (constrainGeometry && finalChanges.transform) {
      const candidate = applyElementUpdate(element, finalChanges);

      if (!candidate) {
        return false;
      }

      const initial = element.transform;
      const requested = candidate.transform;

      const geometryChanged =
        initial.x !== requested.x ||
        initial.y !== requested.y ||
        initial.width !== requested.width ||
        initial.height !== requested.height ||
        initial.rotation !== requested.rotation;

      if (geometryChanged) {
        const ellipse =
          candidate.type === 'SHAPE' &&
          candidate.properties.shape === 'ELLIPSE';

        const position = getElementDragPosition(
          requested,
          composition.canvas,
          { x: 0, y: 0 },
          ellipse
        );

        if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
          return false;
        }

        const x =
          Math.abs(position.x - requested.x) < KEYBOARD_POSITION_EPSILON
            ? requested.x
            : position.x;

        const y =
          Math.abs(position.y - requested.y) < KEYBOARD_POSITION_EPSILON
            ? requested.y
            : position.y;

        const constrainedTransform = constrainSafeAreaTransform(
          composition.canvas,
          composition.safeArea,
          element,
          {
            ...requested,
            x,
            y
          }
        );

        if (!constrainedTransform) {
          return false;
        }

        finalChanges = {
          ...finalChanges,
          transform: {
            ...finalChanges.transform,
            x: constrainedTransform.x,
            y: constrainedTransform.y
          }
        };

        if (!applyElementUpdate(element, finalChanges)) {
          return false;
        }
      }
    }

    dispatch({
      type: 'update-element',
      containerId: activeContainer.id,
      elementId,
      changes: finalChanges
    });

    return true;
  }

  function updateSelectedElement(changes: ElementUpdate): boolean {
    return (
      selectedElement !== null && updateElement(selectedElement.id, changes)
    );
  }

  function updateSelectedElementPosition(changes: ElementUpdate): boolean {
    if (!selectedElement || activeGeometryPreview) {
      return false;
    }

    return updateElement(selectedElement.id, changes, true);
  }

  function handleElementKeyboard(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      !selectedElement
    ) {
      return;
    }

    const target = event.target;

    // Aceptar teclas solamente desde el boton que representa
    // el elemento seleccionado, en el lienzo o en las capas.

    if (
      !(target instanceof HTMLButtonElement) ||
      target.dataset.editorElementSelection !== selectedElement.id
    ) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();

      selectElement(null);
      return;
    }

    if (
      !canModifyComposition ||
      !selectedElement.visible ||
      selectedElement.locked ||
      activeGeometryPreview
    ) {
      return;
    }

    const step = event.shiftKey ? KEYBOARD_FAST_MOVE_STEP : KEYBOARD_MOVE_STEP;

    let x = 0;
    let y = 0;

    switch (event.key) {
      case 'ArrowLeft':
        x = -step;
        break;

      case 'ArrowRight':
        x = step;
        break;

      case 'ArrowUp':
        y = -step;
        break;

      case 'ArrowDown':
        y = step;
        break;

      default:
        return;
    }

    event.preventDefault();
    event.stopPropagation();

    const initial = selectedElement.transform;

    const ellipse =
      selectedElement.type === 'SHAPE' &&
      selectedElement.properties.shape === 'ELLIPSE';

    const position = getElementDragPosition(
      initial,
      composition.canvas,
      { x, y },
      ellipse
    );

    if (!Number.isFinite(position.x) || !Number.isFinite(position.y)) {
      return;
    }

    // Evitar diferencias insignificantes de punto flotante.

    const nextX =
      Math.abs(position.x - initial.x) < KEYBOARD_POSITION_EPSILON
        ? initial.x
        : position.x;

    const nextY =
      Math.abs(position.y - initial.y) < KEYBOARD_POSITION_EPSILON
        ? initial.y
        : position.y;

    // No generar cambios si el elemento ya alcanzo un limite.

    if (nextX === initial.x && nextY === initial.y) {
      return;
    }

    updateElement(
      selectedElement.id,
      {
        type: selectedElement.type,
        transform: {
          x: nextX,
          y: nextY
        }
      },
      true
    );
  }

  function moveLayer(
    containerId: string,
    elementId: string,
    targetElementId: string
  ) {
    if (!canModifyComposition || activeGeometryPreview) {
      return;
    }

    dispatch({
      type: 'move-layer',
      containerId,
      elementId,
      targetElementId,
      ...(composition.mode === 'TEMPORAL'
        ? {
            newTrackId: crypto.randomUUID(),
            newSplitTrackId: crypto.randomUUID()
          }
        : {})
    });
  }

  function deleteLayer(containerId: string, elementId: string) {
    if (
      !canModifyComposition ||
      activeGeometryPreview ||
      containerId !== activeContainer.id
    ) {
      return;
    }

    const element = elements.find((candidate) => candidate.id === elementId);

    if (!element || element.locked) {
      return;
    }

    if (state.selectedElementId === elementId) {
      setContextPanel(null);
    }

    dispatch({
      type: 'delete-layer',
      containerId,
      elementId
    });
  }

  function duplicateSelectedLayer(containerId: string, elementId: string) {
    if (
      !canModifyComposition ||
      activeGeometryPreview ||
      containerId !== activeContainer.id
    ) {
      return;
    }

    const source = elements.find((element) => element.id === elementId);

    if (!source || source.locked) {
      return;
    }

    setContextPanel(null);

    dispatch({
      type: 'duplicate-layer',
      containerId,
      elementId,
      newElementId: crypto.randomUUID(),
      ...(findGlobalVisualLayer(composition, elementId)
        ? { newTrackId: crypto.randomUUID() }
        : {})
    });
  }

  function changeLayerTiming(
    ownerId: string,
    elementId: string,
    change: TimelineLayerChange
  ): string | null {
    if (!canModifyComposition || activeGeometryPreview) {
      return 'La edición temporal no está disponible.';
    }

    const globalLayer = findGlobalVisualLayer(composition, elementId);

    if (globalLayer && globalLayer.trackId !== ownerId) {
      return 'La pista del elemento no está disponible.';
    }

    const result =
      change.kind === 'relocate'
        ? relocateGlobalLayer(
            composition,
            ownerId,
            elementId,
            change.destination,
            change.startMs
          )
        : globalLayer
          ? change.kind === 'set-interval'
            ? setGlobalLayerInterval(
                composition,
                ownerId,
                elementId,
                change.startMs,
                change.durationMs
              )
            : change.kind === 'move'
              ? moveGlobalLayer(composition, ownerId, elementId, change.valueMs)
              : trimGlobalLayer(
                  composition,
                  ownerId,
                  elementId,
                  change.kind,
                  change.valueMs
                )
          : updateSceneLayerTiming(composition, ownerId, elementId, change);

    if (!result.ok) {
      return result.message;
    }

    if (result.composition !== composition) {
      dispatch({
        type: 'replace-composition',
        composition: result.composition
      });
    }

    return null;
  }

  function selectTimelineLayer(ownerId: string, elementId: string) {
    if (composition.mode !== 'TEMPORAL') {
      return;
    }

    const globalLayer = findGlobalVisualLayer(composition, elementId);

    if (globalLayer) {
      if (globalLayer.trackId === ownerId) {
        selectElement(elementId);
      }

      return;
    }

    const scene = composition.scenes.find(
      (candidate) => candidate.id === ownerId
    );

    if (!scene?.layers.some((layer) => layer.element.id === elementId)) {
      return;
    }

    if (!temporalFrameActive && ownerId !== state.activeContainerId) {
      selectContainer(ownerId);
    }

    selectElement(elementId);
  }

  function selectAudioClip(id: string | null) {
    if (id !== null) {
      pauseForEditing();
    }

    selectElement(null);
    setAudioSelection(id);
  }

  function clearTrackVisualSelection(trackId: string) {
    if (composition.mode !== 'TEMPORAL') {
      return;
    }

    const track = composition.tracks.find(
      (candidate) => candidate.id === trackId
    );

    if (
      track?.type === 'OVERLAY' &&
      track.items.some((item) => item.element.id === state.selectedElementId)
    ) {
      selectElement(null);
    }
  }

  function changeTrack(
    trackId: string,
    change: TrackManagementChange
  ): string | null {
    if (!canModifyComposition || activeGeometryPreview) {
      return 'La edición de pistas no está disponible.';
    }

    const result = updateCompositionTrack(composition, trackId, change);

    if (!result.ok) {
      return result.message;
    }

    if (result.composition !== composition) {
      if (change.kind === 'set-enabled' && !change.enabled) {
        clearTrackVisualSelection(trackId);
      }

      dispatch({
        type: 'replace-composition',
        composition: result.composition
      });
    }

    return null;
  }

  function deleteTrack(trackId: string): string | null {
    if (!canModifyComposition || activeGeometryPreview) {
      return 'La edición de pistas no está disponible.';
    }

    const result = removeCompositionTrack(composition, trackId);

    if (!result.ok) {
      return result.message;
    }

    clearTrackVisualSelection(trackId);

    dispatch({
      type: 'replace-composition',
      composition: result.composition
    });

    return null;
  }

  function deleteAudioClip(trackId: string, clipId: string): string | null {
    if (!canModifyComposition || activeGeometryPreview) {
      return 'La edición de audio no está disponible.';
    }

    const result = removeAudioClip(composition, trackId, clipId);

    if (!result.ok) {
      return result.message;
    }

    dispatch({
      type: 'replace-composition',
      composition: result.composition
    });

    return null;
  }

  const editAudioClip: AudioClipEditHandler = (trackId, clipId, change) => {
    if (!canModifyComposition || activeGeometryPreview) {
      return 'La edición de audio no está disponible.';
    }

    let result =
      change.kind === 'settings'
        ? setAudioClipInterval(
            composition,
            trackId,
            clipId,
            change.startMs,
            change.durationMs
          )
        : trimAudioClip(
            composition,
            trackId,
            clipId,
            change.kind,
            change.valueMs
          );

    if (!result.ok) {
      return result.message;
    }

    if (change.kind === 'settings') {
      result = setAudioClipGain(
        result.composition,
        trackId,
        clipId,
        change.gain
      );

      if (!result.ok) {
        return result.message;
      }
    }

    if (result.composition !== composition) {
      dispatch({
        type: 'replace-composition',
        composition: result.composition
      });
    }

    return null;
  };

  function changeAudioClipLocation(
    trackId: string,
    clipId: string,
    destination: AudioClipDestination,
    startMs: number
  ) {
    if (!canModifyComposition || activeGeometryPreview) {
      return;
    }

    const result = relocateAudioClip(
      composition,
      trackId,
      clipId,
      destination,
      startMs
    );

    if (result.ok && result.composition !== composition) {
      dispatch({
        type: 'replace-composition',
        composition: result.composition
      });
    }
  }

  async function enterFullscreen() {
    const target = fullscreenTargetRef.current;

    setFullscreenError(null);

    if (!target || typeof target.requestFullscreen !== 'function') {
      setFullscreenError(
        'La pantalla completa no está disponible en este navegador.'
      );

      return;
    }

    const focusedElement = document.activeElement;

    fullscreenTriggerRef.current =
      focusedElement instanceof HTMLElement ? focusedElement : null;

    try {
      await target.requestFullscreen();
    } catch {
      fullscreenTriggerRef.current = null;

      setFullscreenError('No se pudo abrir la pantalla completa.');
    }
  }

  async function exitFullscreen() {
    const target = fullscreenTargetRef.current;

    setFullscreenError(null);

    if (!target || document.fullscreenElement !== target) {
      return;
    }

    try {
      await document.exitFullscreen();
    } catch {
      setFullscreenError(
        'No se pudo salir de la pantalla completa. Intentá con Escape.'
      );
    }
  }

  function activateTemporalFrame() {
    setGeometryPreview(null);
    setMediaDrag(null);
    setPreviewBackground(null);
    setTemporalSelectionOverride(false);
    setTemporalFrameActive(true);
  }

  function togglePlayback() {
    if (!isTemporal || playback.durationMs === 0) {
      return;
    }

    if (playback.isPlaying) {
      playback.pause();
      return;
    }

    if (!temporalFrameActive) {
      playback.seek(selectedSceneStartMs);
    }

    audioPlayback.activate();
    activateTemporalFrame();
    playback.play();
  }

  function seekPlayback(positionMs: number) {
    if (!isTemporal || playback.durationMs === 0) {
      return;
    }

    activateTemporalFrame();
    playback.seek(positionMs);
  }

  function seekTimelinePlayback(positionMs: number) {
    playback.pause();
    seekPlayback(positionMs);
  }

  function pauseForEditing() {
    if (playback.isPlaying) {
      playback.pause();
      playback.seek(playback.positionMs);
    }
  }

  function focusTemporalElement(elementId: string) {
    if (
      !temporalFrameActive ||
      fullscreenActive ||
      composition.mode !== 'TEMPORAL'
    ) {
      return;
    }

    pauseForEditing();
    setTemporalSelectionOverride(true);

    const localScene = composition.scenes.find((scene) =>
      scene.layers.some((layer) => layer.element.id === elementId)
    );

    const visibleAtFrame = temporalFrame?.layers.some(
      (layer) => layer.element.id === elementId
    );

    const sceneId =
      localScene?.id ??
      (visibleAtFrame ? temporalFrame?.scene.sceneId : undefined);

    if (sceneId && sceneId !== state.activeContainerId) {
      dispatch({
        type: 'select-container',
        containerId: sceneId
      });
    }
  }

  function selectElement(id: string | null) {
    if (id !== null) {
      focusTemporalElement(id);
    }

    setAudioSelection(null);

    if (id !== state.selectedElementId) {
      setContextPanel(null);
    }

    dispatch({
      type: 'select-element',
      elementId: id
    });
  }

  return (
    <div
      className="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:gap-0"
      onKeyDown={handleElementKeyboard}
    >
      <EditorQueryNotifications failures={failures} />

      {audioPlayback.error && !fullscreenActive && (
        <NotificationToast
          tone="warning"
          title="Reproducción de audio"
          message={audioPlayback.error}
          onDismiss={audioPlayback.dismissError}
        />
      )}

      {fullscreenError && !fullscreenActive && (
        <NotificationToast
          tone="error"
          title="Pantalla completa"
          message={fullscreenError}
          onDismiss={() => setFullscreenError(null)}
        />
      )}

      {removal.isError && (
        <NotificationToast
          tone="error"
          title="No se pudo quitar el recurso"
          message={getResourceErrorMessage(
            removal.error,
            'No se pudo retirar el recurso del panel.'
          )}
          onDismiss={() => removal.reset()}
        />
      )}

      <section
        aria-label="Estado del borrador"
        className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b px-1 pb-2 text-xs"
      >
        {identity ?? <h2 className="font-semibold">Composición</h2>}

        {save && (
          <Button
            type="button"
            size="sm"
            className="shrink-0"
            disabled={
              !canEdit || !pendingChanges || save.pending || save.blocked
            }
            onClick={save.onSave}
          >
            {save.pending ? (
              <LoaderCircle
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
            ) : (
              <Save aria-hidden="true" />
            )}

            {save.pending ? 'Guardando...' : 'Guardar'}
          </Button>
        )}

        <span
          aria-live="polite"
          aria-atomic="true"
          className={`inline-flex shrink-0 items-center gap-1.5 text-xs ${saveStatus.className}`}
        >
          <SaveStatusIcon aria-hidden="true" className="size-3.5 shrink-0" />

          {saveStatus.label}
        </span>

        {pendingChanges && !save?.pending && (save?.error || save?.blocked) && (
          <span
            aria-live="polite"
            className="inline-flex shrink-0 items-center gap-1 text-xs text-warning"
          >
            <span aria-hidden="true">·</span>
            <span>Cambios sin guardar</span>
          </span>
        )}

        {activeFonts.pending && (
          <span role="status" className="text-xs text-muted-foreground">
            Cargando tipografías...
          </span>
        )}

        {activeFonts.failed && (
          <span role="alert" className="text-xs text-warning">
            No se pudieron cargar todas las tipografías.
          </span>
        )}

        {!canEdit && !save?.pending && (
          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
            Modo de solo lectura.
          </span>
        )}

        <div
          role="group"
          aria-label="Herramientas de visualización"
          className="ml-auto flex shrink-0 items-center gap-0.5"
        >
          <button
            type="button"
            aria-label="Mostrar guías de zona segura"
            aria-pressed={safeAreaGuidesVisible}
            title={safeAreaGuidesVisible ? 'Ocultar guías' : 'Mostrar guías'}
            className={`inline-flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${
              safeAreaGuidesVisible
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground'
            }`}
            onClick={toggleGuidesVisibility}
          >
            {safeAreaGuidesVisible ? (
              <Eye aria-hidden="true" className="size-4" />
            ) : (
              <EyeOff aria-hidden="true" className="size-4" />
            )}
          </button>

          <button
            type="button"
            aria-label="Mostrar reglas del lienzo"
            aria-pressed={rulersVisible}
            title={rulersVisible ? 'Ocultar reglas' : 'Mostrar reglas'}
            className={`inline-flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${
              rulersVisible
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground'
            }`}
            onClick={toggleRulersVisibility}
          >
            <Ruler aria-hidden="true" className="size-4" />
          </button>

          <button
            type="button"
            aria-label="Alineación magnética"
            aria-pressed={snappingEnabled}
            title={
              snappingEnabled
                ? 'Desactivar alineación magnética'
                : 'Activar alineación magnética'
            }
            className={`inline-flex size-8 items-center justify-center rounded-md transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring ${
              snappingEnabled
                ? 'bg-primary/15 text-primary'
                : 'text-muted-foreground'
            }`}
            onClick={toggleSnapping}
          >
            <Magnet aria-hidden="true" className="size-4" />
          </button>

          <EditorSafeAreaMenu
            canvas={composition.canvas}
            contentType={composition.contentType}
            safeArea={composition.safeArea}
            guidesVisible={safeAreaGuidesVisible}
            shadingEnabled={safeAreaShadingEnabled}
            onChangeShading={changeSafeAreaShading}
            canEdit={canModifyComposition && !activeGeometryPreview}
            onChange={changeSafeArea}
            onResetOverrides={resetSafeAreaOverrides}
          />
        </div>

        <details className="relative shrink-0">
          <summary
            aria-label="Información técnica"
            title="Información técnica"
            className="flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden"
          >
            <Info aria-hidden="true" className="size-4" />
          </summary>

          <div className="absolute top-full right-0 z-30 mt-2 w-56 max-w-[calc(100vw-2rem)] space-y-2 rounded-lg border bg-card p-3 text-card-foreground shadow-xl">
            <h3 className="font-semibold">Información técnica</h3>

            <dl className="space-y-2 text-xs">
              <div>
                <dt className="text-muted-foreground">Dimensiones</dt>
                <dd>
                  {composition.canvas.width} × {composition.canvas.height}
                </dd>
              </div>

              <div>
                <dt className="text-muted-foreground">Modalidad</dt>
                <dd>
                  {composition.mode === 'STATIC' ? 'Estática' : 'Temporal'}
                </dd>
              </div>

              <div>
                <dt className="text-muted-foreground">Formato de salida</dt>
                <dd>{composition.output.format}</dd>
              </div>

              <div>
                <dt className="text-muted-foreground">Versión guardada</dt>
                <dd>
                  {revision === null
                    ? 'Sin borrador guardado'
                    : `Revisión ${revision}`}
                </dd>
              </div>
            </dl>
          </div>
        </details>

        {save?.error && (
          <NotificationToast
            tone="error"
            title={save.blocked ? 'Guardado bloqueado' : 'Error al guardar'}
            message={save.error}
            {...(!save.blocked
              ? {
                  action: {
                    label: 'Reintentar guardado',
                    disabled: !canEdit || !pendingChanges || save.pending,
                    onClick: save.onSave
                  }
                }
              : {})}
          />
        )}
      </section>

      <div
        ref={workspaceRef}
        style={
          {
            '--editor-structure-height': isTimelineCollapsed
              ? 'auto'
              : `${structureHeight}px`
          } as CSSProperties
        }
        className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,14rem)] desktop:grid-rows-[minmax(0,1fr)_var(--editor-structure-height)] desktop:items-stretch desktop:gap-0 desktop-wide:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]"
      >
        <div className="min-w-0 md:order-3 md:col-span-2 desktop:order-0 desktop:col-span-1 desktop:col-start-1 desktop:row-start-1 desktop:row-span-2 desktop:min-h-0">
          <EditorResourcePanel
            key={state.productionId}
            narration={
              composition.mode === 'TEMPORAL'
                ? {
                    productionId: state.productionId,
                    canEdit,
                    playheadMs: playback.frameTimeMs ?? selectedSceneStartMs,
                    onInsert: ({
                      asset,
                      subtitles,
                      at,
                      extension,
                      quiet,
                      pause = 0
                    }) => {
                      if (!canModifyComposition || activeGeometryPreview)
                        return 'Pausá la reproducción o finalizá la edición antes de insertar.';
                      const meta = asset.file.metadata;
                      if (meta.mediaType !== 'AUDIO' || !meta.durationMs)
                        return 'La duración del audio no está disponible.';
                      const plan = prepareNarrationPlacement(
                        composition,
                        subtitles
                          ? planNarrationPauses(subtitles, pause, quiet)
                              .durationMs
                          : meta.durationMs,
                        at,
                        extension
                      );
                      if (typeof plan === 'string' || !('composition' in plan))
                        return plan;
                      const { startMs, composition: target } = plan;
                      const input = {
                        asset,
                        productionId: state.productionId,
                        projectId,
                        startMs,
                        resourceId: crypto.randomUUID(),
                        trackId: crypto.randomUUID(),
                        clipId: crypto.randomUUID()
                      };
                      const { width, height } = composition.canvas;
                      const next = subtitles
                        ? insertLinkedNarration(target, {
                            ...input,
                            result: subtitles,
                            quiet,
                            pause,
                            createId: () => crypto.randomUUID(),
                            name: 'Subtítulos',
                            style: {
                              transform: {
                                x: Math.round(width * 0.08),
                                y: Math.round(height * 0.67),
                                width: Math.round(width * 0.84),
                                height: Math.round(height * 0.18),
                                rotation: 0
                              },
                              opacity: 1,
                              textStyle: {
                                fontFamily: 'Geist',
                                fontSize: Math.round(
                                  Math.min(width, height) * 0.05
                                ),
                                fontWeight: 600,
                                fontStyle: 'NORMAL',
                                color: '#FFFFFF',
                                alignment: 'CENTER',
                                verticalAlignment: 'MIDDLE',
                                lineHeight: 1.2,
                                letterSpacing: 0
                              }
                            }
                          })
                        : insertAudioClip(target, {
                            ...input,
                            purpose: 'NARRATION'
                          });
                      if (!next.ok) return next.message;
                      dispatch({
                        type: 'replace-composition',
                        composition: next.composition
                      });
                      return null;
                    }
                  }
                : undefined
            }
            assets={selectedAssets}
            resourceActions={
              <>
                <EditorResourceLibrary
                  productionId={state.productionId}
                  assets={assets}
                  selectedAssetIds={selectedAssetIds}
                  disabled={!canRemoveResources}
                />

                <EditorResourceImport
                  projectId={projectId}
                  productionId={state.productionId}
                  disabled={!canRemoveResources}
                />
              </>
            }
            loading={
              resources.isPending ||
              resources.isFetching ||
              resourceSelection.isPending ||
              resourceSelection.isFetching
            }
            failed={resources.isError || resourceSelection.isError}
            getInsertionBlockReason={getInsertionBlockReason}
            onInsertAsset={addMediaAsset}
            onStartMediaDrag={startMediaDrag}
            onEndMediaDrag={endMediaDrag}
            canRemoveResources={canRemoveResources}
            onRemove={removeResource}
          />
        </div>

        <div
          ref={fullscreenTargetRef}
          className="min-w-0 md:order-1 desktop:order-0 desktop:col-start-2 desktop:row-start-1 desktop:min-h-0"
        >
          <CompositionVideoAudioContext.Provider
            key={state.productionId}
            value={audioPlayback.videoAudio}
          >
            {fullscreenActive ? (
              <EditorFullscreenPreview
                composition={composition}
                activeContainerId={activeContainer.id}
                frame={fullscreenFrame}
                assets={assets}
                playback={{
                  positionMs: temporalFrameActive
                    ? playback.positionMs
                    : selectedSceneStartMs,
                  durationMs: playback.durationMs,
                  isPlaying: playback.isPlaying,
                  onTogglePlayback: togglePlayback,
                  onSeek: seekPlayback
                }}
                error={fullscreenError ?? audioPlayback.error}
                onSelectContainer={selectContainer}
                onExitFullscreen={() => void exitFullscreen()}
              />
            ) : (
              <EditorCanvas
                safeAreaGuidesVisible={safeAreaGuidesVisible}
                safeAreaShadingEnabled={safeAreaShadingEnabled}
                rulersVisible={rulersVisible}
                snappingEnabled={snappingEnabled}
                onChangeSafeArea={changeSafeArea}
                zoom={canvasZoom}
                onGeometryPreview={setGeometryPreview}
                composition={previewComposition}
                elements={canvasElements}
                subtitles={canvasSubtitles}
                videoPlaybackTargets={videoPlaybackTargets}
                selectedElementId={
                  playback.isPlaying ? null : state.selectedElementId
                }
                onUpdateElement={updateSelectedElement}
                onUpdateElementById={updateElement}
                propertiesOpen={propertiesOpen}
                onToggleProperties={() => toggleContextPanel('properties')}
                positionOpen={positionOpen}
                onTogglePosition={() => toggleContextPanel('position')}
                assets={assets}
                onSelectElement={selectElement}
                canEdit={canModifyComposition}
                canPauseToEdit={canPauseToEdit}
                onAddElement={addElement}
                draggedAssetId={draggedAssetId}
                onDropAsset={dropMediaAsset}
              />
            )}
          </CompositionVideoAudioContext.Provider>
        </div>

        <div className="min-w-0 md:order-2 desktop:order-0 desktop:col-start-3 desktop:row-start-1 desktop:min-h-0">
          <EditorPropertiesPanel
            composition={composition}
            selectedElement={displayedSelectedElement}
            propertiesOpen={propertiesOpen}
            positionOpen={positionOpen}
            onUpdateElement={updateSelectedElementPosition}
            onCloseProperties={() => setContextPanel(null)}
            canEdit={
              canModifyComposition &&
              !activeGeometryPreview &&
              !selectedElement?.locked
            }
            onResizeCanvas={resizeCanvas}
            onPreviewBackground={setPreviewBackground}
            onChangeBackground={changeBackground}
          >
            <EditorLayersPanel
              state={state}
              canEdit={canModifyComposition && !activeGeometryPreview}
              onSelectElement={selectElement}
              onUpdateElement={updateElement}
              onMoveLayer={moveLayer}
              onDeleteLayer={deleteLayer}
              onDuplicateLayer={duplicateSelectedLayer}
            />
          </EditorPropertiesPanel>
        </div>

        <div
          id="editor-structure-panel"
          className="relative min-w-0 md:order-4 md:col-span-2 desktop:order-0 desktop:col-span-2 desktop:col-start-2 desktop:row-start-2 desktop:min-h-0"
        >
          <div
            role="separator"
            hidden={isTimelineCollapsed}
            aria-label="Ajustar altura del panel inferior"
            aria-orientation="horizontal"
            aria-controls="editor-structure-panel"
            aria-valuemin={MIN_STRUCTURE_HEIGHT}
            aria-valuemax={structureBounds.max}
            aria-valuenow={structureHeight}
            aria-valuetext={`${structureHeight} píxeles`}
            title="Arrastrá para ajustar la altura. Doble clic para restablecer."
            tabIndex={isTimelineCollapsed ? -1 : 0}
            className={
              isTimelineCollapsed
                ? 'hidden'
                : 'group absolute -top-1.5 right-0 left-0 z-10 hidden h-3 cursor-row-resize touch-none select-none items-center justify-center outline-none desktop:flex focus-visible:bg-primary/20'
            }
            onPointerDown={(event) => {
              if (event.button !== 0) {
                return;
              }

              event.preventDefault();

              resizeSession.current = {
                pointerId: event.pointerId,
                startY: event.clientY,
                startHeight: structureHeight
              };

              event.currentTarget.focus({
                preventScroll: true
              });

              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const session = resizeSession.current;

              if (!session || session.pointerId !== event.pointerId) {
                return;
              }

              resizeStructure(
                session.startHeight + session.startY - event.clientY
              );
            }}
            onPointerUp={(event) => {
              if (resizeSession.current?.pointerId === event.pointerId) {
                resizeSession.current = null;
              }
            }}
            onPointerCancel={() => {
              resizeSession.current = null;
            }}
            onLostPointerCapture={() => {
              resizeSession.current = null;
            }}
            onDoubleClick={() => {
              setPreferredHeight(null);
            }}
            onKeyDown={(event) => {
              const step = event.shiftKey
                ? STRUCTURE_RESIZE_STEP * 4
                : STRUCTURE_RESIZE_STEP;

              switch (event.key) {
                case 'ArrowUp':
                  event.preventDefault();
                  resizeStructure(structureHeight + step);
                  break;

                case 'ArrowDown':
                  event.preventDefault();
                  resizeStructure(structureHeight - step);
                  break;

                case 'Home':
                  event.preventDefault();
                  resizeStructure(MIN_STRUCTURE_HEIGHT);
                  break;

                case 'End':
                  event.preventDefault();
                  resizeStructure(structureBounds.max);
                  break;

                case 'Enter':
                  event.preventDefault();
                  setPreferredHeight(null);
                  break;
              }
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none h-1 w-9 rounded-full bg-muted-foreground/40 transition-colors group-hover:bg-primary group-focus-visible:bg-primary"
            />
          </div>

          <EditorStructurePanel
            timelineCollapsed={isTimelineCollapsed}
            onToggleTimeline={toggleTimelineVisibility}
            fullscreenActive={fullscreenActive}
            onEnterFullscreen={() => void enterFullscreen()}
            playback={{
              positionMs: temporalFrameActive
                ? playback.positionMs
                : selectedSceneStartMs,
              isPlaying: playback.isPlaying,
              onTogglePlayback: togglePlayback,
              onSeek: seekPlayback
            }}
            onSeekTimeline={seekTimelinePlayback}
            canvasZoom={canvasZoom}
            onCanvasZoomChange={setCanvasZoom}
            requestedTimelineZoom={requestedTimelineZoom}
            onTimelineZoomChange={setRequestedTimelineZoom}
            state={state}
            canChangeSceneDuration={canModifyComposition}
            onChangeSceneDuration={changeSceneDuration}
            canAddContainer={
              canModifyComposition && canAddContainer(composition)
            }
            onAddContainer={addContainer}
            canDuplicateContainer={(id) =>
              canModifyComposition && canDuplicateContainer(composition, id)
            }
            onDuplicateContainer={duplicateContainer}
            canDeleteContainer={(id) =>
              canModifyComposition && canDeleteContainer(composition, id)
            }
            onDeleteContainer={deleteContainer}
            canMoveContainer={(id, targetId) =>
              canModifyComposition &&
              canMoveContainer(composition, id, targetId)
            }
            onMoveContainer={moveContainer}
            onSelectContainer={selectContainer}
            onSelectLayer={selectTimelineLayer}
            canPauseToEdit={canPauseToEdit}
            canChangeLayerTiming={
              canModifyComposition && !activeGeometryPreview
            }
            onChangeLayerTiming={changeLayerTiming}
            selectedAudioClipId={selectedAudioClipId}
            onSelectAudioClip={selectAudioClip}
            onRelocateAudioClip={changeAudioClipLocation}
            onEditAudioClip={editAudioClip}
            trackActions={{
              onUpdateTrack: changeTrack,
              onDeleteTrack: deleteTrack,
              onDeleteAudioClip: deleteAudioClip
            }}
          />
        </div>
      </div>
    </div>
  );
}
