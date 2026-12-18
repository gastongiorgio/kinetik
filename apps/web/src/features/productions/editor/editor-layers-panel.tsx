import { useId, useRef, useState } from 'react';

import { ChevronDown, GripVertical, Layers } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { evaluateSafeArea, resolveSafeAreaPolicy } from '@kinetik/contracts';

import { EditorLayerRow } from './editor-layer-row';

import type { ElementUpdate } from '../editor-element-update';

import {
  getActiveContainer,
  getActiveVisualLayers,
  findGlobalVisualLayer,
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorLayersPanelProps {
  state: EditorState;
  canEdit: boolean;
  onUpdateElement: (elementId: string, changes: ElementUpdate) => boolean;
  onSelectElement: (id: string) => void;
  onDuplicateLayer: (containerId: string, elementId: string) => void;
  onDeleteLayer: (containerId: string, elementId: string) => void;
  onMoveLayer: (
    containerId: string,
    elementId: string,
    targetElementId: string
  ) => void;
}

interface LayerDragSession {
  containerId: string;
  elementId: string;
}

const LAYER_DRAG_TYPE = 'application/x-kinetik-layer';

export function EditorLayersPanel({
  state,
  canEdit,
  onUpdateElement,
  onSelectElement,
  onMoveLayer,
  onDeleteLayer,
  onDuplicateLayer
}: EditorLayersPanelProps) {
  const [expanded, setExpanded] = useState(true);

  const contentId = useId();

  const panelRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLButtonElement>(null);

  const activeContainer = getActiveContainer(state);

  const visualLayers = getActiveVisualLayers(state);

  function isGlobalLayer(elementId: string): boolean {
    return findGlobalVisualLayer(state.composition, elementId) !== null;
  }

  function requestDeletion(elementId: string) {
    const element = visualLayers.find(
      (layer) => layer.element.id === elementId
    )?.element;

    if (!canEdit || !element || element.locked) {
      return;
    }

    onDeleteLayer(activeContainer.id, elementId);
  }

  function requestDuplication(elementId: string) {
    const element = visualLayers.find(
      (layer) => layer.element.id === elementId
    )?.element;

    if (!canEdit || !element || element.locked) {
      return;
    }

    onDuplicateLayer(activeContainer.id, elementId);
  }

  function restoreLayerActionFocus() {
    const selectedButton = panelRef.current?.querySelector<HTMLButtonElement>(
      'button[data-editor-element-selection][aria-pressed="true"]'
    );

    (selectedButton ?? headerRef.current)?.focus({
      preventScroll: true
    });
  }

  const containers =
    state.composition.mode === 'STATIC'
      ? state.composition.pages
      : state.composition.scenes;

  const positionLabel = getContainerPositionLabel(
    state.composition.mode,
    containers.findIndex((container) => container.id === activeContainer.id)
  );

  // La composicion almacena las capas de atras hacia adelante.
  // El panel las muestra de adelante hacia atras.

  const orderedLayers = [...visualLayers].reverse();

  const canReorder = canEdit && orderedLayers.length > 1;

  const dragSourceRef = useRef<LayerDragSession | null>(null);

  const [draggedLayer, setDraggedLayer] = useState<LayerDragSession | null>(
    null
  );

  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const draggedIndex =
    canReorder && draggedLayer?.containerId === activeContainer.id
      ? orderedLayers.findIndex(
          (layer) => layer.element.id === draggedLayer.elementId
        )
      : -1;

  function resetDrag() {
    dragSourceRef.current = null;
    setDraggedLayer(null);
    setDropTargetId(null);
  }

  function canDropLayer(targetElementId: string): boolean {
    const source = dragSourceRef.current;

    return (
      canReorder &&
      source !== null &&
      source.containerId === activeContainer.id &&
      source.elementId !== targetElementId &&
      isGlobalLayer(source.elementId) === isGlobalLayer(targetElementId) &&
      orderedLayers.some(
        (layer) =>
          layer.element.id === source.elementId && !layer.element.locked
      ) &&
      orderedLayers.some((layer) => layer.element.id === targetElementId)
    );
  }

  return (
    <section
      ref={panelRef}
      aria-label="Capas"
      className="min-w-0 space-y-1.5 border-t pt-2 desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col desktop:gap-1.5 desktop:space-y-0"
    >
      <button
        ref={headerRef}
        type="button"
        aria-label="Capas"
        aria-expanded={expanded}
        aria-controls={contentId}
        onClick={() => {
          resetDrag();
          setExpanded((current) => !current);
        }}
        className="flex w-full shrink-0 items-center gap-2 rounded-md px-1 py-1 text-left text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Layers aria-hidden="true" className="size-4 shrink-0" />

        <span>Capas</span>

        <span className="text-xs text-muted-foreground" aria-hidden="true">
          {visualLayers.length}
        </span>

        <ChevronDown
          aria-hidden="true"
          className={`ml-auto size-4 shrink-0 text-muted-foreground transition-transform ${
            expanded ? '' : '-rotate-90'
          }`}
        />
      </button>

      <div
        id={contentId}
        hidden={!expanded}
        className={
          expanded
            ? 'desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col'
            : undefined
        }
      >
        {expanded && (
          <div className="min-w-0 space-y-1.5 desktop:flex desktop:min-h-0 desktop:flex-1 desktop:flex-col desktop:gap-1.5 desktop:space-y-0">
            <h3
              title={`Elementos de ${positionLabel}`}
              className="shrink-0 truncate text-xs text-muted-foreground"
            >
              Elementos de {positionLabel}
            </h3>

            {orderedLayers.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No hay elementos en esta composición.
              </p>
            ) : (
              <div
                role="group"
                aria-label={`Elementos de ${positionLabel}`}
                className="kinetik-editor-scroll flex min-w-0 flex-col gap-1 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:overscroll-contain"
                onDragOver={(event) => {
                  if (
                    !canReorder ||
                    dragSourceRef.current?.containerId !== activeContainer.id
                  ) {
                    return;
                  }

                  const list = event.currentTarget;

                  const bounds = list.getBoundingClientRect();

                  const edge = Math.min(32, bounds.height / 4);

                  if (edge <= 0) {
                    return;
                  }

                  // Facilitar el desplazamiento en listas largas.

                  if (event.clientY < bounds.top + edge) {
                    list.scrollTop -= 12;
                  } else if (event.clientY > bounds.bottom - edge) {
                    list.scrollTop += 12;
                  }
                }}
              >
                {orderedLayers.map(({ element }, index) => {
                  const previous = orderedLayers[index - 1];
                  const next = orderedLayers[index + 1];

                  const globalLayer = isGlobalLayer(element.id);

                  const canDrag =
                    canReorder &&
                    !element.locked &&
                    orderedLayers.some(
                      (layer) =>
                        layer.element.id !== element.id &&
                        isGlobalLayer(layer.element.id) === globalLayer
                    );

                  const dragging = draggedIndex === index;

                  const isDropTarget =
                    draggedIndex !== -1 &&
                    draggedIndex !== index &&
                    dropTargetId === element.id;

                  return (
                    <div
                      key={element.id}
                      data-editor-layer-row={element.id}
                      className={`relative flex min-w-0 shrink-0 items-start gap-0.5 ${
                        dragging ? 'opacity-50' : ''
                      }`}
                      onDragOver={(event) => {
                        if (!canDropLayer(element.id)) {
                          setDropTargetId(null);
                          return;
                        }

                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'move';

                        setDropTargetId(element.id);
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
                          current === element.id ? null : current
                        );
                      }}
                      onDrop={(event) => {
                        const source = dragSourceRef.current;

                        if (!source) {
                          return;
                        }

                        event.preventDefault();

                        if (canDropLayer(element.id)) {
                          onMoveLayer(
                            source.containerId,
                            source.elementId,
                            element.id
                          );
                        }

                        resetDrag();
                      }}
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={`Reordenar capa: ${element.name}`}
                        title={
                          element.locked
                            ? 'Desbloqueá la capa para reordenarla.'
                            : 'Arrastrá para cambiar el orden de la capa.'
                        }
                        aria-keyshortcuts={
                          canDrag ? 'ArrowUp ArrowDown' : undefined
                        }
                        disabled={!canDrag}
                        draggable={canDrag}
                        className="h-7 w-5 shrink-0 cursor-grab text-muted-foreground active:cursor-grabbing disabled:cursor-default"
                        onDragStart={(event) => {
                          if (!canDrag) {
                            event.preventDefault();
                            return;
                          }

                          event.stopPropagation();

                          event.dataTransfer.effectAllowed = 'move';

                          event.dataTransfer.setData(
                            LAYER_DRAG_TYPE,
                            element.id
                          );

                          const session = {
                            containerId: activeContainer.id,
                            elementId: element.id
                          };

                          dragSourceRef.current = session;

                          setDraggedLayer(session);
                          setDropTargetId(null);
                        }}
                        onDragEnd={resetDrag}
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            resetDrag();
                            return;
                          }

                          if (
                            !canDrag ||
                            dragSourceRef.current ||
                            event.altKey ||
                            event.ctrlKey ||
                            event.metaKey ||
                            event.shiftKey
                          ) {
                            return;
                          }

                          // Con el foco en el asa, las flechas
                          // cambian el orden, no las coordenadas.

                          if (
                            event.key !== 'ArrowUp' &&
                            event.key !== 'ArrowDown'
                          ) {
                            return;
                          }

                          event.preventDefault();
                          event.stopPropagation();

                          const target =
                            event.key === 'ArrowUp' ? previous : next;

                          if (
                            target &&
                            isGlobalLayer(target.element.id) === globalLayer
                          ) {
                            onMoveLayer(
                              activeContainer.id,
                              element.id,
                              target.element.id
                            );
                          }
                        }}
                      >
                        <GripVertical aria-hidden="true" className="size-4" />
                      </Button>

                      <div className="min-w-0 flex-1">
                        <EditorLayerRow
                          element={element}
                          safeAreaStatus={
                            element.visible && element.opacity > 0
                              ? evaluateSafeArea({
                                  canvas: state.composition.canvas,
                                  safeArea: state.composition.safeArea,
                                  transform: element.transform,
                                  policy: resolveSafeAreaPolicy(
                                    element.type,
                                    element.safeAreaPolicy,
                                    state.composition.safeArea.defaultPolicy
                                  )
                                }).status
                              : 'INACTIVE'
                          }
                          selected={state.selectedElementId === element.id}
                          canEdit={canEdit}
                          onRestoreActionFocus={restoreLayerActionFocus}
                          onDuplicate={() => requestDuplication(element.id)}
                          onSelect={() => onSelectElement(element.id)}
                          onRequestDelete={() => requestDeletion(element.id)}
                          onUpdate={(changes) =>
                            onUpdateElement(element.id, changes)
                          }
                        />
                      </div>

                      {isDropTarget && (
                        <span
                          aria-hidden="true"
                          data-testid="layer-drop-indicator"
                          className={`pointer-events-none absolute inset-x-0 z-10 h-0.5 rounded-full bg-primary ${
                            draggedIndex < index ? '-bottom-0.5' : '-top-0.5'
                          }`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
