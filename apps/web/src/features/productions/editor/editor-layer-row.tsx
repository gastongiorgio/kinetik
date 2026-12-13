import { useEffect, useId, useRef, useState } from 'react';

import {
  Check,
  Circle,
  Eye,
  EyeOff,
  Image,
  Pencil,
  Square,
  Type,
  Video,
  X
} from 'lucide-react';

import type { CompositionTemporalElement } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

import type { ElementUpdate } from '../editor-element-update';

interface EditorLayerRowProps {
  element: CompositionTemporalElement;
  selected: boolean;
  canEdit: boolean;
  onSelect: () => void;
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
  selected,
  canEdit,
  onSelect,
  onUpdate
}: EditorLayerRowProps) {
  const errorId = useId();

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(element.name);
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const editButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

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
    if (!canEdit) {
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

          <Button
            ref={editButtonRef}
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={!canEdit}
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
        </div>
      )}
    </div>
  );
}
