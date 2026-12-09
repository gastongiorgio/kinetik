import { useState } from 'react';

import {
  mediaAssetSchema,
  type MediaAsset,
  type MediaType
} from '@kinetik/contracts';

import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import { useProjects } from '@/features/projects/hooks/use-projects';

import { useMediaAssets } from '@/features/resources/hooks/use-resources';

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

export function ResourcesPage() {
  const projects = useProjects();

  const [projectId, setProjectId] = useState('');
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

  const resources = useMediaAssets({
    projectId: effectiveProjectId || undefined,
    mediaType: mediaType || undefined,
    search: search.trim() || undefined
  });

  function handleImported(asset: MediaAsset) {
    setProjectId(asset.scope.type === 'GLOBAL' ? '' : asset.scope.projectId);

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
    const result = mediaAssetSchema.shape.id.safeParse(recoveryId.trim());

    if (!result.success) {
      setRecoveryError('Ingresá un identificador de recurso válido.');

      return;
    }

    setRecoveryError(null);
    setSelectedId(result.data);
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Biblioteca de recursos
        </h1>

        <p className="text-muted-foreground">
          Importá y administrá imágenes, videos y audios reutilizables en tus
          producciones.
        </p>
      </header>

      {projects.isError ? (
        <section className="workspace-panel space-y-3 rounded-xl border bg-card p-4">
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los proyectos.
          </p>

          <p className="text-sm text-muted-foreground">
            La biblioteca global continúa disponible.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={projects.isFetching}
            onClick={() => void projects.refetch()}
          >
            Reintentar proyectos
          </Button>
        </section>
      ) : projects.isPending ? (
        <p role="status" className="text-muted-foreground">
          Cargando proyectos...
        </p>
      ) : null}

      <details className="workspace-panel rounded-xl border bg-card p-5">
        <summary className="cursor-pointer select-none font-semibold">
          <Plus
            aria-hidden="true"
            className="mr-2 inline-block size-4 align-middle"
          />
          Importar recurso
        </summary>

        <div className="mt-5 border-t pt-5">
          <ResourceImportForm
            projects={availableProjects}
            projectsAvailable={projectsAvailable}
            onImported={handleImported}
          />
        </div>
      </details>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <ResourceCatalog
          resources={resources}
          projects={availableProjects}
          projectsAvailable={projectsAvailable}
          projectId={effectiveProjectId}
          mediaType={mediaType}
          search={search}
          selectedId={selectedId}
          onProjectChange={(id) => {
            setProjectId(id);
            setSelectedId(null);
          }}
          onMediaTypeChange={setMediaType}
          onSearchChange={setSearch}
          onSelect={setSelectedId}
        />

        <div className="min-w-0 space-y-4">
          {selectedId ? (
            <ResourceDetails
              key={selectedId}
              id={selectedId}
              projects={availableProjects}
              projectsAvailable={projectsAvailable}
              onClear={() => setSelectedId(null)}
              onDeletionStarted={handleDeletionStarted}
              onDeleted={handleDeleted}
            />
          ) : (
            <section
              aria-label="Selección de recurso"
              className="workspace-panel rounded-xl border bg-card p-5"
            >
              <p className="font-medium">Ningún recurso seleccionado</p>

              <p className="mt-1 text-sm text-muted-foreground">
                Seleccioná un recurso para visualizarlo y consultar sus
                metadatos.
              </p>
            </section>
          )}

          <details className="workspace-panel space-y-3 rounded-xl border bg-card p-4">
            <summary className="cursor-pointer font-medium">
              Recuperar un recurso por ID
            </summary>

            <p className="text-xs text-muted-foreground">
              Consultá recursos históricos o retomá una eliminación pendiente.
              Se recuerda el identificador de la última eliminación iniciada.
            </p>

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
                placeholder="UUID del recurso"
                className={resourceFieldClassName}
              />

              <Button
                type="button"
                variant="outline"
                onClick={recoverResource}
                className="w-full"
              >
                Consultar por ID
              </Button>
            </div>

            {recoveryError && (
              <p role="alert" className="text-sm text-destructive">
                {recoveryError}
              </p>
            )}
          </details>
        </div>
      </div>
    </main>
  );
}
