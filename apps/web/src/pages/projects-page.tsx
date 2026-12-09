import { useEffect, useState } from 'react';
import type { Project } from '@kinetik/contracts';

import { Check, Clapperboard, FolderOpen, Plus, RefreshCw } from 'lucide-react';

import { Button } from '@/components/ui/button';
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
        'text-xs font-medium',
        status === 'ACTIVE' ? 'text-success' : 'text-muted-foreground'
      )}
    >
      {status === 'ACTIVE' ? 'Activo' : 'Archivado'}
    </span>
  );
}

function ProjectSummary({
  project,
  selected
}: {
  project: Project;
  selected: boolean;
}) {
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-accent p-2 text-accent-foreground">
          <FolderOpen className="size-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-semibold wrap-break-word">{project.name}</h3>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <ProjectStatusLabel status={project.status} />

            <span className="text-xs wrap-break-word text-muted-foreground">
              Nicho: {project.niche || 'Sin definir'}
            </span>
          </div>
        </div>

        {selected && (
          <Check className="size-4 shrink-0 text-primary" aria-hidden="true" />
        )}
      </div>

      <p
        className={cn(
          'text-sm wrap-break-word whitespace-pre-wrap text-muted-foreground',
          !selected && 'line-clamp-2'
        )}
      >
        {project.description || 'Sin descripción'}
      </p>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <p>Creación: {dateFormatter.format(new Date(project.createdAt))}</p>

        {selected && (
          <p>
            Modificación: {dateFormatter.format(new Date(project.updatedAt))}
          </p>
        )}
      </div>
    </div>
  );
}

interface SelectedProjectContentProps {
  id: string;
  onOpenProductions: ProjectsPageProps['onOpenProductions'];
}

function SelectedProjectContent({
  id,
  onOpenProductions
}: SelectedProjectContentProps) {
  const project = useProject(id);

  if (project.isError) {
    return (
      <div className="space-y-2">
        <p role="alert" className="text-sm text-destructive">
          No se pudo consultar el proyecto seleccionado.
        </p>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={project.isFetching}
          onClick={() => void project.refetch()}
        >
          Reintentar consulta
        </Button>
      </div>
    );
  }

  if (project.isPending) {
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Consultando proyecto...
      </p>
    );
  }

  return (
    <>
      <ProjectSummary project={project.data} selected />

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => onOpenProductions(project.data.id, 'view')}
        >
          <Clapperboard aria-hidden="true" />
          Ver producciones
        </Button>

        <Button
          type="button"
          size="sm"
          disabled={project.isFetching || project.data.status !== 'ACTIVE'}
          onClick={() => onOpenProductions(project.data.id, 'create')}
        >
          <Plus aria-hidden="true" />
          Nueva producción
        </Button>
      </div>
    </>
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
  return (
    <section
      aria-label={selected ? 'Proyecto seleccionado' : undefined}
      className={cn(
        'workspace-panel min-w-0 space-y-2 rounded-lg border bg-card p-3',
        selected && 'workspace-selected'
      )}
    >
      {selected ? (
        <SelectedProjectContent
          id={project.id}
          onOpenProductions={onOpenProductions}
        />
      ) : (
        <ProjectSummary project={project} selected={false} />
      )}

      <div className="flex justify-start">
        <Button
          type="button"
          size="sm"
          variant={selected ? 'ghost' : 'outline'}
          aria-label={
            selected ? 'Quitar selección' : `Seleccionar ${project.name}`
          }
          aria-pressed={selected}
          onClick={onSelect}
        >
          {selected ? 'Quitar selección' : 'Seleccionar'}
        </Button>
      </div>
    </section>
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
            <div className="kinetik-workspace-items items-start sm:grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))]">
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
