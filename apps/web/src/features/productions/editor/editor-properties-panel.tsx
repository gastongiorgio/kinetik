import type {
  CompositionDocument,
  CompositionTemporalElement
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

interface EditorPropertiesPanelProps {
  composition: CompositionDocument;
  selectedElement: CompositionTemporalElement | null;
  onClearSelection: () => void;
}

const elementLabels = {
  TEXT: 'Texto',
  IMAGE: 'Imagen',
  VIDEO: 'Video',
  SHAPE: 'Forma'
};

export function EditorPropertiesPanel({
  composition,
  selectedElement,
  onClearSelection
}: EditorPropertiesPanelProps) {
  return (
    <section
      aria-label="Propiedades de selección"
      className="workspace-panel min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col"
    >
      <header className="workspace-panel-header shrink-0 px-3 py-2">
        <h2 className="text-[0.8125rem] font-semibold">Propiedades</h2>
      </header>

      <div className="space-y-4 p-4 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:p-2.5">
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

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">
                  Ancho del lienzo
                </dt>

                <dd>{composition.canvas.width} px</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Alto del lienzo
                </dt>

                <dd>{composition.canvas.height} px</dd>
              </div>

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
