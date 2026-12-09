import type { Dispatch } from 'react';
import { Save } from 'lucide-react';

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

  const activeContainer = getActiveContainer(state);

  const selectedElement = getSelectedElement(state);

  const elements = activeContainer.layers.map((layer) => layer.element);

  const pendingChanges = hasUnsavedChanges(state);
  const canModifyComposition = canEdit && !save?.pending;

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
    <div className="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:gap-2">
      <section
        aria-label="Estado del borrador"
        className="workspace-panel flex shrink-0 flex-wrap items-center gap-x-3.5 gap-y-1.5 rounded-xl border bg-toolbar px-3 py-2 text-xs"
      >
        <h2 className="font-semibold">Composición</h2>

        <span>
          {composition.canvas.width} × {composition.canvas.height}
        </span>

        <span>{composition.mode === 'STATIC' ? 'Estática' : 'Temporal'}</span>

        <span>{composition.output.format}</span>

        <span role="status" className="text-xs text-muted-foreground">
          {revision === null ? 'Sin borrador guardado' : `Revisión ${revision}`}
        </span>

        <span
          className={
            pendingChanges ? 'text-xs text-warning' : 'text-xs text-success'
          }
        >
          {pendingChanges ? 'Cambios sin guardar' : 'Sin cambios pendientes'}
        </span>

        {!canEdit && !save?.pending && (
          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
            Modo de solo lectura.
          </span>
        )}

        {save && (
          <Button
            type="button"
            size="sm"
            className="ml-auto"
            disabled={
              !canEdit || !pendingChanges || save.pending || save.blocked
            }
            onClick={save.onSave}
          >
            <Save aria-hidden="true" />
            {save.pending ? 'Guardando...' : 'Guardar borrador'}
          </Button>
        )}

        {save?.error && (
          <p role="alert" className="basis-full text-xs text-destructive">
            {save.error}
          </p>
        )}
      </section>

      <div className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] desktop:min-h-72 desktop:flex-1 desktop:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,14rem)] desktop:grid-rows-[minmax(0,1fr)_clamp(7.5rem,20dvh,10rem)] desktop:items-stretch desktop:gap-2 desktop-wide:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]">
        <div className="min-w-0 md:order-3 md:col-span-2 desktop:order-0 desktop:col-span-1 desktop:col-start-1 desktop:row-start-1 desktop:min-h-0">
          <EditorResourcePanel
            assets={assets}
            loading={resources.isPending || resources.isFetching}
            failed={resources.isError}
            onRetry={() => void resources.refetch()}
          />
        </div>

        <div className="min-w-0 md:order-1 desktop:order-0 desktop:col-start-2 desktop:row-start-1 desktop:min-h-0">
          <EditorCanvas
            composition={composition}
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
            onClearSelection={() => selectElement(null)}
          />
        </div>

        <div className="min-w-0 md:order-4 md:col-span-2 desktop:order-0 desktop:col-start-1 desktop:row-start-2 desktop:min-h-0">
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
