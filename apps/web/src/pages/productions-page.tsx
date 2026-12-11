import { useState } from 'react';
import { productionSchema, type Production } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { useWorkspaceBreadcrumb } from '@/components/layout/workspace-breadcrumb-context';
import { ProductionForm } from '@/features/productions/components/production-form';
import { ProductionList } from '@/features/productions/components/production-list';
import {
  initialProductionCatalogFilters,
  type ProductionCatalogFilters
} from '@/features/productions/production-catalog';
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

  const [catalogFilters, setCatalogFilters] =
    useState<ProductionCatalogFilters>(initialProductionCatalogFilters);

  const [creationContext, setCreationContext] = useState(focusCreation);
  const [creationOpen, setCreationOpen] = useState(focusCreation);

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

  function closeCreation() {
    setCreationContext(false);
    setCreationOpen(false);
  }

  function toggleCreation() {
    if (creationOpen) {
      closeCreation();
      return;
    }

    setCreationOpen(true);
  }

  function clearLocalFilters() {
    setCatalogFilters((previous) => ({
      ...previous,
      search: '',
      contentType: ''
    }));
  }

  function handleChecked(projectId: string) {
    clearLocalFilters();

    if (effectiveProjectFilter !== projectId) {
      changeProjectFilter(projectId);
    }
  }

  function handleCreated(production: Production) {
    clearLocalFilters();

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
    <main
      className="kinetik-workspace-page"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          selectProduction(null);
        }
      }}
    >
      <div className="kinetik-workspace-heading space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Contenido</h1>

        <p className="text-sm text-muted-foreground">
          Creá y organizá reels, historias y carruseles dentro de tus proyectos.
        </p>
      </div>

      {projects.isError ? (
        <section
          aria-label="Disponibilidad de proyectos"
          className="workspace-panel space-y-2 rounded-lg border bg-card p-3"
        >
          <p role="alert" className="text-sm text-destructive">
            No se pudieron cargar los proyectos.
          </p>

          <p className="text-xs text-muted-foreground">
            Podés consultar contenidos existentes, pero necesitás recuperar la
            información de los proyectos para hacer cambios.
          </p>

          <Button
            type="button"
            size="sm"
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
            className="workspace-panel rounded-lg border bg-card p-3 text-xs text-muted-foreground"
          >
            El proyecto solicitado no está disponible. Se muestran todos los
            contenidos.
          </p>
        )}

      <ProductionList
        productions={productions}
        projects={availableProjects}
        projectsAvailable={projectsAvailable}
        projectFilter={effectiveProjectFilter}
        filters={catalogFilters}
        onFiltersChange={setCatalogFilters}
        selectedId={selectedProductionExists ? selectedProductionId : null}
        onFilterChange={changeProjectFilter}
        onSelect={selectProduction}
        onOpenEditor={onOpenEditor}
        creationOpen={creationOpen}
        canCreate={
          projectsAvailable &&
          availableProjects.some((project) => project.status === 'ACTIVE')
        }
        onToggleCreation={toggleCreation}
        onCloseCreation={closeCreation}
        creationPanel={
          <ProductionForm
            initialProjectId={initialProjectId}
            focusCreation={focusCreation}
            projects={availableProjects}
            projectsAvailable={projectsAvailable}
            onCreated={handleCreated}
            onChecked={handleChecked}
          />
        }
      />
    </main>
  );
}
