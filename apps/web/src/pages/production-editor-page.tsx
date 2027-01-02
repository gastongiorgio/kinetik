import { useEffect, useReducer, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { isAxiosError } from 'axios';
import { ArrowLeft } from 'lucide-react';

import {
  productionSchema,
  productionDraftRevisionSchema,
  type Production,
  type ProductionDraft
} from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { NotificationToast } from '@/components/ui/notification-toast';

import type { EditorQueryFailure } from '@/features/productions/editor/editor-query-notifications';

import {
  createEditorComposition,
  type InitialCompositionProfile
} from '@/features/productions/create-initial-composition';

import {
  createEditorState,
  createEditorStateFromDraft,
  editorReducer,
  hasUnsavedChanges,
  normalizeDraftVisualTracks
} from '@/features/productions/editor-state';

import { ProductionRenameForm } from '@/features/productions/components/production-rename-form';
import { EditorWorkspace } from '@/features/productions/editor/editor-workspace';
import { EditorRenderActions } from '@/features/productions/editor/editor-render-actions';
import { EditorNavigationGuard } from '@/features/productions/editor/editor-navigation-guard';
import { EditorRevisionConflict } from '@/features/productions/editor/editor-revision-conflict';

import { useProduction } from '@/features/productions/hooks/use-productions';
import {
  useCreateProductionDraft,
  useProductionDraft,
  useUpdateProductionDraft
} from '@/features/productions/hooks/use-production-drafts';
import { useProject } from '@/features/projects/hooks/use-projects';
import { productionTypes } from '@/features/productions/production-presentation';

interface ProductionEditorPageProps {
  productionId: string;
  initialJobId?: string;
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
  initialJobId?: string;
  queryFailures: readonly EditorQueryFailure[];
  source: EditorSource;
  production: Production;
  projectName: string;
  projectId: string;
  canEdit: boolean;
  draft: ReturnType<typeof useProductionDraft>;
  draftMissing: boolean;
  draftMismatch: boolean;
}

function initializeEditor(source: EditorSource) {
  if (source.kind === 'persisted') {
    return createEditorStateFromDraft(
      normalizeDraftVisualTracks(source.draft, () => crypto.randomUUID())
    );
  }

  return createEditorState(
    source.productionId,
    createEditorComposition(source.profile)
  );
}

function BackToProductions({ projectId }: { projectId?: string }) {
  return (
    <Button asChild size="icon" variant="ghost" className="shrink-0">
      <Link
        to="/productions"
        search={{
          projectId,
          intent: undefined
        }}
        aria-label="Volver a Contenido"
        title="Volver a Contenido"
      >
        <ArrowLeft aria-hidden="true" />
      </Link>
    </Button>
  );
}

function EditorIdentity({
  production,
  projectName,
  canRename
}: {
  production: Production;
  projectName: string;
  canRename: boolean;
}) {
  return (
    <div className="flex min-w-0 max-w-full items-center gap-2">
      <BackToProductions projectId={production.projectId} />

      <div className="min-w-0 max-w-md">
        <ProductionRenameForm
          key={production.id}
          production={production}
          canRename={canRename}
          asHeading
        />

        <p
          title={`${projectName} · ${productionTypes[production.contentType].label}`}
          className="truncate text-xs text-muted-foreground"
        >
          {projectName}
          {' · '}
          {productionTypes[production.contentType].label}
        </p>
      </div>
    </div>
  );
}

function QueryError({
  message,
  onRetry,
  retrying,
  floating = false
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
  floating?: boolean;
}) {
  if (floating) {
    return (
      <NotificationToast
        tone="error"
        message={message}
        action={{
          label: 'Reintentar',
          disabled: retrying,
          onClick: onRetry
        }}
      />
    );
  }

  return (
    <section className="workspace-panel space-y-3 rounded-xl border bg-card p-4">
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

function EditorSession({
  initialJobId,
  queryFailures,
  source,
  production,
  projectName,
  projectId,
  canEdit,
  draft,
  draftMissing,
  draftMismatch
}: EditorSessionProps) {
  const [state, dispatch] = useReducer(editorReducer, source, initializeEditor);

  const createDraft = useCreateProductionDraft();
  const updateDraft = useUpdateProductionDraft();

  const savingRef = useRef(false);

  const [saving, setSaving] = useState(false);

  const [savedNoticeRevision, setSavedNoticeRevision] = useState<number | null>(
    null
  );

  useEffect(() => {
    if (savedNoticeRevision === null) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setSavedNoticeRevision(null);
    }, 3000);

    return () => window.clearTimeout(timeout);
  }, [savedNoticeRevision]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveBlock, setSaveBlock] = useState<'revision' | 'terminal' | null>(
    null
  );

  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const saveBlocked = saveBlock !== null;

  const remoteDraftChanged =
    draft.data !== undefined && draft.data.revision !== state.revision;

  const draftHasError =
    draft.isError && !(state.revision === null && draftMissing && !draft.data);

  const recoverableConflict = saveBlock === 'revision' || remoteDraftChanged;

  const remoteDraft = draft.data;

  const recoveryReady =
    recoverableConflict &&
    draft.isSuccess &&
    !draft.isFetching &&
    !draftMismatch &&
    remoteDraft !== undefined &&
    remoteDraft.revision > (state.revision ?? 0);

  const dirty = hasUnsavedChanges(state);

  const canKeepLocal =
    recoveryReady &&
    dirty &&
    canEdit &&
    saveBlock !== 'terminal' &&
    remoteDraft !== undefined &&
    productionDraftRevisionSchema.safeParse(remoteDraft.revision + 1).success;

  const sessionCanEdit =
    canEdit &&
    !saveBlocked &&
    !draftMismatch &&
    !remoteDraftChanged &&
    !draft.isFetching &&
    !draftHasError;

  const sessionFailures = [...queryFailures];

  if (draftHasError && !draftMismatch && !saving && !recoverableConflict) {
    sessionFailures.push({
      id: 'draft',
      label: 'borrador',
      message:
        'No se pudo actualizar el borrador. Se conserva la información previamente recuperada.',
      retrying: draft.isFetching,
      onRetry: () => void draft.refetch()
    });
  }

  async function refreshRevision() {
    setRecoveryError(null);

    const result = await draft.refetch();

    if (
      !result.isSuccess ||
      !result.data ||
      result.data.revision <= (state.revision ?? 0) ||
      result.data.composition.contentType !== state.composition.contentType
    ) {
      setRecoveryError(
        'No pudimos encontrar la última versión. Tu trabajo sigue aquí. Podés volver a intentarlo.'
      );
    }
  }

  function resolveRevision(strategy: 'server' | 'local') {
    if (
      !recoveryReady ||
      !remoteDraft ||
      savingRef.current ||
      (strategy === 'local' && !canKeepLocal)
    ) {
      return;
    }

    dispatch({
      type: 'resolve-revision',
      draft: normalizeDraftVisualTracks(remoteDraft, () => crypto.randomUUID()),
      strategy
    });

    if (saveBlock !== 'terminal') {
      setSaveBlock(null);
      setSaveError(null);
    }

    setRecoveryError(null);
  }

  async function saveDraft() {
    if (
      !sessionCanEdit ||
      savingRef.current ||
      saveBlocked ||
      !hasUnsavedChanges(state)
    ) {
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setSaveError(null);
    setSavedNoticeRevision(null);

    const submittedComposition = state.composition;
    const expectedRevision = state.revision;

    try {
      const confirmed =
        expectedRevision === null
          ? await createDraft.mutateAsync({
              productionId: state.productionId,
              input: {
                composition: submittedComposition
              }
            })
          : await updateDraft.mutateAsync({
              productionId: state.productionId,
              input: {
                composition: submittedComposition,
                expectedRevision
              }
            });

      if (
        confirmed.revision !== (expectedRevision ?? 0) + 1 ||
        confirmed.composition.contentType !==
          submittedComposition.contentType ||
        confirmed.composition.mode !== submittedComposition.mode
      ) {
        setSaveBlock('terminal');
        setSaveError(
          'No pudimos confirmar que los cambios se guardaron correctamente. Tu trabajo sigue aquí.'
        );

        return;
      }

      dispatch({
        type: 'confirm-save',
        draft: confirmed,
        expectedRevision,
        submittedComposition
      });

      setSavedNoticeRevision(confirmed.revision);
    } catch (error) {
      if (
        isAxiosError<{ code?: string }>(error) &&
        error.response?.status === 409
      ) {
        const code = error.response.data?.code;

        switch (code) {
          case 'DRAFT_ALREADY_EXISTS':
          case 'DRAFT_REVISION_CONFLICT':
            setSaveBlock('revision');
            setRecoveryError(null);
            break;

          case 'PROJECT_ARCHIVED':
            setSaveBlock('terminal');
            setSaveError(
              'Este proyecto está archivado. Podés consultar tu trabajo, pero no guardarlo.'
            );
            break;

          case 'DRAFT_REVISION_EXHAUSTED':
            setSaveBlock('terminal');
            setSaveError(
              'Esta producción alcanzó el límite de guardados. Tu trabajo sigue aquí.'
            );
            break;

          default:
            setSaveBlock('terminal');
            setSaveError(
              'No se pudo guardar el borrador. Tu trabajo sigue aquí, pero no podemos guardar más cambios por ahora.'
            );
        }
      } else {
        setSaveError(
          'No se pudo guardar el borrador. Tu trabajo sigue aquí. Podés volver a intentarlo.'
        );
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <>
      {draftMismatch && (
        <QueryError
          floating
          message="El borrador no coincide con el tipo de contenido de la producción."
          retrying={draft.isFetching}
          onRetry={() => void draft.refetch()}
        />
      )}

      {recoverableConflict && !saving && !draftMismatch && (
        <EditorRevisionConflict
          refreshing={draft.isFetching}
          ready={recoveryReady}
          dirty={dirty}
          canKeepLocal={canKeepLocal}
          onRefresh={() => void refreshRevision()}
          onResolve={resolveRevision}
        />
      )}

      {recoverableConflict && recoveryError && !recoveryReady && (
        <NotificationToast
          tone="error"
          title="Error de recuperación"
          message={recoveryError}
          action={{
            label: 'Reintentar recuperación',
            disabled: draft.isFetching,
            onClick: () => void refreshRevision()
          }}
        />
      )}

      {savedNoticeRevision !== null &&
        state.revision === savedNoticeRevision &&
        !saving && (
          <NotificationToast
            tone="success"
            title="Cambios guardados"
            message="El borrador se guardó correctamente."
            onDismiss={() => setSavedNoticeRevision(null)}
          />
        )}

      <EditorNavigationGuard dirty={hasUnsavedChanges(state)} saving={saving} />

      <EditorWorkspace
        queryFailures={sessionFailures}
        identity={
          <EditorIdentity
            production={production}
            projectName={projectName}
            canRename={sessionCanEdit && !saving}
          />
        }
        renderActions={
          state.composition.mode === 'TEMPORAL' ? (
            <EditorRenderActions
              key={production.id}
              initialJobId={initialJobId}
              productionId={production.id}
              contentType={production.contentType}
              revision={state.revision}
              canGenerate={sessionCanEdit && !dirty && !saving}
            />
          ) : undefined
        }
        state={state}
        projectId={projectId}
        canEdit={sessionCanEdit}
        dispatch={dispatch}
        save={{
          pending: saving,
          blocked: saveBlocked,
          error: saveError,
          onSave: () => void saveDraft()
        }}
      />
    </>
  );
}

function createInitialSource(
  production: Production,
  profile: InitialCompositionProfile
): EditorSource {
  return {
    kind: 'initial',
    productionId: production.id,
    profile
  };
}

function StoryModeSelection({
  onSelect
}: {
  onSelect: (profile: InitialCompositionProfile) => void;
}) {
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
          onClick={() =>
            onSelect({
              contentType: 'STORY',
              mode: 'STATIC'
            })
          }
        >
          Historia estática
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onSelect({
              contentType: 'STORY',
              mode: 'TEMPORAL'
            })
          }
        >
          Historia animada
        </Button>
      </div>
    </section>
  );
}

function ProductionEditorEntry({
  initialJobId,
  production,
  productionConfirmed,
  productionFailure
}: {
  production: Production;
  productionConfirmed: boolean;
  initialJobId?: string;
  productionFailure: EditorQueryFailure | null;
}) {
  const project = useProject(production.projectId);

  const draft = useProductionDraft(production.id);

  const [source, setSource] = useState<EditorSource | null>(null);

  const projectMatches =
    project.data?.id.toLowerCase() === production.projectId.toLowerCase();

  const canEdit =
    productionConfirmed &&
    project.isSuccess &&
    !project.isFetching &&
    projectMatches &&
    project.data.status === 'ACTIVE';

  const draftMissing =
    draft.isError &&
    isAxiosError(draft.error) &&
    draft.error.response?.status === 404;

  const draftMismatch =
    draft.data !== undefined &&
    draft.data.composition.contentType !== production.contentType;

  const firstDraftRequestPending =
    draft.isPending || (draft.isFetching && !draft.isFetchedAfterMount);

  const canInitialize =
    canEdit && draftMissing && !draft.data && !draft.isFetching;

  let initialSource: EditorSource | null = null;

  if (source === null && !firstDraftRequestPending) {
    if (draft.data && !draftMismatch) {
      initialSource = {
        kind: 'persisted',
        draft: draft.data
      };
    } else if (canInitialize) {
      if (production.contentType === 'REEL') {
        initialSource = createInitialSource(production, {
          contentType: 'REEL',
          mode: 'TEMPORAL'
        });
      } else if (production.contentType === 'CAROUSEL') {
        initialSource = createInitialSource(production, {
          contentType: 'CAROUSEL',
          mode: 'STATIC'
        });
      }
    }

    if (initialSource !== null) {
      setSource(initialSource);
    }
  }

  const activeSource = source ?? initialSource;

  const queryFailures: EditorQueryFailure[] = [];

  if (productionFailure) {
    queryFailures.push(productionFailure);
  }

  if (project.isError || (!project.isPending && !projectMatches)) {
    queryFailures.push({
      id: 'project',
      label: 'proyecto',
      message:
        'No se pudo confirmar el proyecto asociado. La edición está deshabilitada.',
      retrying: project.isFetching,
      onRetry: () => void project.refetch()
    });
  }

  const projectName = projectMatches
    ? (project.data?.name ?? 'Proyecto no disponible')
    : 'Proyecto no disponible';

  return (
    <div className="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:gap-2">
      {!activeSource && (
        <header className="flex shrink-0 flex-wrap items-center gap-2 px-1 py-1">
          <EditorIdentity
            production={production}
            projectName={projectName}
            canRename={false}
          />
        </header>
      )}

      {!activeSource && productionFailure && (
        <QueryError
          floating
          message={productionFailure.message}
          retrying={productionFailure.retrying}
          onRetry={productionFailure.onRetry}
        />
      )}

      {project.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando proyecto...
        </p>
      ) : project.isError || !projectMatches ? (
        !activeSource && (
          <QueryError
            message="No se pudo confirmar el proyecto asociado. La edición está deshabilitada."
            retrying={project.isFetching}
            onRetry={() => void project.refetch()}
          />
        )
      ) : project.data?.status === 'ARCHIVED' ? (
        <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
          El proyecto está archivado. Esta producción solo está disponible para
          consulta.
        </p>
      ) : null}

      {activeSource ? (
        <EditorSession
          initialJobId={initialJobId}
          queryFailures={queryFailures}
          source={activeSource}
          production={production}
          projectName={projectName}
          projectId={production.projectId}
          canEdit={canEdit}
          draft={draft}
          draftMissing={draftMissing}
          draftMismatch={draftMismatch}
        />
      ) : firstDraftRequestPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando borrador...
        </p>
      ) : draftMismatch ? (
        <QueryError
          message="El borrador no coincide con el tipo de contenido de la producción."
          retrying={draft.isFetching}
          onRetry={() => void draft.refetch()}
        />
      ) : canInitialize && production.contentType === 'STORY' ? (
        <StoryModeSelection
          onSelect={(profile) =>
            setSource(createInitialSource(production, profile))
          }
        />
      ) : draftMissing ? (
        <p className="text-sm text-muted-foreground">
          No hay un borrador guardado. No se puede inicializar la composición
          hasta confirmar que el proyecto está activo.
        </p>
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

function ProductionEditorContent({
  productionId,
  initialJobId
}: ProductionEditorPageProps) {
  const production = useProduction(productionId);

  if (production.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Consultando producción...
      </p>
    );
  }

  const currentProduction = production.data;

  if (
    !currentProduction ||
    currentProduction.id.toLowerCase() !== productionId.toLowerCase()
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
    <div className="flex min-w-0 flex-col gap-3 desktop:min-h-0 desktop:flex-1 desktop:gap-2">
      <ProductionEditorEntry
        initialJobId={initialJobId}
        productionFailure={
          production.isError
            ? {
                id: 'production',
                label: 'contenido',
                message:
                  'No se pudo actualizar la información de la producción. Se conserva la sesión actual.',
                retrying: production.isFetching,
                onRetry: () => void production.refetch()
              }
            : null
        }
        key={currentProduction.id}
        production={currentProduction}
        productionConfirmed={production.isSuccess && !production.isFetching}
      />
    </div>
  );
}

export function ProductionEditorPage({
  productionId,
  initialJobId
}: ProductionEditorPageProps) {
  const result = productionSchema.shape.id.safeParse(productionId);

  return (
    <main className="flex w-full min-w-0 flex-col gap-3 p-3 sm:p-4 desktop:h-full desktop:min-h-0 desktop:gap-2 desktop:p-2">
      <h1 className="text-xl font-semibold tracking-tight desktop:sr-only">
        Editor
      </h1>

      {result.success ? (
        <ProductionEditorContent
          key={result.data}
          productionId={result.data}
          initialJobId={initialJobId}
        />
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
