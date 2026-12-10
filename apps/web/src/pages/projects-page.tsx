import { useEffect, useState } from 'react';
import type { Project } from '@kinetik/contracts';

import { Clapperboard, FolderOpen, Plus, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { SelectableCard } from '@/components/ui/selectable-card';

import { useWorkspaceBreadcrumb } from '@/components/layout/workspace-breadcrumb-context';

import {
  readSelectedProjectId,
  persistSelectedProjectId
} from '@/features/projects/project-selection';

import { ProjectForm } from '@/features/projects/components/project-form';

import {
  useProject,
  useProjects
} from '@/features/projects/hooks/use-projects';

import { cn } from '@/lib/utils';

const dateFormatter = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'medium'
});

interface ProjectsPageProps {
  selectedProjectId?: string | null | undefined;
  onSelectedProjectChange?: (id: string | null) => void;
  onOpenProductions: (projectId: string, intent: 'view' | 'create') => void;
}

function ProjectStatusLabel({ status }: { status: Project['status'] }) {
  return (
    <span
      className={cn(
        'shrink-0 text-xs font-medium',
        status === 'ACTIVE' ? 'text-success' : 'text-muted-foreground'
      )}
    >
      {status === 'ACTIVE' ? 'Activo' : 'Archivado'}
    </span>
  );
}

interface ProjectCardProps {
  project: Project;
  selected: boolean;
  onSelect: () => void;
  onOpenProductions: ProjectsPageProps['onOpenProductions'];
}

function ProjectCard({
  project,
  selected,
  onSelect,
  onOpenProductions
}: ProjectCardProps) {
  const detail = useProject(project.id, selected);

  const displayedProject = selected && detail.isSuccess ? detail.data : project;

  const detailFailed = selected && detail.isError;
  const detailPending = selected && detail.isPending;

  const canOpen = !selected || detail.isSuccess;

  const canCreate =
    canOpen &&
    displayedProject.status === 'ACTIVE' &&
    !(selected && detail.isFetching);

  const description = displayedProject.description || 'Sin descripción';

  return (
    <SelectableCard
      label={`Seleccionar ${displayedProject.name}`}
      selected={selected}
      onSelect={onSelect}
      selectionDescription={description}
      regionLabel={selected ? 'Proyecto seleccionado' : undefined}

      actions={
        detailFailed ? (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={detail.isFetching}
            onClick={() => void detail.refetch()}
          >
            Reintentar consulta
          </Button>
        ) : (
          <>
            <span className="inline-flex">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!canOpen}
                onClick={() => onOpenProductions(displayedProject.id, 'view')}
              >
                <Clapperboard aria-hidden="true" />
                Ver producciones
              </Button>
            </span>

            <span className="inline-flex">
              <Button
                type="button"
                size="sm"
                disabled={!canCreate}
                onClick={() => onOpenProductions(displayedProject.id, 'create')}
              >
                <Plus aria-hidden="true" />
                Nueva producción
              </Button>
            </span>
          </>
        )
      }
    >
      <div className="min-w-0 space-y-2">
        <div className="flex items-start gap-3">
          <div className="shrink-0 rounded-lg bg-accent p-2 text-accent-foreground">
            <FolderOpen className="size-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 flex-1 space-y-1 pr-5">
            <h3 className="line-clamp-2 h-10 font-semibold leading-5 wrap-break-word">
              {displayedProject.name}
            </h3>

            <div className="flex min-w-0 items-center gap-2">
              <ProjectStatusLabel status={displayedProject.status} />

              <span className="min-w-0 truncate text-xs text-muted-foreground">
                Nicho: {displayedProject.niche || 'Sin definir'}
              </span>
            </div>
          </div>
        </div>

        <div className="h-10 text-sm leading-5">
          {detailFailed ? (
            <p role="alert" className="line-clamp-2 text-destructive">
              No se pudo consultar el proyecto seleccionado.
            </p>
          ) : detailPending ? (
            <p role="status" className="text-muted-foreground">
              Consultando proyecto...
            </p>
          ) : (
            <p className="line-clamp-2 wrap-break-word whitespace-pre-wrap text-muted-foreground">
              {description}
            </p>
          )}
        </div>

        <div className="space-y-1 text-xs text-muted-foreground">
          <p className="truncate">
            Creación:{' '}
            {dateFormatter.format(new Date(displayedProject.createdAt))}
          </p>

          <p className="truncate">
            Modificación:{' '}
            {dateFormatter.format(new Date(displayedProject.updatedAt))}
          </p>
        </div>
      </div>
    </SelectableCard>
  );
}

export function ProjectsPage({
  selectedProjectId: controlledProjectId,
  onSelectedProjectChange,
  onOpenProductions
}: ProjectsPageProps) {
  const projects = useProjects();

  const [localSelectedProjectId, setLocalSelectedProjectId] = useState<
    string | null
  >(readSelectedProjectId);

  const selectedProjectId =
    controlledProjectId === undefined
      ? localSelectedProjectId
      : controlledProjectId;

  const selectedProject =
    projects.isSuccess && selectedProjectId !== null
      ? projects.data.find((project) => project.id === selectedProjectId)
      : undefined;

  const selectedProjectExists = selectedProject !== undefined;

  useWorkspaceBreadcrumb(
    'projects',
    selectedProject?.id,
    selectedProject?.name
  );

  useEffect(() => {
    if (
      controlledProjectId === null ||
      (controlledProjectId !== undefined && selectedProjectExists)
    ) {
      persistSelectedProjectId(controlledProjectId);
    }
  }, [controlledProjectId, selectedProjectExists]);

  function selectProject(id: string | null) {
    setLocalSelectedProjectId(id);
    persistSelectedProjectId(id);
    onSelectedProjectChange?.(id);
  }

  return (
    <main className="kinetik-workspace-page">
      <div className="kinetik-workspace-heading space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Proyectos</h1>

        <p className="text-sm text-muted-foreground">
          Organizá tus proyectos y su contenido multimedia.
        </p>
      </div>

      <div className="kinetik-workspace-grid">
        <section
          aria-labelledby="projects-list-heading"
          className="kinetik-workspace-list"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="projects-list-heading" className="font-semibold">
                Tus proyectos
              </h2>

              {projects.isSuccess && (
                <p className="text-xs text-muted-foreground">
                  {projects.data.length}{' '}
                  {projects.data.length === 1
                    ? 'proyecto disponible'
                    : 'proyectos disponibles'}
                </p>
              )}
            </div>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={projects.isFetching}
              onClick={() => void projects.refetch()}
            >
              <RefreshCw aria-hidden="true" />
              Actualizar
            </Button>
          </div>

          {projects.isSuccess && !selectedProjectExists && (
            <p className="text-xs text-muted-foreground">
              Ningún proyecto seleccionado
            </p>
          )}

          {projects.isError ? (
            <div className="workspace-panel space-y-3 rounded-xl border bg-card p-4">
              <p role="alert" className="text-sm text-destructive">
                No se pudieron cargar los proyectos.
              </p>

              <p className="text-sm text-muted-foreground">
                Comprobá que el backend esté disponible e intentá nuevamente.
              </p>

              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={projects.isFetching}
                onClick={() => void projects.refetch()}
              >
                Reintentar listado
              </Button>
            </div>
          ) : projects.isPending ? (
            <div className="workspace-panel rounded-xl border bg-card p-4">
              <p role="status" className="text-sm text-muted-foreground">
                Cargando proyectos...
              </p>
            </div>
          ) : projects.data.length === 0 ? (
            <div className="space-y-3 rounded-xl border border-dashed bg-card p-6 text-center">
              <FolderOpen
                className="mx-auto size-8 text-muted-foreground"
                aria-hidden="true"
              />

              <h3 className="font-semibold">Todavía no tenés proyectos</h3>

              <p className="text-sm text-muted-foreground">
                Creá tu primer proyecto utilizando el formulario.
              </p>
            </div>
          ) : (
            <div className="kinetik-workspace-items auto-rows-max items-stretch sm:grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]">
              {projects.data.map((project) => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  selected={selectedProjectId === project.id}
                  onSelect={() =>
                    selectProject(
                      selectedProjectId === project.id ? null : project.id
                    )
                  }
                  onOpenProductions={onOpenProductions}
                />
              ))}
            </div>
          )}
        </section>

        <div className="kinetik-workspace-side">
          <ProjectForm />
        </div>
      </div>
    </main>
  );
}
