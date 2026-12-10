import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pencil, X } from 'lucide-react';

import {
  compositionCanvasSchema,
  type CompositionDocument,
  type CompositionTemporalElement
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

interface EditorPropertiesPanelProps {
  composition: CompositionDocument;
  selectedElement: CompositionTemporalElement | null;
  canEdit: boolean;
  onResizeCanvas: (width: number, height: number) => void;
  onClearSelection: () => void;
}

const elementLabels = {
  TEXT: 'Texto',
  IMAGE: 'Imagen',
  VIDEO: 'Video',
  SHAPE: 'Forma'
};

const canvasPresets = [
  {
    id: 'vertical',
    label: 'Vertical · 9:16',
    width: 1080,
    height: 1920
  },
  {
    id: 'portrait',
    label: 'Retrato · 4:5',
    width: 1080,
    height: 1350
  },
  {
    id: 'square',
    label: 'Cuadrado · 1:1',
    width: 1080,
    height: 1080
  },
  {
    id: 'horizontal',
    label: 'Horizontal · 16:9',
    width: 1920,
    height: 1080
  }
] as const;

const dimensionFieldClassName =
  'h-8 w-full min-w-0 rounded-md border border-input bg-field-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

type CanvasDimension = 'width' | 'height';

const canvasDimensions = [
  {
    id: 'width',
    label: 'Ancho (px)',
    action: 'ancho'
  },
  {
    id: 'height',
    label: 'Alto (px)',
    action: 'alto'
  }
] as const;

function CanvasDimensionsForm({
  canvas,
  canEdit,
  onResize
}: {
  canvas: CompositionDocument['canvas'];
  canEdit: boolean;
  onResize: (width: number, height: number) => void;
}) {
  const [editing, setEditing] = useState<CanvasDimension | null>(null);

  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const widthButtonRef = useRef<HTMLButtonElement>(null);
  const heightButtonRef = useRef<HTMLButtonElement>(null);

  const restoreFocus = useRef<CanvasDimension | null>(null);

  const matchingPreset = canvasPresets.find(
    (item) => item.width === canvas.width && item.height === canvas.height
  );

  const preset = editing ? 'custom' : (matchingPreset?.id ?? 'custom');

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
      return;
    }

    if (restoreFocus.current) {
      const target = restoreFocus.current;

      restoreFocus.current = null;

      if (target === 'width') {
        widthButtonRef.current?.focus();
      } else {
        heightButtonRef.current?.focus();
      }
    }
  }, [editing]);

  function startEditing(dimension: CanvasDimension) {
    if (!canEdit) {
      return;
    }

    setDraft(String(canvas[dimension]));
    setError(null);
    setEditing(dimension);
  }

  function finishEditing() {
    restoreFocus.current = editing;
    setError(null);
    setEditing(null);
  }

  function selectPreset(id: string) {
    if (!canEdit) {
      return;
    }

    if (id === 'custom') {
      startEditing('width');
      return;
    }

    const selected = canvasPresets.find((item) => item.id === id);

    if (!selected) {
      return;
    }

    restoreFocus.current = null;
    setEditing(null);
    setError(null);

    if (selected.width !== canvas.width || selected.height !== canvas.height) {
      onResize(selected.width, selected.height);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canEdit || !editing) {
      return;
    }

    const value = Number(draft);

    const result = compositionCanvasSchema.safeParse({
      ...canvas,
      [editing]: value
    });

    if (
      !/^\d+$/.test(draft.trim()) ||
      !Number.isSafeInteger(value) ||
      !result.success
    ) {
      setError('Ingresá dimensiones expresadas en números enteros positivos.');

      inputRef.current?.focus();
      return;
    }

    finishEditing();

    if (
      result.data.width !== canvas.width ||
      result.data.height !== canvas.height
    ) {
      onResize(result.data.width, result.data.height);
    }
  }

  return (
    <form
      aria-label="Dimensiones de la composición"
      onSubmit={handleSubmit}
      noValidate
      className="space-y-3"
    >
      <fieldset disabled={!canEdit} className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">
          Dimensiones del lienzo
        </legend>

        <div className="space-y-1">
          <label
            htmlFor="editor-canvas-preset"
            className="text-xs text-muted-foreground"
          >
            Formato del lienzo
          </label>

          <select
            id="editor-canvas-preset"
            value={preset}
            onChange={(event) => selectPreset(event.target.value)}
            className={dimensionFieldClassName}
          >
            {canvasPresets.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}

            <option value="custom">Personalizado</option>
          </select>
        </div>

        <div
          className={
            editing ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'
          }
        >
          {canvasDimensions.map((dimension) => (
            <div key={dimension.id} className="min-w-0 space-y-1">
              <p
                id={`editor-canvas-${dimension.id}-label`}
                className="text-xs text-muted-foreground"
              >
                {dimension.label}
              </p>

              {editing === dimension.id ? (
                <div className="flex min-w-0 items-center gap-1">
                  <input
                    ref={inputRef}
                    type="text"
                    inputMode="numeric"
                    aria-labelledby={`editor-canvas-${dimension.id}-label`}
                    aria-invalid={Boolean(error)}
                    aria-describedby={
                      error ? 'editor-canvas-dimension-error' : undefined
                    }
                    value={draft}
                    onChange={(event) => {
                      setDraft(event.target.value);
                      setError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        finishEditing();
                      }
                    }}
                    className={dimensionFieldClassName}
                  />

                  <Button
                    type="submit"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Guardar ${dimension.action}`}
                    title={`Guardar ${dimension.action} (Enter)`}
                    className="shrink-0 text-success hover:text-success"
                  >
                    <Check aria-hidden="true" />
                  </Button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Cancelar edición del ${dimension.action}`}
                    title="Cancelar (Escape)"
                    onClick={finishEditing}
                    className="shrink-0 text-muted-foreground"
                  >
                    <X aria-hidden="true" />
                  </Button>
                </div>
              ) : (
                <div className="flex min-w-0 items-center gap-1">
                  <span className="text-sm font-medium tabular-nums">
                    {canvas[dimension.id]}
                  </span>

                  <Button
                    ref={
                      dimension.id === 'width'
                        ? widthButtonRef
                        : heightButtonRef
                    }
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={!canEdit}
                    aria-label={`Editar ${dimension.action}`}
                    title={`Editar ${dimension.action}`}
                    onClick={() => startEditing(dimension.id)}
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      </fieldset>

      {error && (
        <p
          id="editor-canvas-dimension-error"
          role="alert"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      )}

      {canEdit && (
        <p className="text-xs text-muted-foreground">
          Los elementos conservarán su posición y tamaño. Algunos podrían quedar
          fuera del nuevo lienzo.
        </p>
      )}
    </form>
  );
}

export function EditorPropertiesPanel({
  composition,
  selectedElement,
  canEdit,
  onResizeCanvas,
  onClearSelection
}: EditorPropertiesPanelProps) {
  const panelTitle = selectedElement
    ? {
        TEXT: 'Ajustes del texto',
        IMAGE: 'Ajustes de la imagen',
        VIDEO: 'Ajustes del video',
        SHAPE: 'Ajustes de la forma'
      }[selectedElement.type]
    : 'Ajustes del lienzo';

  return (
    <section
      aria-label="Propiedades de selección"
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-l desktop:bg-transparent"
    >
      <header className="shrink-0 px-3 py-2">
        <h2 className="text-[0.8125rem] font-semibold">{panelTitle}</h2>
      </header>

      <div className="space-y-4 p-4 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:overscroll-contain desktop:px-2.5 desktop:pt-1 desktop:pb-2.5">
        {selectedElement ? (
          <>
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Nombre</dt>

                <dd className="font-medium wrap-break-word">
                  {selectedElement.name}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Tipo</dt>

                <dd>{elementLabels[selectedElement.type]}</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Posición</dt>

                <dd>
                  X: {selectedElement.transform.x}, Y:{' '}
                  {selectedElement.transform.y}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Tamaño</dt>

                <dd>
                  {selectedElement.transform.width} ×{' '}
                  {selectedElement.transform.height}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Rotación</dt>

                <dd>{selectedElement.transform.rotation}°</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Opacidad</dt>

                <dd>{selectedElement.opacity * 100}%</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">Visibilidad</dt>

                <dd>{selectedElement.visible ? 'Visible' : 'Oculto'}</dd>
              </div>
            </dl>

            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full whitespace-normal"
              onClick={onClearSelection}
            >
              Quitar selección de elemento
            </Button>
          </>
        ) : (
          <>
            <CanvasDimensionsForm
              canvas={composition.canvas}
              canEdit={canEdit}
              onResize={onResizeCanvas}
            />

            <dl className="space-y-3 border-t pt-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">
                  Color de fondo
                </dt>

                <dd className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-5 rounded border"
                    style={{
                      backgroundColor: composition.canvas.backgroundColor
                    }}
                  />

                  {composition.canvas.backgroundColor}
                </dd>
              </div>

              {composition.mode === 'TEMPORAL' && (
                <div>
                  <dt className="text-xs text-muted-foreground">
                    Fotogramas por segundo
                  </dt>

                  <dd>{composition.timing.fps} FPS</dd>
                </div>
              )}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
