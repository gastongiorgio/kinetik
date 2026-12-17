import { contextualMenuTriggerClassName } from '@/components/ui/contextual-menu-trigger';

import { useEffect, useId, useRef, useState } from 'react';

import {
  Check,
  TriangleAlert,
  Circle,
  Copy,
  Ellipsis,
  Eye,
  EyeOff,
  Image,
  Lock,
  LockOpen,
  Pencil,
  Square,
  Trash2,
  Type,
  Video,
  X
} from 'lucide-react';

import { Popover } from 'radix-ui';

import type {
  CompositionTemporalElement,
  SafeAreaEvaluationStatus
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

import { ContextualDeleteConfirmation } from '@/components/ui/contextual-delete-confirmation';

import type { ElementUpdate } from '../editor-element-update';

interface EditorLayerRowProps {
  safeAreaStatus?: SafeAreaEvaluationStatus;
  element: CompositionTemporalElement;
  selected: boolean;
  canEdit: boolean;
  onSelect: () => void;
  onDuplicate: () => void;
  onRequestDelete: () => void;
  onRestoreActionFocus: () => void;
  onUpdate: (changes: ElementUpdate) => boolean;
}

const elementIcons = {
  TEXT: Type,
  IMAGE: Image,
  VIDEO: Video,
  SHAPE: Square
};

export function EditorLayerRow({
  element,
  safeAreaStatus = 'INACTIVE',
  selected,
  canEdit,
  onSelect,
  onDuplicate,
  onRequestDelete,
  onRestoreActionFocus,
  onUpdate
}: EditorLayerRowProps) {
  const errorId = useId();

  const safeAreaMessage =
    safeAreaStatus === 'WARNING'
      ? 'Fuera de la zona segura'
      : safeAreaStatus === 'ADJUSTABLE'
        ? 'Debe respetar la zona segura'
        : safeAreaStatus === 'CONFLICT'
          ? 'No cabe en la zona segura'
          : null;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(element.name);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  const completedAction = useRef(false);

  const [confirmingDeletion, setConfirmingDeletion] = useState(false);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      editButtonRef.current?.focus();
    }
  }, [editing]);

  const Icon =
    element.type === 'SHAPE' && element.properties.shape === 'ELLIPSE'
      ? Circle
      : elementIcons[element.type];

  const name = element.name + (element.visible ? '' : ' (oculto)');

  const visibilityLabel = element.visible
    ? `Ocultar capa: ${element.name}`
    : `Mostrar capa: ${element.name}`;

  function finishEditing() {
    restoreFocus.current = true;
    setEditing(false);
    setError(null);
  }

  function saveName() {
    if (!canEdit || element.locked) {
      return;
    }

    const nextName = draft.trim();

    if (nextName.length === 0 || nextName.length > 120) {
      setError('Ingresá entre 1 y 120 caracteres.');
      inputRef.current?.focus();
      return;
    }

    if (nextName !== element.name) {
      if (
        !onUpdate({
          type: element.type,
          name: nextName
        })
      ) {
        setError('No se pudo cambiar el nombre.');
        return;
      }
    }

    finishEditing();
  }

  return (
    <div className="min-w-0 shrink-0 space-y-1">
      {editing ? (
        <form
          className="min-w-0 space-y-1"
          onSubmit={(event) => {
            event.preventDefault();
            saveName();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              finishEditing();
            }
          }}
        >
          <div className="flex min-w-0 items-center gap-1">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              disabled={!canEdit}
              aria-label="Nombre de la capa"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? errorId : undefined}
              className="h-7 min-w-0 flex-1 rounded-md border border-input bg-field-surface px-1.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
            />

            <Button
              type="submit"
              variant="ghost"
              size="icon-xs"
              disabled={!canEdit}
              aria-label="Confirmar nombre de la capa"
              title="Confirmar nombre (Enter)"
              className="text-success hover:text-success"
            >
              <Check aria-hidden="true" />
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Cancelar cambio de nombre"
              title="Cancelar (Escape)"
              onClick={finishEditing}
            >
              <X aria-hidden="true" />
            </Button>
          </div>

          {error && (
            <p id={errorId} role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
        </form>
      ) : (
        <div className="flex min-w-0 items-center gap-0.5">
          <Button
            type="button"
            size="xs"
            variant={selected ? 'default' : 'outline'}
            aria-label={name}
            aria-pressed={selected}
            data-editor-element-selection={element.id}
            title={name}
            className={`h-7 min-w-0 flex-1 justify-start gap-1.5 ${
              element.visible ? '' : 'opacity-60'
            }`}
            onClick={onSelect}
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />

            <span className="min-w-0 truncate">{name}</span>
          </Button>

          {safeAreaMessage && (
            <span
              role="img"
              aria-label={`${safeAreaMessage}: ${element.name}`}
              title={safeAreaMessage}
              data-testid="layer-safe-area-warning"
              className={`inline-flex size-4 shrink-0 items-center justify-center ${
                safeAreaStatus === 'WARNING'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-destructive'
              }`}
            >
              <TriangleAlert aria-hidden="true" className="size-3.5" />
            </span>
          )}

          <Button
            ref={editButtonRef}
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!canEdit || element.locked}
            aria-label={`Renombrar capa: ${element.name}`}
            title="Cambiar nombre de la capa"
            className="text-muted-foreground hover:text-foreground"
            onClick={() => {
              setDraft(element.name);
              setError(null);
              setEditing(true);
            }}
          >
            <Pencil aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!canEdit}
            aria-label={
              element.locked
                ? `Desbloquear capa: ${element.name}`
                : `Bloquear capa: ${element.name}`
            }
            title={element.locked ? 'Desbloquear capa' : 'Bloquear capa'}
            className={
              element.locked
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }
            onClick={() => {
              onUpdate({
                type: element.type,
                locked: !element.locked
              });
            }}
          >
            {element.locked ? (
              <Lock aria-hidden="true" />
            ) : (
              <LockOpen aria-hidden="true" />
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!canEdit}
            aria-label={visibilityLabel}
            title={element.visible ? 'Ocultar capa' : 'Mostrar capa'}
            className={
              element.visible ? 'text-foreground' : 'text-muted-foreground'
            }
            onClick={() => {
              onUpdate({
                type: element.type,
                visible: !element.visible
              });
            }}
          >
            {element.visible ? (
              <Eye aria-hidden="true" />
            ) : (
              <EyeOff aria-hidden="true" />
            )}
          </Button>

          <Popover.Root
            modal={false}
            onOpenChange={(open) => {
              if (!open) {
                setConfirmingDeletion(false);
              }
            }}
          >
            <Popover.Trigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                disabled={!canEdit}
                aria-label={`Acciones de capa: ${element.name}`}
                title="Acciones de la capa"
                data-layer-actions={element.id}
                className={contextualMenuTriggerClassName}
              >
                <Ellipsis aria-hidden="true" />
              </Button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                aria-label={
                  confirmingDeletion
                    ? '¿Eliminar capa?'
                    : `Acciones de capa: ${element.name}`
                }
                side="bottom"
                align="end"
                sideOffset={6}
                collisionPadding={8}
                className={`z-50 max-w-[calc(100vw-24px)] rounded-lg border bg-card p-1 text-card-foreground shadow-lg outline-none ${
                  confirmingDeletion ? 'w-60' : 'w-48'
                }`}
                onCloseAutoFocus={(event) => {
                  if (completedAction.current) {
                    completedAction.current = false;

                    event.preventDefault();

                    onRestoreActionFocus();
                  }
                }}
              >
                {confirmingDeletion ? (
                  <ContextualDeleteConfirmation
                    title="¿Eliminar capa?"
                    description={element.name}
                    confirmLabel="Eliminar capa"
                    canConfirm={canEdit && !element.locked}
                    onConfirm={() => {
                      if (!canEdit || element.locked) {
                        return;
                      }

                      completedAction.current = true;

                      onRequestDelete();
                    }}
                  />
                ) : (
                  <>
                    <Popover.Close asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={!canEdit || element.locked}
                        className="w-full justify-start gap-2"
                        onClick={() => {
                          if (!canEdit || element.locked) {
                            return;
                          }

                          completedAction.current = true;

                          onDuplicate();
                        }}
                      >
                        <Copy aria-hidden="true" className="size-4" />
                        Duplicar capa
                      </Button>
                    </Popover.Close>

                    <div className="my-1 border-t" />

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canEdit || element.locked}
                      className="w-full justify-start gap-2 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => {
                        setConfirmingDeletion(true);
                      }}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                      Eliminar capa
                    </Button>

                    {element.locked && (
                      <p className="px-2 py-1 text-xs text-muted-foreground">
                        Desbloqueá la capa para eliminarla.
                      </p>
                    )}
                  </>
                )}
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        </div>
      )}
    </div>
  );
}
