import { useState, type Dispatch, type ReactNode } from 'react';
import { compositionCanvasSchema } from '@kinetik/contracts';
import { Info, Save } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useMediaAssets } from '@/features/resources/hooks/use-resources';

import {
  getActiveContainer,
  getSelectedElement,
  hasUnsavedChanges,
  type EditorAction,
  type EditorState
} from '@/features/productions/editor-state';

import { EditorCanvas } from './editor-canvas';
import { EditorPropertiesPanel } from './editor-properties-panel';
import { EditorResourcePanel } from './editor-resource-panel';
import { EditorStructurePanel } from './editor-structure-panel';

interface EditorWorkspaceProps {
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
  identity,
  state,
  projectId,
  canEdit,
  dispatch,
  save
}: EditorWorkspaceProps) {
  const resources = useMediaAssets({
    projectId,
    productionId: state.productionId
  });

  const assets = resources.data ?? [];

  const { composition, revision } = state;

  const [previewBackground, setPreviewBackground] = useState<string | null>(
    null
  );

  const activeContainer = getActiveContainer(state);

  const selectedElement = getSelectedElement(state);

  const elements = activeContainer.layers.map((layer) => layer.element);

  const pendingChanges = hasUnsavedChanges(state);
  const canModifyComposition = canEdit && !save?.pending;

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

  function selectContainer(id: string) {
    dispatch({
      type: 'select-container',
      containerId: id
    });
  }

  function selectElement(id: string | null) {
    dispatch({
      type: 'select-element',
      elementId: id
    });
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:gap-1">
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
            <Save aria-hidden="true" />
            {save.pending ? 'Guardando...' : 'Guardar'}
          </Button>
        )}

        <span
          className={
            pendingChanges ? 'text-xs text-warning' : 'text-xs text-success'
          }
        >
          {pendingChanges ? 'Cambios sin guardar' : 'Todo guardado'}
        </span>

        {!canEdit && !save?.pending && (
          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
            Modo de solo lectura.
          </span>
        )}

        <details className="relative ml-auto shrink-0">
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
          <p role="alert" className="basis-full text-xs text-destructive">
            {save.error}
          </p>
        )}
      </section>

      <div className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,14rem)] desktop:grid-rows-[minmax(0,1fr)_clamp(6rem,13dvh,7rem)] desktop:items-stretch desktop:gap-0 desktop-wide:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]">
        <div className="min-w-0 md:order-3 md:col-span-2 desktop:order-0 desktop:col-span-1 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1 desktop:min-h-0">
          <EditorResourcePanel
            assets={assets}
            loading={resources.isPending || resources.isFetching}
            failed={resources.isError}
            onRetry={() => void resources.refetch()}
          />
        </div>

        <div className="min-w-0 md:order-1 desktop:order-0 desktop:col-start-2 desktop:row-start-1 desktop:min-h-0">
          <EditorCanvas
            composition={previewComposition}
            elements={elements}
            selectedElementId={state.selectedElementId}
            assets={assets}
            onSelectElement={selectElement}
          />
        </div>

        <div className="min-w-0 md:order-2 desktop:order-0 desktop:col-start-3 desktop:row-span-2 desktop:row-start-1 desktop:min-h-0">
          <EditorPropertiesPanel
            composition={composition}
            selectedElement={selectedElement}
            canEdit={canModifyComposition}
            onResizeCanvas={resizeCanvas}
            onPreviewBackground={setPreviewBackground}
            onChangeBackground={changeBackground}
            onClearSelection={() => selectElement(null)}
          />
        </div>

        <div className="min-w-0 md:order-4 md:col-span-2 desktop:order-0 desktop:col-span-1 desktop:col-start-2 desktop:row-start-2 desktop:min-h-0">
          <EditorStructurePanel
            state={state}
            onSelectContainer={selectContainer}
            onSelectElement={selectElement}
          />
        </div>
      </div>
    </div>
  );
}
