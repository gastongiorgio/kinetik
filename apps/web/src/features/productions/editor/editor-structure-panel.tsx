import { useEffect, useRef, useState } from 'react';
import { Copy, Ellipsis, Plus, Trash2, TriangleAlert } from 'lucide-react';
import { AlertDialog, Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import {
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorStructurePanelProps {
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
}

export function EditorStructurePanel({
  state,
  canAddContainer,
  canDuplicateContainer,
  onAddContainer,
  canDeleteContainer,
  onDeleteContainer,
  onDuplicateContainer,
  canMoveContainer,
  onMoveContainer,
  onSelectContainer
}: EditorStructurePanelProps) {
  const { composition } = state;

  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const lastContainerId = containers[containers.length - 1].id;

  const containerListRef = useRef<HTMLDivElement>(null);

  const previousContainerCount = useRef(containers.length);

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

  const pendingDeletionIndex = containers.findIndex(
    (container) => container.id === pendingDeletionId
  );

  const pendingDeletion = containers[pendingDeletionIndex];

  const deletionLabel = pendingDeletion
    ? getContainerPositionLabel(composition.mode, pendingDeletionIndex)
    : isStatic
      ? 'página'
      : 'escena';

  const thumbnailScale = Math.min(
    152 / composition.canvas.width,
    84 / composition.canvas.height
  );

  const cardWidth = Math.max(64, composition.canvas.width * thumbnailScale + 4);

  useEffect(() => {
    const list = containerListRef.current;

    if (list && containers.length !== previousContainerCount.current) {
      if (
        containers.length > previousContainerCount.current &&
        state.activeContainerId === lastContainerId
      ) {
        list.scrollLeft = Math.max(0, list.scrollWidth - list.clientWidth);
      } else {
        const selected = list.querySelector('button[aria-pressed="true"]');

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
  }, [containers.length, lastContainerId, state.activeContainerId]);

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
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-t desktop:bg-transparent"
    >
      <div className="flex min-w-0 flex-col gap-2 p-3 desktop:min-h-0 desktop:gap-1 desktop:px-2.5 desktop:py-1.5">
        <header className="flex shrink-0 items-center gap-2">
          <h2 className="text-[0.8125rem] font-semibold">
            {isStatic ? 'Páginas' : 'Escenas'}
          </h2>

          <span className="text-xs text-muted-foreground">
            {containers.length} {containerLabel}
          </span>
        </header>

        <div
          ref={containerListRef}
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
          className="kinetik-editor-horizontal-scroll min-w-0 shrink-0 overflow-x-auto overflow-y-hidden"
        >
          <div className="flex w-max min-w-full items-center gap-2 px-0.5 pt-0.5 pb-2">
            {containers.map((container, index) => {
              const positionLabel = getContainerPositionLabel(
                composition.mode,
                index
              );
              const selected = container.id === state.activeContainerId;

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
                  className="relative shrink-0"
                  style={{
                    width: cardWidth,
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
                    className={`relative flex h-[5.5rem] w-full items-center justify-center overflow-hidden rounded-md border bg-field-surface p-px transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                      selected ? 'workspace-selected' : 'hover:bg-muted'
                    } ${canDrag ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{
                        backgroundColor: composition.canvas.backgroundColor
                      }}
                    />

                    <span
                      aria-hidden="true"
                      className="absolute top-1 left-1 rounded-sm bg-black/75 px-1 py-0.5 text-[0.625rem] font-medium leading-none text-white"
                    >
                      {index + 1}
                    </span>

                    {'durationMs' in container && (
                      <span className="absolute right-1 bottom-1 rounded-sm bg-black/75 px-1 py-0.5 text-[0.625rem] font-medium leading-none text-white">
                        {`${container.durationMs / 1000} s`}
                      </span>
                    )}
                  </button>

                  {isDropTarget && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute inset-y-0 z-10 w-1 rounded-full bg-primary ${
                        draggedIndex < index ? 'right-0' : 'left-0'
                      }`}
                    />
                  )}

                  <Popover.Root modal={false}>
                    <Popover.Trigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-0.5 right-0.5 size-6 bg-black/75 text-white hover:bg-black/90 hover:text-white"
                        aria-label={`Acciones de ${positionLabel}`}
                        title={`Acciones de ${positionLabel}`}
                        data-container-menu={container.id}
                      >
                        <Ellipsis aria-hidden="true" className="size-4" />
                      </Button>
                    </Popover.Trigger>

                    <Popover.Portal>
                      <Popover.Content
                        aria-label={`Acciones de ${positionLabel}`}
                        side="top"
                        align="start"
                        sideOffset={6}
                        collisionPadding={8}
                        className="z-50 w-52 rounded-lg border bg-card p-1 text-card-foreground shadow-xl outline-none"
                        onCloseAutoFocus={(event) => {
                          if (deletionSourceRef.current === container.id) {
                            event.preventDefault();
                            return;
                          }

                          if (duplicateSourceRef.current !== container.id) {
                            return;
                          }

                          duplicateSourceRef.current = null;

                          event.preventDefault();

                          containerListRef.current
                            ?.querySelector<HTMLButtonElement>(
                              'button[aria-pressed="true"]'
                            )
                            ?.focus({ preventScroll: true });
                        }}
                      >
                        <p
                          title={positionLabel}
                          className="truncate px-2 py-1.5 text-xs text-muted-foreground"
                        >
                          {positionLabel}
                        </p>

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

                            {isStatic ? 'Duplicar página' : 'Duplicar escena'}
                          </Button>
                        </Popover.Close>

                        {!canDuplicate && (
                          <p className="px-2 py-1.5 text-xs text-muted-foreground">
                            Duplicación no disponible en el estado actual.
                          </p>
                        )}

                        <div className="my-1 border-t" />

                        <Popover.Close asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={!canDelete}
                            onClick={() => {
                              deletionSourceRef.current = container.id;
                              setPendingDeletionId(container.id);
                            }}
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                            {isStatic ? 'Eliminar página' : 'Eliminar escena'}
                          </Button>
                        </Popover.Close>

                        {!canDelete && (
                          <p className="px-2 py-1.5 text-xs text-muted-foreground">
                            {containers.length === 1
                              ? isStatic
                                ? 'Debe quedar al menos una página.'
                                : 'Debe quedar al menos una escena.'
                              : 'Eliminación no disponible en el estado actual.'}
                          </p>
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
              className="size-9 shrink-0"
              aria-label={isStatic ? 'Agregar página' : 'Agregar escena'}
              title={isStatic ? 'Agregar página' : 'Agregar escena'}
              disabled={!canAddContainer}
              onClick={onAddContainer}
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      <AlertDialog.Root
        open={pendingDeletionId !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDeletionId(null);
          }
        }}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />

          <AlertDialog.Content
            className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 space-y-4 rounded-xl border bg-card p-5 text-card-foreground shadow-xl outline-none"
            onCloseAutoFocus={(event) => {
              event.preventDefault();

              const sourceId = deletionSourceRef.current;

              deletionSourceRef.current = null;

              const sourceMenu = sourceId
                ? containerListRef.current?.querySelector<HTMLButtonElement>(
                    `button[data-container-menu="${sourceId}"]`
                  )
                : null;

              const selected =
                containerListRef.current?.querySelector<HTMLButtonElement>(
                  'button[aria-pressed="true"]'
                );

              (sourceMenu ?? selected)?.focus({
                preventScroll: true
              });
            }}
          >
            <div className="flex items-center gap-2">
              <TriangleAlert
                aria-hidden="true"
                className="size-5 shrink-0 text-warning"
              />

              <AlertDialog.Title className="font-semibold">
                ¿Eliminar {deletionLabel}?
              </AlertDialog.Title>
            </div>

            <AlertDialog.Description className="text-sm text-muted-foreground">
              {isStatic
                ? 'Se eliminará la página junto con sus elementos.'
                : 'Se eliminará la escena junto con sus elementos.'}
              {
                ' Los archivos de la biblioteca se conservarán. El cambio se aplicará al borrador cuando lo guardes.'
              }
            </AlertDialog.Description>

            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <Button type="button" variant="outline" size="sm">
                  Cancelar
                </Button>
              </AlertDialog.Cancel>

              <AlertDialog.Action asChild>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={
                    !pendingDeletion || !canDeleteContainer(pendingDeletion.id)
                  }
                  onClick={() => {
                    if (
                      pendingDeletion &&
                      canDeleteContainer(pendingDeletion.id)
                    ) {
                      onDeleteContainer(pendingDeletion.id);
                    }
                  }}
                >
                  {isStatic ? 'Eliminar página' : 'Eliminar escena'}
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </section>
  );
}
