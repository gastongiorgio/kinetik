import { Link } from '@tanstack/react-router';
import { FolderOpen, Plus, Upload } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useProjects } from '@/features/projects/hooks/use-projects';
import { DashboardCustomize } from '@/features/dashboard/dashboard-customize';
import { DashboardModule } from '@/features/dashboard/dashboard-module';
import { useDashboardPreferences } from '@/features/dashboard/dashboard-preferences';

export function DashboardPage() {
  const preferences = useDashboardPreferences();
  const projects = useProjects();
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const available = projects.data ?? [];
  const projectId =
    selectedProjectId &&
    (projects.data === undefined ||
      available.some((project) => project.id === selectedProjectId))
      ? selectedProjectId
      : undefined;
  const canCreate =
    projects.isSuccess &&
    available.some(
      (project) =>
        project.status === 'ACTIVE' && (!projectId || project.id === projectId)
    );
  const visible = preferences.order.filter(
    (module) => !preferences.hidden.includes(module)
  );

  return (
    <main className="kinetik-workspace-page @container">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight">
          Tu espacio de trabajo
        </h1>
        <DashboardCustomize preferences={preferences} />
      </header>
      <div className="flex flex-wrap items-center gap-2">
        {canCreate ? (
          <Button asChild size="sm">
            <Link to="/productions" search={{ projectId, intent: 'create' }}>
              <Plus aria-hidden="true" /> Crear contenido
            </Link>
          </Button>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled
            title="Necesitás un proyecto activo para crear contenido."
          >
            <Plus aria-hidden="true" /> Crear contenido
          </Button>
        )}
        <Button variant="outline" size="sm" asChild>
          <Link to="/projects" search={{ projectId }}>
            <FolderOpen aria-hidden="true" /> Abrir proyecto
          </Link>
        </Button>
        <Button variant="outline" size="sm" asChild>
          <Link to="/resources" search={{ intent: 'import' }}>
            <Upload aria-hidden="true" /> Importar archivos
          </Link>
        </Button>
        <div className="ml-auto min-w-0 max-w-full">
          <select
            aria-label="Filtrar por proyecto"
            value={projectId ?? ''}
            onChange={(event) => setSelectedProjectId(event.target.value)}
            disabled={!projects.data}
            className="h-(--control-height-compact) max-w-full rounded-control border border-input bg-field-surface px-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <option value="">Todos los proyectos</option>
            {available.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
                {project.status === 'ARCHIVED' ? ' (archivado)' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>
      {projects.isError && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-destructive/30 p-2 text-sm">
          <p role="alert" className="text-destructive">
            No se pudo actualizar el filtro de proyectos.
          </p>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={projects.isFetching}
            onClick={() => void projects.refetch()}
          >
            Reintentar
          </Button>
        </div>
      )}
      {visible.length === 0 ? (
        <section className="workspace-panel rounded-xl border bg-card p-5">
          <p className="mb-3 text-sm text-muted-foreground">
            No hay secciones visibles. Personalizá Inicio o restablecé la
            distribución inicial.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={preferences.reset}
          >
            Restablecer distribución
          </Button>
        </section>
      ) : (
        <div
          className={`grid min-w-0 items-start gap-3 @min-[42rem]:grid-cols-2 @min-[60rem]:grid-cols-3 ${visible.length < 4 ? 'max-w-[76rem]' : ''}`}
        >
          {visible.map((module) => (
            <DashboardModule
              key={module}
              module={module}
              projectId={projectId}
            />
          ))}
        </div>
      )}
    </main>
  );
}
