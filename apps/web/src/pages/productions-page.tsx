import { useState } from 'react';
import { productionSchema, type Production } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { useWorkspaceBreadcrumb } from '@/components/layout/workspace-breadcrumb-context';
import { ProductionDetails } from '@/features/productions/components/production-details';
import { ProductionForm } from '@/features/productions/components/production-form';
import { ProductionList } from '@/features/productions/components/production-list';
import { useProductions } from '@/features/productions/hooks/use-productions';
import { useProjects } from '@/features/projects/hooks/use-projects';

const SELECTED_PRODUCTION_STORAGE_KEY = 'kinetik.selectedProductionId';

function readSelectedProductionId(): string | null {
  try {
    const storedId = localStorage.getItem(SELECTED_PRODUCTION_STORAGE_KEY);

    const result = productionSchema.shape.id.safeParse(storedId);

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function persistSelectedProductionId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(SELECTED_PRODUCTION_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(SELECTED_PRODUCTION_STORAGE_KEY);
    }
  } catch {
    // La selección puede mantenerse en memoria.
  }
}

interface ProductionsPageProps {
  initialProjectId?: string;
  focusCreation?: boolean;
  onOpenEditor?: (productionId: string) => void;
}

export function ProductionsPage({
  initialProjectId = '',
  focusCreation = false,
  onOpenEditor
}: ProductionsPageProps = {}) {
  const projects = useProjects();

  const [projectFilter, setProjectFilter] = useState(initialProjectId);

  const [creationContext, setCreationContext] = useState(focusCreation);

  const [selectedProductionId, setSelectedProductionId] = useState<
    string | null
  >(readSelectedProductionId);

  const availableProjects = projects.isSuccess ? projects.data : [];

  const projectsAvailable = projects.isSuccess && !projects.isFetching;

  const effectiveProjectFilter =
    projects.isSuccess &&
    !availableProjects.some((project) => project.id === projectFilter)
      ? ''
      : projectFilter;

  const contextualProject = availableProjects.find(
    (project) => project.id === effectiveProjectFilter
  );

  useWorkspaceBreadcrumb(
    'productions',
    contextualProject?.id,
    contextualProject?.name,
    creationContext && contextualProject?.status === 'ACTIVE'
  );

  const productions = useProductions(
    effectiveProjectFilter ? { projectId: effectiveProjectFilter } : {}
  );

  const selectedProductionExists =
    productions.isSuccess &&
    selectedProductionId !== null &&
    productions.data.some(
      (production) => production.id === selectedProductionId
    );

  function selectProduction(id: string | null) {
    setSelectedProductionId(id);
    persistSelectedProductionId(id);
  }

  function changeProjectFilter(projectId: string) {
    setCreationContext(false);
    setProjectFilter(projectId);
    selectProduction(null);
  }

  function handleCreated(production: Production) {
    setCreationContext(false);

    if (
      effectiveProjectFilter &&
      effectiveProjectFilter !== production.projectId
    ) {
      setProjectFilter(production.projectId);
    }

    selectProduction(production.id);
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Producciones</h1>

        <p className="text-muted-foreground">
          Creá y administrá reels, historias y carruseles dentro de tus
          proyectos.
        </p>
      </div>

      {projects.isError ? (
        <section
          aria-label="Disponibilidad de proyectos"
          className="workspace-panel space-y-3 rounded-xl border bg-card p-5"
        >
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los proyectos.
          </p>

          <p className="text-sm text-muted-foreground">
            Podés consultar producciones existentes, pero necesitás recuperar la
            información de los proyectos para realizar modificaciones.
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
        <p role="status" className="text-sm text-muted-foreground">
          Cargando proyectos...
        </p>
      ) : null}

      {initialProjectId &&
        projectFilter === initialProjectId &&
        projects.isSuccess &&
        !availableProjects.some(
          (project) => project.id === initialProjectId
        ) && (
          <p
            role="status"
            className="workspace-panel rounded-xl border bg-card p-4 text-sm text-muted-foreground"
          >
            El proyecto solicitado no está disponible. Se muestran todas las
            producciones.
          </p>
        )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <ProductionList
          productions={productions}
          projects={availableProjects}
          projectsAvailable={projectsAvailable}
          projectFilter={effectiveProjectFilter}
          selectedId={selectedProductionExists ? selectedProductionId : null}
          onFilterChange={changeProjectFilter}
          onSelect={selectProduction}
        />

        <div className="min-w-0 space-y-6">
          <ProductionForm
            initialProjectId={initialProjectId}
            focusCreation={focusCreation}
            projects={availableProjects}
            projectsAvailable={projectsAvailable}
            onCreated={handleCreated}
          />

          {selectedProductionExists && selectedProductionId ? (
            <ProductionDetails
              key={selectedProductionId}
              id={selectedProductionId}
              projects={availableProjects}
              projectsAvailable={projectsAvailable}
              onClear={() => selectProduction(null)}
              onOpenEditor={onOpenEditor}
            />
          ) : (
            <section
              aria-label="Selección de producción"
              className="workspace-panel rounded-xl border bg-card p-5 text-card-foreground"
            >
              <p className="text-sm font-medium">
                Ninguna producción seleccionada
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                Seleccioná una producción del listado para consultar sus
                detalles.
              </p>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
