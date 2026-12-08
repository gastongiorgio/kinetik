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

interface ProjectCardProps {
  project: Project;
  selected: boolean;
  onSelect: () => void;
}

function ProjectCard({ project, selected, onSelect }: ProjectCardProps) {
  return (
    <article
      className={cn(
        'workspace-panel min-w-0 space-y-4 rounded-xl border bg-card p-4',
        selected && 'workspace-selected border-primary bg-accent/20'
      )}
    >
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-accent p-2.5 text-accent-foreground">
          <FolderOpen className="size-5" aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <h3 className="font-semibold wrap-break-word">{project.name}</h3>

          <ProjectStatusLabel status={project.status} />
        </div>
      </div>

      <p className="text-sm wrap-break-word text-muted-foreground">
        {project.description || 'Sin descripción'}
      </p>

      <dl className="space-y-2 text-xs">
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-muted-foreground">Nicho</dt>

          <dd className="break-all">{project.niche || 'Sin definir'}</dd>
        </div>

        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-muted-foreground">Creación</dt>

          <dd>{dateFormatter.format(new Date(project.createdAt))}</dd>
        </div>
      </dl>

      <Button
        type="button"
        variant={selected ? 'secondary' : 'outline'}
        aria-label={`Seleccionar ${project.name}`}
        aria-pressed={selected}
        onClick={onSelect}
        className="min-h-10 w-full"
      >
        {selected && <Check aria-hidden="true" />}

        {selected ? 'Seleccionado' : 'Seleccionar'}
      </Button>
    </article>
  );
}

interface ProjectsPageProps {
  selectedProjectId?: string | null | undefined;
  onSelectedProjectChange?: (id: string | null) => void;
  onOpenProductions: (projectId: string, intent: 'view' | 'create') => void;
}

interface SelectedProjectProps extends ProjectsPageProps {
  id: string;
  onClear: () => void;
}

function SelectedProject({
  id,
  onClear,
  onOpenProductions
}: SelectedProjectProps) {
  const project = useProject(id);

  return (
    <section
      aria-labelledby="selected-project-heading"
      className={cn(
        'workspace-panel min-w-0 space-y-3 rounded-xl border bg-card p-5 text-card-foreground',
        project.isSuccess && 'workspace-selected-summary'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="selected-project-heading" className="text-sm font-semibold">
          Proyecto seleccionado
        </h2>

        <Button type="button" variant="ghost" onClick={onClear}>
          Quitar selección
        </Button>
      </div>

      {project.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            No se pudo consultar el proyecto seleccionado.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={project.isFetching}
            onClick={() => void project.refetch()}
          >
            Reintentar consulta
          </Button>
        </div>
      ) : project.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando proyecto...
        </p>
      ) : (
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-accent p-3 text-accent-foreground">
            <FolderOpen aria-hidden="true" />
          </div>

          <div className="min-w-0 space-y-1">
            <p className="text-lg font-semibold wrap-break-word">
              {project.data.name}
            </p>

            <p className="text-sm wrap-break-word text-muted-foreground">
              {project.data.description || 'Sin descripción'}
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <ProjectStatusLabel status={project.data.status} />

              <span className="text-xs text-muted-foreground">
                {project.data.niche || 'Nicho sin definir'}
              </span>
            </div>
          </div>
        </div>
      )}

      {project.isSuccess && (
        <div className="flex flex-wrap gap-2 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenProductions(project.data.id, 'view')}
          >
            <Clapperboard aria-hidden="true" />
            Ver producciones
          </Button>

          <Button
            type="button"
            disabled={project.isFetching || project.data.status !== 'ACTIVE'}
            onClick={() => onOpenProductions(project.data.id, 'create')}
          >
            <Plus aria-hidden="true" />
            Nueva producción
          </Button>
        </div>
      )}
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
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Proyectos</h1>

        <p className="text-muted-foreground">
          Organizá tus proyectos y su contenido multimedia.
        </p>
      </div>

      {selectedProjectExists && selectedProjectId ? (
        <SelectedProject
          id={selectedProjectId}
          onClear={() => selectProject(null)}
          onOpenProductions={onOpenProductions}
        />
      ) : projects.isSuccess ? (
        <section className="workspace-panel rounded-xl border bg-card p-5 text-card-foreground">
          <p className="text-sm font-medium">Ningún proyecto seleccionado</p>

          <p className="mt-1 text-sm text-muted-foreground">
            Seleccioná un proyecto para establecer tu espacio de trabajo.
          </p>
        </section>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <section
          aria-labelledby="projects-list-heading"
          className="min-w-0 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="projects-list-heading" className="text-lg font-semibold">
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
              variant="outline"
              disabled={projects.isFetching}
              onClick={() => void projects.refetch()}
            >
              <RefreshCw aria-hidden="true" />
              Actualizar
            </Button>
          </div>

          {projects.isError ? (
            <div className="workspace-panel space-y-3 rounded-xl border bg-card p-5">
              <p role="alert" className="text-sm text-destructive">
                No se pudieron cargar los proyectos.
              </p>

              <p className="text-sm text-muted-foreground">
                Comprobá que el backend esté disponible e intentá nuevamente.
              </p>

              <Button
                type="button"
                variant="outline"
                disabled={projects.isFetching}
                onClick={() => void projects.refetch()}
              >
                Reintentar listado
              </Button>
            </div>
          ) : projects.isPending ? (
            <div className="workspace-panel rounded-xl border bg-card p-6">
              <p role="status" className="text-sm text-muted-foreground">
                Cargando proyectos...
              </p>
            </div>
          ) : projects.data.length === 0 ? (
            <div className="space-y-3 rounded-xl border border-dashed bg-card p-8 text-center">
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
            <div className="grid gap-3 min-[1500px]:grid-cols-2">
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
                />
              ))}
            </div>
          )}
        </section>

        <ProjectForm />
      </div>
    </main>
  );
}
