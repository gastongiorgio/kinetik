import { findNarrationMismatches } from '../editor-track-management';
import {
  contextualMenuOverlayClassName,
  contextualMenuSceneClassName
} from '@/components/ui/contextual-menu-trigger';

import type { TimelineTrackActions } from './editor-timeline-track-row';

import {
  useMemo,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent
} from 'react';
import {
  Copy,
  Ellipsis,
  Maximize,
  PanelBottomClose,
  PanelBottomOpen,
  Plus,
  Trash2
} from 'lucide-react';
import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import { ContextualDeleteConfirmation } from '@/components/ui/contextual-delete-confirmation';

import {
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

import {
  formatSceneDurationSeconds,
  parseSceneDurationSeconds
} from '../editor-scene-duration';

import { getTotalDurationMs } from '../editor-time';

import {
  clampSceneDuration,
  getSceneDurationBounds,
  type SceneDurationBounds
} from '../editor-scene-duration';

import { EditorTimelineRuler } from './editor-timeline-ruler';
import { EditorTimelineContent } from './editor-timeline-content';
import { EditorTimelineLayers } from './editor-timeline-layers';
import type { AudioClipDestination } from '../editor-audio-tracks';

import {
  EditorTimelineAudio,
  type AudioClipEditHandler
} from './editor-timeline-audio';
import { EditorTimelineSubtitles } from './editor-timeline-subtitles';

import type { TimelineLayerChange } from '../editor-layer-timing';

import { EditorZoomControl } from './editor-zoom-control';

import {
  EditorPlaybackControls,
  type EditorPlaybackControlsProps
} from './editor-playback-controls';

const DEFAULT_TIMELINE_PIXELS_PER_SECOND = 40;
const MAX_TIMELINE_WIDTH = 20000;

const MIN_TIMELINE_ZOOM = 25;
const MAX_TIMELINE_ZOOM = 1000;
const DEFAULT_TIMELINE_ZOOM = 100;
const TIMELINE_ZOOM_STEP = 25;

interface SceneResizeSession {
  composition: EditorState['composition'];
  sceneId: string;
  pointerId: number;
  startX: number;
  startScrollLeft: number;
  originalDurationMs: number;
  pixelsPerSecond: number;
  bounds: SceneDurationBounds;
}

interface SceneResizePreview {
  composition: EditorState['composition'];
  sceneId: string;
  originalDurationMs: number;
  durationMs: number;
  pixelsPerSecond: number;
  limited: boolean;
}

interface SceneDurationFormProps {
  durationMs: number;
  disabled: boolean;
  onApply: (durationMs: number) => string | null;
}

function SceneDurationForm({
  durationMs,
  disabled,
  onApply
}: SceneDurationFormProps) {
  const [value, setValue] = useState(formatSceneDurationSeconds(durationMs));

  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="space-y-1.5 px-2 py-2"
      onSubmit={(event) => {
        event.preventDefault();

        if (disabled) {
          return;
        }

        const nextDurationMs = parseSceneDurationSeconds(value);

        if (nextDurationMs === null) {
          setError('Ingresá una duración válida en segundos.');
          return;
        }

        setError(onApply(nextDurationMs));
      }}
    >
      <label className="block space-y-1">
        <span className="text-xs font-medium">Duración (s)</span>

        <input
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          disabled={disabled}
          aria-invalid={error !== null}
          maxLength={24}
          onChange={(event) => {
            setValue(event.target.value);
            setError(null);
          }}
          className="h-8 w-full rounded-md border border-input bg-field-surface px-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
      </label>

      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}

      <Button
        type="submit"
        variant="outline"
        size="sm"
        className="h-7 w-full text-xs"
        disabled={disabled}
      >
        Aplicar
      </Button>
    </form>
  );
}

interface EditorStructurePanelProps {
  timelineCollapsed: boolean;
  onToggleTimeline: () => void;
  fullscreenActive: boolean;
  onEnterFullscreen: () => void;
  playback: Omit<
    EditorPlaybackControlsProps,
    'durationMs' | 'disabled' | 'className'
  >;
  onSeekTimeline: (positionMs: number) => void;
  onEditAudioClip: AudioClipEditHandler;
  trackActions?: TimelineTrackActions | null;
  canvasZoom: number;
  onCanvasZoomChange: (value: number) => void;
  requestedTimelineZoom: number;
  onTimelineZoomChange: (value: number) => void;
  state: EditorState;
  canAddContainer: boolean;
  canDeleteContainer: (id: string) => boolean;
  onDeleteContainer: (id: string) => void;
  canDuplicateContainer: (id: string) => boolean;
  onAddContainer: () => void;
  onDuplicateContainer: (id: string) => void;
  canMoveContainer: (id: string, targetId: string) => boolean;
  onMoveContainer: (id: string, targetId: string) => void;
  onSelectContainer: (id: string) => void;
  onSelectLayer: (ownerId: string, elementId: string) => void;
  canChangeLayerTiming: boolean;
  canPauseToEdit: boolean;
  selectedAudioClipId: string | null;
  onSelectAudioClip: (id: string | null) => void;
  onRelocateAudioClip: (
    trackId: string,
    clipId: string,
    destination: AudioClipDestination,
    startMs: number
  ) => void;
  onChangeLayerTiming: (
    ownerId: string,
    elementId: string,
    change: TimelineLayerChange
  ) => string | null;
  canChangeSceneDuration: boolean;
  onChangeSceneDuration: (id: string, durationMs: number) => string | null;
}

export function EditorStructurePanel({
  timelineCollapsed,
  onToggleTimeline,
  fullscreenActive,
  onEnterFullscreen,
  playback,
  onSeekTimeline,
  onEditAudioClip,
  trackActions = null,
  canvasZoom,
  onCanvasZoomChange,
  requestedTimelineZoom,
  onTimelineZoomChange,
  state,
  canAddContainer,
  canDuplicateContainer,
  onAddContainer,
  canDeleteContainer,
  onDeleteContainer,
  onDuplicateContainer,
  canMoveContainer,
  onMoveContainer,
  onSelectContainer,
  onSelectLayer,
  canChangeLayerTiming,
  canPauseToEdit,
  onChangeLayerTiming,
  selectedAudioClipId,
  onSelectAudioClip,
  onRelocateAudioClip,
  canChangeSceneDuration,
  onChangeSceneDuration
}: EditorStructurePanelProps) {
  const { composition } = state;

  const issues = useMemo(
    () => findNarrationMismatches(composition),
    [composition]
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const issue = issues.find((i) => i.trackId === chosen) ?? issues[0];
  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const lastContainerId = containers[containers.length - 1].id;

  const containerListRef = useRef<HTMLDivElement>(null);

  const wasPlaybackPlaying = useRef(false);
  const wasTimelineCollapsed = useRef(timelineCollapsed);

  const previousContainerCount = useRef(containers.length);

  const sceneResizeSession = useRef<SceneResizeSession | null>(null);

  const [sceneResizePreview, setSceneResizePreview] =
    useState<SceneResizePreview | null>(null);

  const activeResize =
    sceneResizePreview &&
    sceneResizePreview.composition === composition &&
    canChangeSceneDuration
      ? sceneResizePreview
      : null;

  const duplicateSourceRef = useRef<string | null>(null);

  const deletionSourceRef = useRef<string | null>(null);

  const dragSourceRef = useRef<string | null>(null);

  const [draggedId, setDraggedId] = useState<string | null>(null);

  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const draggedIndex = containers.findIndex(
    (container) => container.id === draggedId
  );

  function resetDrag() {
    dragSourceRef.current = null;
    setDraggedId(null);
    setDropTargetId(null);
  }

  const [pendingDeletionId, setPendingDeletionId] = useState<string | null>(
    null
  );

  const thumbnailScale = Math.min(
    152 / composition.canvas.width,
    84 / composition.canvas.height
  );

  const cardWidth = Math.max(64, composition.canvas.width * thumbnailScale + 4);

  const totalDurationMs =
    composition.mode === 'TEMPORAL'
      ? getTotalDurationMs(composition.scenes)
      : 0;

  const basePixelsPerSecond =
    totalDurationMs > 0
      ? Math.min(
          DEFAULT_TIMELINE_PIXELS_PER_SECOND,
          MAX_TIMELINE_WIDTH / (totalDurationMs / 1000)
        )
      : DEFAULT_TIMELINE_PIXELS_PER_SECOND;

  const baseTimelineWidth = (totalDurationMs / 1000) * basePixelsPerSecond;

  const maxTimelineZoom =
    baseTimelineWidth > 0
      ? Math.max(
          DEFAULT_TIMELINE_ZOOM,
          Math.min(
            MAX_TIMELINE_ZOOM,
            Math.floor(
              ((MAX_TIMELINE_WIDTH / baseTimelineWidth) * 100) /
                TIMELINE_ZOOM_STEP
            ) * TIMELINE_ZOOM_STEP
          )
        )
      : MAX_TIMELINE_ZOOM;

  const timelineZoom = Math.min(requestedTimelineZoom, maxTimelineZoom);

  function changeTimelineZoom(value: number) {
    if (activeResize || !Number.isFinite(value)) {
      return;
    }

    onTimelineZoomChange(
      Math.min(
        maxTimelineZoom,
        Math.max(
          MIN_TIMELINE_ZOOM,
          Math.round(value / TIMELINE_ZOOM_STEP) * TIMELINE_ZOOM_STEP
        )
      )
    );
  }

  const pixelsPerSecond =
    activeResize?.pixelsPerSecond ?? (basePixelsPerSecond * timelineZoom) / 100;

  const previewTotalDurationMs =
    totalDurationMs +
    (activeResize
      ? activeResize.durationMs - activeResize.originalDurationMs
      : 0);

  const playbackPositionMs = Math.min(
    playback.positionMs,
    previewTotalDurationMs
  );

  const playbackPositionPx = (playbackPositionMs / 1000) * pixelsPerSecond;

  // Alinear únicamente la representación visual del cabezal con
  // los píxeles físicos para evitar variaciones de antialiasing.
  const pixelRatio = window.devicePixelRatio || 1;

  const displayedPlayheadPositionPx =
    Math.round(playbackPositionPx * pixelRatio) / pixelRatio;

  useEffect(() => {
    const restoredTimeline = wasTimelineCollapsed.current && !timelineCollapsed;

    const shouldFollow =
      playback.isPlaying || wasPlaybackPlaying.current || restoredTimeline;

    wasPlaybackPlaying.current = playback.isPlaying;
    wasTimelineCollapsed.current = timelineCollapsed;

    const viewport = containerListRef.current;

    if (
      isStatic ||
      timelineCollapsed ||
      !shouldFollow ||
      !viewport ||
      viewport.clientWidth <= 0
    ) {
      return;
    }

    const visibleStart = viewport.scrollLeft;

    const visibleEnd = visibleStart + viewport.clientWidth;

    if (
      playbackPositionPx < visibleStart ||
      playbackPositionPx >= visibleEnd - 8
    ) {
      viewport.scrollLeft = Math.max(
        0,
        playbackPositionPx - viewport.clientWidth * 0.2
      );
    }
  }, [isStatic, timelineCollapsed, playback.isPlaying, playbackPositionPx]);

  const hasCompactScene =
    composition.mode === 'TEMPORAL' &&
    composition.scenes.some((scene) => {
      const durationMs =
        activeResize?.sceneId === scene.id
          ? activeResize.durationMs
          : scene.durationMs;

      return (durationMs / 1000) * pixelsPerSecond < 40;
    });

  function clearSceneResize(pointerId?: number) {
    const session = sceneResizeSession.current;

    if (!session) {
      return;
    }

    if (pointerId !== undefined && session.pointerId !== pointerId) {
      return;
    }

    sceneResizeSession.current = null;

    setSceneResizePreview(null);
  }

  function startSceneResize(
    event: ReactPointerEvent<HTMLButtonElement>,
    sceneId: string,
    durationMs: number
  ) {
    if (
      event.button !== 0 ||
      !canChangeSceneDuration ||
      sceneResizeSession.current
    ) {
      return;
    }

    const bounds = getSceneDurationBounds(composition, sceneId);

    if (!bounds) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    sceneResizeSession.current = {
      composition,
      sceneId,
      pointerId: event.pointerId,
      startX: event.clientX,
      startScrollLeft: containerListRef.current?.scrollLeft ?? 0,
      originalDurationMs: durationMs,
      pixelsPerSecond,
      bounds
    };

    setSceneResizePreview({
      composition,
      sceneId,
      originalDurationMs: durationMs,
      durationMs,
      pixelsPerSecond,
      limited: false
    });

    event.currentTarget.focus({
      preventScroll: true
    });

    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function calculateSceneResize(
    event: ReactPointerEvent<HTMLButtonElement>
  ): SceneResizePreview | null {
    const session = sceneResizeSession.current;

    if (
      !session ||
      session.pointerId !== event.pointerId ||
      session.composition !== composition ||
      !canChangeSceneDuration
    ) {
      return null;
    }

    const scrollDelta =
      (containerListRef.current?.scrollLeft ?? 0) - session.startScrollLeft;

    const deltaX = event.clientX - session.startX + scrollDelta;

    const requestedDurationMs = Math.round(
      session.originalDurationMs + (deltaX / session.pixelsPerSecond) * 1000
    );

    const durationMs = clampSceneDuration(requestedDurationMs, session.bounds);

    return {
      composition,
      sceneId: session.sceneId,
      originalDurationMs: session.originalDurationMs,
      durationMs,
      pixelsPerSecond: session.pixelsPerSecond,
      limited: durationMs !== requestedDurationMs
    };
  }

  function moveSceneResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const preview = calculateSceneResize(event);

    if (preview) {
      setSceneResizePreview(preview);
    }
  }

  function finishSceneResize(event: ReactPointerEvent<HTMLButtonElement>) {
    const preview = calculateSceneResize(event);

    clearSceneResize(event.pointerId);

    if (!preview || preview.durationMs === preview.originalDurationMs) {
      return;
    }

    onChangeSceneDuration(preview.sceneId, preview.durationMs);
  }

  useEffect(() => {
    const list = containerListRef.current;

    if (
      !timelineCollapsed &&
      list &&
      containers.length !== previousContainerCount.current
    ) {
      if (
        containers.length > previousContainerCount.current &&
        state.activeContainerId === lastContainerId
      ) {
        list.scrollLeft = Math.max(0, list.scrollWidth - list.clientWidth);
      } else {
        const selected = list.querySelector(
          'button[data-container-selector][aria-pressed="true"]'
        );

        if (selected) {
          const listBounds = list.getBoundingClientRect();
          const selectedBounds = selected.getBoundingClientRect();

          if (selectedBounds.left < listBounds.left) {
            list.scrollLeft -= listBounds.left - selectedBounds.left;
          } else if (selectedBounds.right > listBounds.right) {
            list.scrollLeft += selectedBounds.right - listBounds.right;
          }
        }
      }
    }

    previousContainerCount.current = containers.length;
  }, [
    containers.length,
    lastContainerId,
    state.activeContainerId,
    timelineCollapsed
  ]);

  const containerLabel = isStatic
    ? containers.length === 1
      ? 'página'
      : 'páginas'
    : containers.length === 1
      ? 'escena'
      : 'escenas';

  return (
    <section
      aria-label={isStatic ? 'Páginas' : 'Escenas'}
      className={`min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-t desktop:bg-transparent ${
        timelineCollapsed ? '@container' : 'desktop:h-full'
      }`}
    >
      <div
        className={
          timelineCollapsed
            ? 'grid min-w-0 grid-cols-1 items-center gap-1 px-2.5 py-1 @min-[52rem]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]'
            : 'relative flex min-w-0 flex-col gap-2 p-3 desktop:min-h-0 desktop:flex-1 desktop:gap-1 desktop:px-2.5 desktop:py-1.5'
        }
      >
        {!isStatic && !fullscreenActive && (
          <EditorPlaybackControls
            {...playback}
            className={timelineCollapsed ? '@min-[52rem]:col-start-2' : ''}
            durationMs={previewTotalDurationMs}
            disabled={activeResize !== null}
          />
        )}

        {issue && !timelineCollapsed && !fullscreenActive && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-center gap-2 text-xs"
          >
            <span className="font-medium text-destructive">
              Subtítulos fuera de sincronía ·{' '}
              {(issue.atMs / 1000).toLocaleString('es-AR', {
                minimumFractionDigits: 3
              })}{' '}
              s
            </span>
            {issues.length > 1 && (
              <select
                aria-label="Desajuste"
                className="bg-background"
                value={issue.trackId}
                onChange={(e) => {
                  setChosen(e.target.value);
                  setSyncError(null);
                }}
              >
                {issues.map((i, k) => (
                  <option key={i.trackId} value={i.trackId}>
                    {k + 1} de {issues.length} ·{' '}
                    {(i.atMs / 1000).toLocaleString('es-AR')} s
                  </option>
                ))}
              </select>
            )}
            <Button
              size="xs"
              type="button"
              variant="outline"
              disabled={activeResize !== null}
              onClick={() => {
                onSeekTimeline(issue.atMs);
                const selector = issue.blockId
                  ? '[data-timeline-subtitle-block-id="' + issue.blockId + '"]'
                  : '[data-timeline-audio-clip-id="' + issue.clipId + '"]';
                containerListRef.current
                  ?.querySelector(selector)
                  ?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
              }}
            >
              Ir al problema
            </Button>
            {issue.repair ? (
              <Button
                size="xs"
                type="button"
                disabled={
                  !trackActions ||
                  !canChangeLayerTiming ||
                  activeResize !== null
                }
                onClick={() => {
                  if (trackActions) {
                    setSyncError(
                      trackActions.onUpdateTrack(issue.trackId, {
                        kind: 'repair-narration'
                      })
                    );
                    setChosen(null);
                  }
                }}
              >
                Sincronizar automáticamente
              </Button>
            ) : (
              <span>
                Revisá el fragmento. No se pueden recuperar los tiempos con
                seguridad.
              </span>
            )}
            {syncError && <span>{syncError}</span>}
          </div>
        )}
        <div
          ref={containerListRef}
          id={isStatic ? undefined : 'editor-timeline-tracks'}
          hidden={timelineCollapsed}
          data-timeline-viewport={isStatic ? undefined : ''}
          onDragOver={(event) => {
            if (!dragSourceRef.current) {
              return;
            }

            const list = event.currentTarget;
            const bounds = list.getBoundingClientRect();
            const edge = Math.min(32, bounds.width / 4);

            if (edge <= 0) {
              return;
            }

            if (event.clientX < bounds.left + edge) {
              list.scrollLeft -= 12;
            } else if (event.clientX > bounds.right - edge) {
              list.scrollLeft += 12;
            }
          }}
          role="group"
          aria-label={isStatic ? 'Lista de páginas' : 'Lista de escenas'}
          className={`kinetik-editor-horizontal-scroll min-w-0 ${
            timelineCollapsed
              ? 'hidden'
              : isStatic
                ? 'shrink-0 overflow-x-auto overflow-y-hidden'
                : 'kinetik-editor-scroll overflow-auto desktop:min-h-0 desktop:flex-1'
          }`}
        >
          <EditorTimelineContent
            temporal={!isStatic}
            positionMs={playbackPositionMs}
            positionPx={displayedPlayheadPositionPx}
            durationMs={previewTotalDurationMs}
            pixelsPerSecond={pixelsPerSecond}
            disabled={activeResize !== null}
            onSeek={onSeekTimeline}
          >
            {!isStatic && (
              <EditorTimelineRuler
                durationMs={previewTotalDurationMs}
                pixelsPerSecond={pixelsPerSecond}
                positionMs={playbackPositionMs}
                positionPx={displayedPlayheadPositionPx}
                disabled={activeResize !== null}
                onSeek={onSeekTimeline}
              />
            )}

            {composition.mode === 'TEMPORAL' && (
              <EditorTimelineLayers
                trackActions={
                  canChangeLayerTiming && activeResize === null
                    ? trackActions
                    : null
                }
                composition={composition}
                canEdit={canChangeLayerTiming}
                canPauseToEdit={canPauseToEdit}
                onChangeLayerTiming={onChangeLayerTiming}
                pixelsPerSecond={pixelsPerSecond}
                activeSceneId={state.activeContainerId}
                selectedElementId={state.selectedElementId}
                sceneDurationPreview={activeResize}
                selectionDisabled={activeResize !== null}
                onSelectLayer={onSelectLayer}
              />
            )}
            {composition.mode === 'TEMPORAL' && (
              <EditorTimelineSubtitles
                issues={issues}
                trackActions={
                  canChangeLayerTiming && activeResize === null
                    ? trackActions
                    : null
                }
                composition={composition}
                durationMs={previewTotalDurationMs}
                pixelsPerSecond={pixelsPerSecond}
              />
            )}
            {composition.mode === 'TEMPORAL' && (
              <EditorTimelineAudio
                issues={issues}
                trackActions={
                  canChangeLayerTiming && activeResize === null
                    ? trackActions
                    : null
                }
                canEdit={canChangeLayerTiming}
                selectionDisabled={activeResize !== null}
                selectedClipId={selectedAudioClipId}
                onSelectClip={onSelectAudioClip}
                onRelocateClip={onRelocateAudioClip}
                onEditClip={onEditAudioClip}
                composition={composition}
                durationMs={previewTotalDurationMs}
                pixelsPerSecond={pixelsPerSecond}
              />
            )}
            <div
              data-timeline-main-row={isStatic ? undefined : ''}
              className={`flex w-max min-w-full items-center px-0.5 pb-2 ${
                isStatic
                  ? 'gap-2 pt-0.5'
                  : hasCompactScene
                    ? 'gap-0 pt-6'
                    : 'gap-0 pt-0.5'
              }`}
            >
              {containers.map((container, index) => {
                const positionLabel = getContainerPositionLabel(
                  composition.mode,
                  index
                );
                const selected = container.id === state.activeContainerId;

                const displayDurationMs =
                  'durationMs' in container
                    ? activeResize?.sceneId === container.id
                      ? activeResize.durationMs
                      : container.durationMs
                    : null;

                const canDuplicate = canDuplicateContainer(container.id);

                const canDelete = canDeleteContainer(container.id);

                const previous = containers[index - 1];
                const next = containers[index + 1];

                const canMoveLeft =
                  previous !== undefined &&
                  canMoveContainer(container.id, previous.id);

                const canMoveRight =
                  next !== undefined && canMoveContainer(container.id, next.id);

                const canDrag = canMoveLeft || canMoveRight;

                const isDropTarget =
                  dropTargetId === container.id && draggedIndex !== -1;

                return (
                  <div
                    key={container.id}
                    className="group/scene relative shrink-0"
                    data-scene-id={
                      'durationMs' in container ? container.id : undefined
                    }
                    style={{
                      width:
                        'durationMs' in container
                          ? ((displayDurationMs ?? container.durationMs) /
                              1000) *
                            pixelsPerSecond
                          : cardWidth,
                      opacity: draggedId === container.id ? 0.5 : 1
                    }}
                    onDragOver={(event) => {
                      const sourceId = dragSourceRef.current;

                      if (
                        !sourceId ||
                        !canMoveContainer(sourceId, container.id)
                      ) {
                        setDropTargetId(null);
                        return;
                      }

                      event.preventDefault();
                      event.dataTransfer.dropEffect = 'move';
                      setDropTargetId(container.id);
                    }}
                    onDragLeave={(event) => {
                      const related = event.relatedTarget;

                      if (
                        related instanceof Node &&
                        event.currentTarget.contains(related)
                      ) {
                        return;
                      }

                      setDropTargetId((current) =>
                        current === container.id ? null : current
                      );
                    }}
                    onDrop={(event) => {
                      const sourceId = dragSourceRef.current;

                      if (!sourceId) {
                        return;
                      }

                      event.preventDefault();

                      if (canMoveContainer(sourceId, container.id)) {
                        onMoveContainer(sourceId, container.id);
                      }

                      resetDrag();
                    }}
                  >
                    <button
                      type="button"
                      aria-label={positionLabel}
                      data-container-selector=""
                      aria-pressed={selected}
                      title={positionLabel}
                      onClick={() => onSelectContainer(container.id)}
                      draggable={canDrag}
                      aria-keyshortcuts={
                        canDrag ? 'Alt+ArrowLeft Alt+ArrowRight' : undefined
                      }
                      onDragStart={(event) => {
                        if (!canDrag) {
                          event.preventDefault();
                          return;
                        }

                        event.dataTransfer.effectAllowed = 'move';
                        event.dataTransfer.setData('text/plain', container.id);

                        dragSourceRef.current = container.id;

                        setDraggedId(container.id);
                        setDropTargetId(null);
                      }}
                      onDragEnd={resetDrag}
                      onKeyDown={(event) => {
                        if (
                          !event.altKey ||
                          event.ctrlKey ||
                          event.metaKey ||
                          event.shiftKey
                        ) {
                          return;
                        }

                        if (
                          event.key === 'ArrowLeft' &&
                          previous &&
                          canMoveLeft
                        ) {
                          event.preventDefault();
                          onMoveContainer(container.id, previous.id);
                        } else if (
                          event.key === 'ArrowRight' &&
                          next &&
                          canMoveRight
                        ) {
                          event.preventDefault();
                          onMoveContainer(container.id, next.id);
                        }
                      }}
                      className={`relative flex w-full items-center justify-center overflow-hidden rounded-md border bg-field-surface p-px transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                        isStatic ? 'h-[5.5rem]' : 'h-12'
                      } ${
                        selected ? 'workspace-selected' : 'hover:bg-muted'
                      } ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}`}
                    >
                      {isStatic ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0"
                          style={{
                            backgroundColor: composition.canvas.backgroundColor
                          }}
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-primary/10"
                        />
                      )}

                      <span
                        aria-hidden="true"
                        className="absolute top-1 left-1 rounded-sm bg-black/75 px-1 py-0.5 text-[0.625rem] font-medium leading-none text-white"
                      >
                        {index + 1}
                      </span>

                      {'durationMs' in container && (
                        <span className="absolute right-3 bottom-1 rounded-sm bg-black/75 px-1 py-0.5 text-[0.625rem] font-medium leading-none text-white">
                          {`${formatSceneDurationSeconds(displayDurationMs ?? container.durationMs)} s`}
                        </span>
                      )}
                    </button>

                    {'durationMs' in container &&
                      selected &&
                      canChangeSceneDuration && (
                        <button
                          type="button"
                          aria-label={`Ajustar duración de ${positionLabel}`}
                          title="Arrastrá para ajustar la duración"
                          draggable={false}
                          className="group/resize absolute inset-y-0 right-0 z-20 flex w-3 max-w-full cursor-ew-resize touch-none select-none items-center justify-center rounded-r-md outline-none hover:bg-primary/20 focus-visible:bg-primary/20"
                          onPointerDown={(event) =>
                            startSceneResize(
                              event,
                              container.id,
                              container.durationMs
                            )
                          }
                          onPointerMove={moveSceneResize}
                          onPointerUp={finishSceneResize}
                          onPointerCancel={(event) =>
                            clearSceneResize(event.pointerId)
                          }
                          onLostPointerCapture={(event) =>
                            clearSceneResize(event.pointerId)
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              event.preventDefault();
                              event.stopPropagation();

                              const session = sceneResizeSession.current;

                              clearSceneResize();

                              if (
                                session &&
                                event.currentTarget.hasPointerCapture?.(
                                  session.pointerId
                                )
                              ) {
                                event.currentTarget.releasePointerCapture(
                                  session.pointerId
                                );
                              }

                              return;
                            }

                            if (sceneResizeSession.current) {
                              return;
                            }

                            if (
                              event.key !== 'ArrowLeft' &&
                              event.key !== 'ArrowRight'
                            ) {
                              return;
                            }

                            event.preventDefault();
                            event.stopPropagation();

                            const bounds = getSceneDurationBounds(
                              composition,
                              container.id
                            );

                            if (!bounds) {
                              return;
                            }

                            const step = event.shiftKey ? 1000 : 100;

                            const nextDurationMs = clampSceneDuration(
                              container.durationMs +
                                (event.key === 'ArrowRight' ? step : -step),
                              bounds
                            );

                            if (nextDurationMs !== container.durationMs) {
                              onChangeSceneDuration(
                                container.id,
                                nextDurationMs
                              );
                            }
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none h-5 w-1 rounded-full bg-primary group-hover/resize:brightness-125"
                          />
                        </button>
                      )}

                    {isDropTarget && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-y-0 z-10 w-1 rounded-full bg-primary ${
                          draggedIndex < index ? 'right-0' : 'left-0'
                        }`}
                      />
                    )}

                    <Popover.Root
                      modal={false}
                      onOpenChange={(open) => {
                        if (!open) {
                          setPendingDeletionId((current) =>
                            current === container.id ? null : current
                          );
                        }
                      }}
                    >
                      <Popover.Trigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className={`absolute top-0.5 z-30 size-6 ${isStatic ? contextualMenuOverlayClassName : contextualMenuSceneClassName} ${!isStatic && selected ? 'right-3' : 'right-0.5'}`}
                          aria-label={`Acciones de ${positionLabel}`}
                          title={`Acciones de ${positionLabel}`}
                          style={
                            !isStatic &&
                            displayDurationMs !== null &&
                            (displayDurationMs / 1000) * pixelsPerSecond < 40
                              ? {
                                  top: -24,
                                  left: 0,
                                  right: 'auto'
                                }
                              : undefined
                          }
                          data-container-menu={container.id}
                        >
                          <Ellipsis aria-hidden="true" className="size-4" />
                        </Button>
                      </Popover.Trigger>

                      <Popover.Portal>
                        <Popover.Content
                          aria-label={
                            pendingDeletionId === container.id
                              ? `¿Eliminar ${positionLabel}?`
                              : `Acciones de ${positionLabel}`
                          }
                          side="top"
                          align="start"
                          sideOffset={6}
                          collisionPadding={8}
                          className={`z-50 max-w-[calc(100vw-24px)] rounded-lg border bg-card p-1 text-card-foreground shadow-lg outline-none ${
                            pendingDeletionId === container.id ? 'w-60' : 'w-52'
                          }`}
                          onCloseAutoFocus={(event) => {
                            if (
                              deletionSourceRef.current !== container.id &&
                              duplicateSourceRef.current !== container.id
                            ) {
                              return;
                            }

                            deletionSourceRef.current = null;
                            duplicateSourceRef.current = null;

                            event.preventDefault();

                            containerListRef.current
                              ?.querySelector<HTMLButtonElement>(
                                'button[data-container-selector][aria-pressed="true"]'
                              )
                              ?.focus({
                                preventScroll: true
                              });
                          }}
                        >
                          {pendingDeletionId === container.id ? (
                            <ContextualDeleteConfirmation
                              title={`¿Eliminar ${positionLabel}?`}
                              description={
                                isStatic
                                  ? 'También se quitarán sus elementos.'
                                  : 'Se quitarán las capas propias de la escena. Las pistas globales se conservarán.'
                              }
                              confirmLabel={
                                isStatic ? 'Eliminar página' : 'Eliminar escena'
                              }
                              canConfirm={canDelete}
                              onConfirm={() => {
                                if (!canDeleteContainer(container.id)) {
                                  return;
                                }

                                deletionSourceRef.current = container.id;

                                onDeleteContainer(container.id);
                              }}
                            />
                          ) : (
                            <>
                              <p
                                title={positionLabel}
                                className="truncate px-2 py-1.5 text-xs text-muted-foreground"
                              >
                                {positionLabel}
                              </p>

                              {'durationMs' in container && (
                                <>
                                  <SceneDurationForm
                                    key={`${container.id}:${container.durationMs}`}
                                    durationMs={container.durationMs}
                                    disabled={!canChangeSceneDuration}
                                    onApply={(durationMs) =>
                                      onChangeSceneDuration(
                                        container.id,
                                        durationMs
                                      )
                                    }
                                  />
                                  <div className="my-1 border-t" />
                                </>
                              )}

                              <Popover.Close asChild>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="w-full justify-start gap-2"
                                  disabled={!canDuplicate}
                                  onClick={() => {
                                    duplicateSourceRef.current = container.id;

                                    onDuplicateContainer(container.id);
                                  }}
                                >
                                  <Copy aria-hidden="true" className="size-4" />

                                  {isStatic
                                    ? 'Duplicar página'
                                    : 'Duplicar escena'}
                                </Button>
                              </Popover.Close>

                              {!canDuplicate && (
                                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                  Duplicación no disponible en el estado actual.
                                </p>
                              )}

                              <div className="my-1 border-t" />

                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                disabled={!canDelete}
                                onClick={() => {
                                  setPendingDeletionId(container.id);
                                }}
                              >
                                <Trash2 aria-hidden="true" className="size-4" />

                                {isStatic
                                  ? 'Eliminar página'
                                  : 'Eliminar escena'}
                              </Button>

                              {!canDelete && (
                                <p className="px-2 py-1.5 text-xs text-muted-foreground">
                                  {containers.length === 1
                                    ? isStatic
                                      ? 'Debe quedar al menos una página.'
                                      : 'Debe quedar al menos una escena.'
                                    : 'Eliminación no disponible en el estado actual.'}
                                </p>
                              )}
                            </>
                          )}
                        </Popover.Content>
                      </Popover.Portal>
                    </Popover.Root>
                  </div>
                );
              })}

              <Button
                type="button"
                variant="outline"
                size="icon"
                className={`size-9 shrink-0 ${isStatic ? '' : 'ml-2'}`}
                aria-label={isStatic ? 'Agregar página' : 'Agregar escena'}
                title={isStatic ? 'Agregar página' : 'Agregar escena'}
                disabled={!canAddContainer}
                onClick={onAddContainer}
              >
                <Plus aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </EditorTimelineContent>
        </div>

        <div
          role="group"
          aria-label={
            isStatic ? 'Controles de visualización' : 'Controles temporales'
          }
          className={`flex min-w-0 shrink-0 flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground ${
            timelineCollapsed ? '@min-[52rem]:col-start-3' : 'desktop:mt-auto'
          }`}
        >
          {isStatic && (
            <header className="mr-auto flex shrink-0 items-center gap-2">
              <h2 className="text-[0.8125rem] font-semibold">Páginas</h2>

              <span className="text-xs text-muted-foreground">
                {containers.length} {containerLabel}
              </span>
            </header>
          )}

          {!isStatic && activeResize?.limited && (
            <span role="status" className="mr-auto text-warning">
              Límite de duración
            </span>
          )}

          {!isStatic && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
              aria-label={
                timelineCollapsed
                  ? 'Mostrar línea temporal'
                  : 'Ocultar línea temporal'
              }
              title={
                timelineCollapsed
                  ? 'Mostrar línea temporal'
                  : 'Ocultar línea temporal'
              }
              aria-controls="editor-timeline-tracks"
              aria-expanded={!timelineCollapsed}
              disabled={activeResize !== null || draggedId !== null}
              onClick={onToggleTimeline}
            >
              {timelineCollapsed ? (
                <PanelBottomOpen aria-hidden="true" className="size-4" />
              ) : (
                <PanelBottomClose aria-hidden="true" className="size-4" />
              )}
            </Button>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Pantalla completa"
            title="Ver en pantalla completa"
            className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
            disabled={
              fullscreenActive || activeResize !== null || draggedId !== null
            }
            onClick={onEnterFullscreen}
          >
            <Maximize aria-hidden="true" className="size-4" />
          </Button>

          <EditorZoomControl
            canvasZoom={canvasZoom}
            onCanvasZoomChange={onCanvasZoomChange}
            timeline={
              isStatic || timelineCollapsed
                ? undefined
                : {
                    value: timelineZoom,
                    min: MIN_TIMELINE_ZOOM,
                    max: maxTimelineZoom,
                    step: TIMELINE_ZOOM_STEP,
                    disabled: activeResize !== null,
                    canReset: requestedTimelineZoom !== DEFAULT_TIMELINE_ZOOM,
                    onChange: changeTimelineZoom
                  }
            }
          />
        </div>
      </div>
    </section>
  );
}
