import { contextualMenuTriggerClassName } from '@/components/ui/contextual-menu-trigger';

import { NotificationToast } from '@/components/ui/notification-toast';

import { useEffect, useRef, useState } from 'react';
import { useIsMutating, useQueryClient } from '@tanstack/react-query';

import {
  mediaAssetSchema,
  type MediaAsset,
  type MediaType
} from '@kinetik/contracts';

import { Plus, Ellipsis, Images } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useProjects } from '@/features/projects/hooks/use-projects';
import { useProductions } from '@/features/productions/hooks/use-productions';
import {
  resourceKeys,
  useMediaAssets
} from '@/features/resources/hooks/use-resources';
import { ResourceImportForm } from '@/features/resources/components/resource-import-form';
import { ResourceCatalog } from '@/features/resources/components/resource-catalog';
import { ResourceDetails } from '@/features/resources/components/resource-details';
import { resourceFieldClassName } from '@/features/resources/resource-presentation';

const LAST_DELETION_KEY = 'kinetik.lastResourceDeletionId';

function readLastDeletionId(): string {
  try {
    const result = mediaAssetSchema.shape.id.safeParse(
      localStorage.getItem(LAST_DELETION_KEY)
    );

    return result.success ? result.data : '';
  } catch {
    return '';
  }
}

function rememberDeletion(id: string): void {
  try {
    localStorage.setItem(LAST_DELETION_KEY, id);
  } catch {
    // El identificador continúa disponible en memoria.
  }
}

function forgetDeletion(id: string): void {
  try {
    if (localStorage.getItem(LAST_DELETION_KEY) === id) {
      localStorage.removeItem(LAST_DELETION_KEY);
    }
  } catch {
    // El almacenamiento del navegador puede no estar disponible.
  }
}

export function ResourcesPage({
  focusImport = false
}: { focusImport?: boolean } = {}) {
  const projects = useProjects();
  const actionsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function getOpenPanel() {
      return actionsRef.current?.querySelector<HTMLDetailsElement>(
        'details[name="resource-actions"][open]'
      );
    }

    function handleOutsideClick(event: PointerEvent) {
      const panel = getOpenPanel();

      if (
        panel &&
        event.target instanceof Node &&
        !panel.contains(event.target)
      ) {
        panel.open = false;
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }

      const panel = getOpenPanel();

      if (!panel) {
        return;
      }

      const restoreFocus = panel.contains(document.activeElement);

      panel.open = false;

      if (restoreFocus) {
        panel.querySelector('summary')?.focus();
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick, true);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);
  const queryClient = useQueryClient();

  const selectionLocked =
    useIsMutating({
      mutationKey: resourceKeys.deletionMutation()
    }) > 0;

  function isSelectionLocked() {
    return (
      queryClient.isMutating({
        mutationKey: resourceKeys.deletionMutation()
      }) > 0
    );
  }

  const [projectId, setProjectId] = useState('');
  const [productionId, setProductionId] = useState('');
  const [mediaType, setMediaType] = useState<MediaType | ''>('');

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [recoveryId, setRecoveryId] = useState(readLastDeletionId);

  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  const availableProjects = projects.isSuccess ? projects.data : [];

  const projectsAvailable = projects.isSuccess && !projects.isFetching;

  const effectiveProjectId =
    projects.isSuccess &&
    !availableProjects.some((project) => project.id === projectId)
      ? ''
      : projectId;

  const productions = useProductions(
    {
      projectId: effectiveProjectId || undefined
    },
    Boolean(effectiveProjectId)
  );

  const effectiveProductionId =
    effectiveProjectId &&
    productions.isSuccess &&
    productions.data.some(
      (production) =>
        production.id === productionId &&
        production.projectId === effectiveProjectId
    )
      ? productionId
      : '';

  const resources = useMediaAssets({
    projectId: effectiveProjectId || undefined,
    productionId: effectiveProductionId || undefined,
    mediaType: mediaType || undefined,
    search: search.trim() || undefined
  });

  function selectResource(id: string | null) {
    if (!isSelectionLocked()) {
      setSelectedId(id);
    }
  }

  function handleImported(asset: MediaAsset) {
    if (isSelectionLocked()) {
      return;
    }
    setProjectId(asset.scope.type === 'GLOBAL' ? '' : asset.scope.projectId);
    setProductionId(
      asset.scope.type === 'PRODUCTION' ? asset.scope.productionId : ''
    );
    setMediaType('');
    setSearch('');
    setSelectedId(asset.id);
  }

  function handleDeletionStarted(id: string) {
    rememberDeletion(id);
    setRecoveryId(id);
    setRecoveryError(null);
  }

  function handleDeleted(id: string) {
    forgetDeletion(id);

    setRecoveryId((previous) => (previous === id ? '' : previous));
  }

  function recoverResource() {
    if (isSelectionLocked()) {
      return;
    }
    const result = mediaAssetSchema.shape.id.safeParse(recoveryId.trim());

    if (!result.success) {
      setRecoveryError('Ingresá un identificador de recurso válido.');
      return;
    }

    setRecoveryError(null);
    setSelectedId(result.data);
  }

  return (
    <main className="kinetik-workspace-page">
      <header className="kinetik-workspace-heading space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Biblioteca</h1>

        <p className="text-sm text-muted-foreground">
          Importá y administrá imágenes, videos y audios reutilizables en tus
          producciones.
        </p>
      </header>

      {projects.isError ? (
        <NotificationToast
          tone="error"
          title="Proyectos no disponibles"
          message="No se pudieron cargar los proyectos."
          description="Recuperá la información de los proyectos para acceder a sus recursos."
          action={{
            label: 'Reintentar proyectos',
            disabled: projects.isFetching,
            onClick: () => void projects.refetch()
          }}
        />
      ) : projects.isPending ? (
        <p role="status" className="text-xs text-muted-foreground">
          Cargando proyectos...
        </p>
      ) : null}

      <div className="grid min-w-0 gap-3 desktop:min-h-0 desktop:flex-1 desktop:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] desktop:grid-rows-[auto_minmax(0,1fr)] desktop-wide:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <div
          ref={actionsRef}
          className="flex min-w-0 shrink-0 flex-wrap items-start gap-2 desktop:col-start-2 desktop:row-start-1 desktop:justify-end"
        >
          <details
            name="resource-actions"
            open={focusImport || undefined}
            className="group relative min-w-0 desktop:w-auto"
          >
            <summary className="inline-flex h-(--control-height-compact) cursor-pointer list-none items-center gap-1.5 rounded-control border border-primary/50 bg-primary px-3 text-xs font-medium text-primary-foreground outline-none select-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <Plus aria-hidden="true" className="size-4" />
              Importar recurso
            </summary>

            <div className="workspace-panel mt-2 w-full rounded-xl border bg-card p-4 desktop:absolute desktop:top-full desktop:right-0 desktop:z-30 desktop:max-h-[calc(100dvh-8rem)] desktop:w-[min(44rem,calc(100vw-18rem))] desktop:overflow-y-auto">
              <h2 className="mb-3 text-base font-semibold">
                Importación multimedia
              </h2>

              <ResourceImportForm
                projects={availableProjects}
                projectsAvailable={projectsAvailable}
                onImported={handleImported}
              />
            </div>
          </details>

          <details
            name="resource-actions"
            className="group relative min-w-0 desktop:w-auto"
          >
            <summary
              aria-label="Opciones de biblioteca"
              title="Opciones avanzadas"
              className={`inline-flex size-(--control-height-compact) cursor-pointer list-none items-center justify-center rounded-control select-none group-open:opacity-100 [&::-webkit-details-marker]:hidden ${contextualMenuTriggerClassName}`}
            >
              <Ellipsis aria-hidden="true" className="size-4" />
            </summary>

            <div className="workspace-panel mt-2 w-full space-y-3 rounded-xl border bg-card p-4 desktop:absolute desktop:top-full desktop:right-0 desktop:z-30 desktop:max-h-[calc(100dvh-8rem)] desktop:w-96 desktop:overflow-y-auto">
              <h2 className="text-sm font-semibold">Opciones avanzadas</h2>

              <div className="space-y-1 border-t pt-3">
                <h3 className="text-sm font-medium">
                  Recuperar un archivo por ID
                </h3>

                <p className="text-xs text-muted-foreground">
                  Consultá archivos eliminados o retomá una eliminación
                  pendiente. Kinetik recuerda el último identificador.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="resource-recovery-id"
                  className="text-sm font-medium"
                >
                  Identificador del recurso
                </label>

                <input
                  id="resource-recovery-id"
                  value={recoveryId}
                  onChange={(event) => {
                    setRecoveryId(event.target.value);
                    setRecoveryError(null);
                  }}
                  placeholder="Pegá el identificador"
                  className={resourceFieldClassName}
                />

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={selectionLocked}
                  onClick={recoverResource}
                  className="w-full"
                >
                  Consultar por ID
                </Button>
              </div>

              {recoveryError && (
                <p role="alert" className="text-xs text-destructive">
                  {recoveryError}
                </p>
              )}
            </div>
          </details>
        </div>

        <div className="min-w-0 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1 desktop:grid desktop:min-h-0 desktop:grid-rows-[minmax(0,1fr)]">
          <ResourceCatalog
            resources={resources}
            projects={availableProjects}
            projectsAvailable={projectsAvailable}
            projectId={effectiveProjectId}
            productionId={effectiveProductionId}
            productions={productions}
            mediaType={mediaType}
            search={search}
            selectedId={selectedId}
            selectionLocked={selectionLocked}
            onProjectChange={(id) => {
              if (isSelectionLocked()) return;

              setProjectId(id);
              setProductionId('');
              setSelectedId(null);
            }}
            onProductionChange={(id) => {
              if (isSelectionLocked()) return;

              setProductionId(id);
              setSelectedId(null);
            }}
            onMediaTypeChange={setMediaType}
            onSearchChange={setSearch}
            onSelect={selectResource}
          />
        </div>

        <div className="min-w-0 desktop:col-start-2 desktop:row-start-2 desktop:min-h-0">
          {selectedId ? (
            <ResourceDetails
              key={selectedId}
              id={selectedId}
              projects={availableProjects}
              projectsAvailable={projectsAvailable}

              onDeletionStarted={handleDeletionStarted}
              onDeleted={handleDeleted}
            />
          ) : (
            <section
              aria-label="Selección de recurso"
              className="workspace-panel flex min-h-64 flex-col items-center justify-center gap-2 rounded-xl border bg-canvas p-6 text-center desktop:h-full desktop:min-h-0"
            >
              <Images
                aria-hidden="true"
                className="size-10 text-muted-foreground"
              />

              <p className="font-medium">Ningún recurso seleccionado</p>

              <p className="max-w-sm text-sm text-muted-foreground">
                Seleccioná un recurso para visualizarlo y consultar sus
                metadatos.
              </p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
