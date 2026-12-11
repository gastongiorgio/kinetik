import { useEffect, useRef } from 'react';
import { Copy, Ellipsis, Plus } from 'lucide-react';
import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import {
  getContainerPositionLabel,
  type EditorState
} from '@/features/productions/editor-state';

interface EditorStructurePanelProps {
  state: EditorState;
  canAddContainer: boolean;
  canDuplicateContainer: (id: string) => boolean;
  onAddContainer: () => void;
  onDuplicateContainer: (id: string) => void;
  onSelectContainer: (id: string) => void;
}

export function EditorStructurePanel({
  state,
  canAddContainer,
  canDuplicateContainer,
  onAddContainer,
  onDuplicateContainer,
  onSelectContainer
}: EditorStructurePanelProps) {
  const { composition } = state;

  const isStatic = composition.mode === 'STATIC';

  const containers = isStatic ? composition.pages : composition.scenes;

  const lastContainerId = containers[containers.length - 1].id;

  const containerListRef = useRef<HTMLDivElement>(null);

  const previousContainerCount = useRef(containers.length);

  const duplicateSourceRef = useRef<string | null>(null);

  const thumbnailScale = Math.min(
    152 / composition.canvas.width,
    84 / composition.canvas.height
  );

  const cardWidth = Math.max(64, composition.canvas.width * thumbnailScale + 4);

  useEffect(() => {
    const list = containerListRef.current;

    if (list && containers.length > previousContainerCount.current) {
      if (state.activeContainerId === lastContainerId) {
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

              return (
                <div
                  key={container.id}
                  className="relative shrink-0"
                  style={{ width: cardWidth }}
                >
                  <button
                    type="button"
                    aria-label={positionLabel}
                    aria-pressed={selected}
                    title={positionLabel}
                    onClick={() => onSelectContainer(container.id)}
                    className={`relative flex h-[5.5rem] w-full items-center justify-center overflow-hidden rounded-md border bg-field-surface p-px transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring ${
                      selected ? 'workspace-selected' : 'hover:bg-muted'
                    }`}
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

                  <Popover.Root modal={false}>
                    <Popover.Trigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute top-0.5 right-0.5 size-6 bg-black/75 text-white hover:bg-black/90 hover:text-white"
                        aria-label={`Acciones de ${positionLabel}`}
                        title={`Acciones de ${positionLabel}`}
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
    </section>
  );
}
