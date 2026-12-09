import type { Dispatch } from 'react';

import './editor-layout.css';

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
}

export function EditorWorkspace({
  state,
  projectId,
  canEdit,
  dispatch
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
    <div className="kinetik-editor-workspace min-w-0 space-y-3">
      <section
        aria-label="Estado del borrador"
        className="kinetik-editor-status workspace-panel flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-toolbar px-4 py-3 text-sm"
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

        {!canEdit && (
          <span className="rounded-md border border-warning/30 bg-warning/10 px-2 py-1 text-xs text-warning">
            Modo de solo lectura.
          </span>
        )}
      </section>

      <div className="kinetik-editor-grid grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)] xl:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,14rem)] 2xl:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_minmax(0,16rem)]">
        <div className="kinetik-editor-resources-slot min-w-0 md:order-3 md:col-span-2 xl:order-none xl:col-span-1">
          <EditorResourcePanel
            assets={assets}
            loading={resources.isPending || resources.isFetching}
            failed={resources.isError}
            onRetry={() => void resources.refetch()}
          />
        </div>

        <div className="kinetik-editor-canvas-slot min-w-0 md:order-1 xl:order-none">
          <EditorCanvas
            composition={composition}
            elements={elements}
            selectedElementId={state.selectedElementId}
            assets={assets}
            onSelectElement={selectElement}
          />
        </div>

        <div className="kinetik-editor-properties-slot min-w-0 md:order-2 xl:order-none">
          <EditorPropertiesPanel
            composition={composition}
            selectedElement={selectedElement}
            onClearSelection={() => selectElement(null)}
          />
        </div>

        <div className="kinetik-editor-structure-slot min-w-0 md:order-4 md:col-span-2 xl:order-none xl:col-start-2">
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
