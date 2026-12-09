import { useReducer, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { isAxiosError } from 'axios';

import {
  productionSchema,
  type CompositionMode,
  type Production,
  type ProductionDraft
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';

import {
  createInitialComposition,
  type InitialCompositionProfile
} from '@/features/productions/create-initial-composition';

import {
  createEditorState,
  createEditorStateFromDraft,
  editorReducer,
  getActiveContainer,
  getSelectedElement,
  hasUnsavedChanges
} from '@/features/productions/editor-state';

import { useProduction } from '@/features/productions/hooks/use-productions';
import { useProductionDraft } from '@/features/productions/hooks/use-production-drafts';
import { useProject } from '@/features/projects/hooks/use-projects';
import { productionTypes } from '@/features/productions/production-presentation';

interface ProductionEditorPageProps {
  productionId: string;
}

type EditorSource =
  | {
      kind: 'persisted';
      draft: ProductionDraft;
    }
  | {
      kind: 'initial';
      productionId: string;
      profile: InitialCompositionProfile;
    };

interface EditorSessionProps {
  source: EditorSource;
  canEdit: boolean;
}

function initializeEditor(source: EditorSource) {
  if (source.kind === 'persisted') {
    return createEditorStateFromDraft(source.draft);
  }

  return createEditorState(
    source.productionId,
    createInitialComposition(source.profile)
  );
}

function BackToProductions({ projectId }: { projectId?: string }) {
  return (
    <Button asChild variant="outline">
      <Link
        to="/productions"
        search={{
          projectId,
          intent: undefined
        }}
      >
        Volver a producciones
      </Link>
    </Button>
  );
}

function QueryError({
  message,
  onRetry,
  retrying
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <section className="workspace-panel space-y-3 rounded-xl border bg-card p-5">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>

      <Button
        type="button"
        variant="outline"
        disabled={retrying}
        onClick={onRetry}
      >
        Reintentar
      </Button>
    </section>
  );
}

function EditorSession({ source, canEdit }: EditorSessionProps) {
  const [state, dispatch] = useReducer(editorReducer, source, initializeEditor);

  const { composition, revision } = state;

  const containers =
    composition.mode === 'STATIC' ? composition.pages : composition.scenes;

  const activeContainer = getActiveContainer(state);

  const selectedElement = getSelectedElement(state);

  const pendingChanges = hasUnsavedChanges(state);

  return (
    <div className="space-y-4">
      <section
        aria-label="Estado del borrador"
        className="workspace-panel space-y-3 rounded-xl border bg-card p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Composición</h2>

          <p role="status" className="text-sm text-muted-foreground">
            {revision === null
              ? 'Sin borrador guardado'
              : `Revisión ${revision}`}
          </p>
        </div>

        {!canEdit && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
            Modo de solo lectura.
          </p>
        )}

        <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-muted-foreground">Dimensiones</dt>

            <dd className="font-medium">
              {composition.canvas.width} × {composition.canvas.height}
            </dd>
          </div>

          <div>
            <dt className="text-muted-foreground">Modalidad</dt>

            <dd className="font-medium">
              {composition.mode === 'STATIC' ? 'Estática' : 'Temporal'}
            </dd>
          </div>

          <div>
            <dt className="text-muted-foreground">Formato de salida</dt>

            <dd className="font-medium">{composition.output.format}</dd>
          </div>

          <div>
            <dt className="text-muted-foreground">Estado</dt>

            <dd className="font-medium">
              {pendingChanges
                ? 'Cambios sin guardar'
                : 'Sin cambios pendientes'}
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section
          aria-label={composition.mode === 'STATIC' ? 'Páginas' : 'Escenas'}
          className="workspace-panel space-y-3 rounded-xl border bg-card p-5"
        >
          <h2 className="font-semibold">
            {composition.mode === 'STATIC' ? 'Páginas' : 'Escenas'}
          </h2>

          <div className="flex flex-wrap gap-2">
            {containers.map((container) => (
              <Button
                key={container.id}
                type="button"
                variant={
                  state.activeContainerId === container.id
                    ? 'default'
                    : 'outline'
                }
                aria-pressed={state.activeContainerId === container.id}
                onClick={() =>
                  dispatch({
                    type: 'select-container',
                    containerId: container.id
                  })
                }
              >
                {container.name}
              </Button>
            ))}
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-medium">
              Elementos de {activeContainer.name}
            </h3>

            {activeContainer.layers.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No hay elementos en esta composición.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {activeContainer.layers.map(({ element }) => (
                  <Button
                    key={element.id}
                    type="button"
                    variant={
                      state.selectedElementId === element.id
                        ? 'default'
                        : 'outline'
                    }
                    aria-pressed={state.selectedElementId === element.id}
                    onClick={() =>
                      dispatch({
                        type: 'select-element',
                        elementId: element.id
                      })
                    }
                  >
                    {element.name}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </section>

        <section
          aria-label="Propiedades de selección"
          className="workspace-panel space-y-3 rounded-xl border bg-card p-5"
        >
          <h2 className="font-semibold">Propiedades</h2>

          {selectedElement ? (
            <>
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-muted-foreground">Nombre</dt>

                  <dd>{selectedElement.name}</dd>
                </div>

                <div>
                  <dt className="text-muted-foreground">Posición</dt>

                  <dd>
                    X: {selectedElement.transform.x}, Y:{' '}
                    {selectedElement.transform.y}
                  </dd>
                </div>

                <div>
                  <dt className="text-muted-foreground">Tamaño</dt>

                  <dd>
                    {selectedElement.transform.width} ×{' '}
                    {selectedElement.transform.height}
                  </dd>
                </div>

                <div>
                  <dt className="text-muted-foreground">Rotación</dt>

                  <dd>{selectedElement.transform.rotation}°</dd>
                </div>

                <div>
                  <dt className="text-muted-foreground">Opacidad</dt>

                  <dd>{selectedElement.opacity * 100}%</dd>
                </div>
              </dl>

              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  dispatch({
                    type: 'select-element',
                    elementId: null
                  })
                }
              >
                Quitar selección de elemento
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ningún elemento seleccionado.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function InitialEditorSession({ production }: { production: Production }) {
  const [storyMode, setStoryMode] = useState<CompositionMode | null>(null);

  let profile: InitialCompositionProfile;

  if (production.contentType === 'REEL') {
    profile = {
      contentType: 'REEL',
      mode: 'TEMPORAL'
    };
  } else if (production.contentType === 'CAROUSEL') {
    profile = {
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    };
  } else {
    if (storyMode === null) {
      return (
        <section className="workspace-panel space-y-4 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Elegí la modalidad de la historia</h2>

          <p className="text-sm text-muted-foreground">
            Podés comenzar con una historia estática o animada.
          </p>

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStoryMode('STATIC')}
            >
              Historia estática
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => setStoryMode('TEMPORAL')}
            >
              Historia animada
            </Button>
          </div>
        </section>
      );
    }

    profile = {
      contentType: 'STORY',
      mode: storyMode
    };
  }

  return (
    <EditorSession
      source={{
        kind: 'initial',
        productionId: production.id,
        profile
      }}
      canEdit
    />
  );
}

function ProductionEditorEntry({ production }: { production: Production }) {
  const project = useProject(production.projectId);

  const draft = useProductionDraft(production.id);

  const projectMatches =
    project.data?.id.toLowerCase() === production.projectId.toLowerCase();

  const canEdit =
    project.isSuccess &&
    !project.isFetching &&
    projectMatches &&
    project.data.status === 'ACTIVE';

  const draftMissing =
    draft.isError &&
    isAxiosError(draft.error) &&
    draft.error.response?.status === 404;

  const firstDraftRequestPending =
    draft.isPending || (draft.isFetching && !draft.isFetchedAfterMount);

  return (
    <div className="space-y-4">
      <header className="workspace-panel flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div className="min-w-0 space-y-1">
          <h2 className="text-lg font-semibold wrap-break-word">
            {production.name}
          </h2>

          <p className="text-sm text-muted-foreground">
            {projectMatches ? project.data?.name : 'Proyecto no disponible'}
            {' · '}
            {productionTypes[production.contentType].label}
          </p>
        </div>

        <BackToProductions projectId={production.projectId} />
      </header>

      {project.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando proyecto...
        </p>
      ) : project.isError || !projectMatches ? (
        <QueryError
          message="No se pudo confirmar el proyecto asociado. La edición está deshabilitada."
          retrying={project.isFetching}
          onRetry={() => void project.refetch()}
        />
      ) : project.data.status === 'ARCHIVED' ? (
        <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
          El proyecto está archivado. Esta producción solo está disponible para
          consulta.
        </p>
      ) : null}

      {firstDraftRequestPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando borrador...
        </p>
      ) : draft.data &&
        draft.data.composition.contentType !== production.contentType ? (
        <QueryError
          message="El borrador no coincide con el tipo de contenido de la producción."
          retrying={draft.isFetching}
          onRetry={() => void draft.refetch()}
        />
      ) : draft.data ? (
        <>
          {draft.isError && (
            <QueryError
              message="No se pudo actualizar el borrador. Se conserva la información previamente recuperada."
              retrying={draft.isFetching}
              onRetry={() => void draft.refetch()}
            />
          )}

          <EditorSession
            source={{
              kind: 'persisted',
              draft: draft.data
            }}
            canEdit={canEdit && !draft.isError}
          />
        </>
      ) : draftMissing ? (
        canEdit && !draft.isFetching ? (
          <InitialEditorSession production={production} />
        ) : (
          <p className="text-sm text-muted-foreground">
            No hay un borrador guardado. No se puede inicializar la composición
            hasta confirmar que el proyecto está activo.
          </p>
        )
      ) : (
        <QueryError
          message="No se pudo cargar el borrador de la producción."
          retrying={draft.isFetching}
          onRetry={() => void draft.refetch()}
        />
      )}
    </div>
  );
}

function ProductionEditorContent({ productionId }: ProductionEditorPageProps) {
  const production = useProduction(productionId);

  if (production.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Consultando producción...
      </p>
    );
  }

  if (
    production.isError ||
    production.data.id.toLowerCase() !== productionId.toLowerCase()
  ) {
    return (
      <div className="space-y-4">
        <BackToProductions />

        <QueryError
          message="No se pudo consultar la producción solicitada."
          retrying={production.isFetching}
          onRetry={() => void production.refetch()}
        />
      </div>
    );
  }

  return (
    <ProductionEditorEntry
      key={production.data.id}
      production={production.data}
    />
  );
}

export function ProductionEditorPage({
  productionId
}: ProductionEditorPageProps) {
  const result = productionSchema.shape.id.safeParse(productionId);

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 p-4 sm:p-6 lg:p-8">
      <h1 className="text-2xl font-semibold tracking-tight">
        Editor de producciones
      </h1>

      {result.success ? (
        <ProductionEditorContent key={result.data} productionId={result.data} />
      ) : (
        <div className="space-y-4">
          <p role="alert" className="text-sm text-destructive">
            El identificador de la producción no es válido.
          </p>

          <BackToProductions />
        </div>
      )}
    </main>
  );
}
