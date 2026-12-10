import { useState, type FormEvent } from 'react';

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

function CanvasDimensionsForm({
  canvas,
  canEdit,
  onResize
}: {
  canvas: CompositionDocument['canvas'];
  canEdit: boolean;
  onResize: (width: number, height: number) => void;
}) {
  const [width, setWidth] = useState(String(canvas.width));
  const [height, setHeight] = useState(String(canvas.height));

  const [preset, setPreset] = useState<string>(
    canvasPresets.find(
      (item) => item.width === canvas.width && item.height === canvas.height
    )?.id ?? 'custom'
  );

  const [error, setError] = useState<string | null>(null);

  const hasChanges =
    Number(width) !== canvas.width || Number(height) !== canvas.height;

  function selectPreset(id: string) {
    setPreset(id);
    setError(null);

    const selected = canvasPresets.find((item) => item.id === id);

    if (selected && canEdit) {
      setWidth(String(selected.width));
      setHeight(String(selected.height));
      onResize(selected.width, selected.height);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canEdit || !hasChanges) {
      return;
    }

    const result = compositionCanvasSchema.safeParse({
      ...canvas,
      width: Number(width),
      height: Number(height)
    });

    if (!result.success) {
      setError('Ingresá dimensiones expresadas en números enteros positivos.');

      return;
    }

    setError(null);

    onResize(result.data.width, result.data.height);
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

        <div className="grid grid-cols-2 gap-2">
          <div className="min-w-0 space-y-1">
            <label
              htmlFor="editor-canvas-width"
              className="text-xs text-muted-foreground"
            >
              Ancho (px)
            </label>

            <input
              id="editor-canvas-width"
              type="number"
              min={1}
              step={1}
              value={width}
              aria-invalid={Boolean(error)}
              onChange={(event) => {
                setWidth(event.target.value);
                setPreset('custom');
                setError(null);
              }}
              className={dimensionFieldClassName}
            />
          </div>

          <div className="min-w-0 space-y-1">
            <label
              htmlFor="editor-canvas-height"
              className="text-xs text-muted-foreground"
            >
              Alto (px)
            </label>

            <input
              id="editor-canvas-height"
              type="number"
              min={1}
              step={1}
              value={height}
              aria-invalid={Boolean(error)}
              onChange={(event) => {
                setHeight(event.target.value);
                setPreset('custom');
                setError(null);
              }}
              className={dimensionFieldClassName}
            />
          </div>
        </div>

        {preset === 'custom' && (
          <Button
            type="submit"
            size="sm"
            className="w-full"
            disabled={!canEdit || !hasChanges}
          >
            Aplicar dimensiones
          </Button>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="text-xs text-destructive">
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
  return (
    <section
      aria-label="Propiedades de selección"
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-l desktop:bg-transparent"
    >
      <header className="shrink-0 px-3 py-2">
        <h2 className="text-[0.8125rem] font-semibold">Propiedades</h2>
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
            <p className="text-sm text-muted-foreground">
              Ningún elemento seleccionado.
            </p>

            <CanvasDimensionsForm
              key={`${composition.canvas.width}:${composition.canvas.height}`}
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
