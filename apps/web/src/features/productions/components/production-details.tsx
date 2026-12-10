import type { Production, Project } from '@kinetik/contracts';
import { Pencil } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useProduction } from '../hooks/use-productions';
import {
  formatProductionDate,
  productionTypes
} from '../production-presentation';
import { ProductionRenameForm } from './production-rename-form';

interface ProductionDetailsProps {
  summary: Production;
  projects: Project[];
  projectsAvailable: boolean;
  onOpenEditor?: (id: string) => void;
}

export function ProductionDetails({
  summary,
  projects,
  projectsAvailable,
  onOpenEditor
}: ProductionDetailsProps) {
  const production = useProduction(summary.id);

  const current = production.isSuccess ? production.data : summary;

  const project = projects.find((item) => item.id === current.projectId);

  const canRename =
    production.isSuccess &&
    !production.isFetching &&
    projectsAvailable &&
    project?.status === 'ACTIVE';

  const { icon: Icon, label } = productionTypes[current.contentType];

  return (
    <section
      aria-label="Contenido seleccionado"
      className="workspace-panel w-fit max-w-full min-w-0 self-start space-y-1.5 rounded-lg border bg-card p-2.5 desktop:max-h-[40%] desktop:shrink-0 desktop:overflow-y-auto"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex max-w-full min-w-0 items-center gap-2">
          <div className="shrink-0 rounded-lg bg-accent p-2 text-accent-foreground">
            <Icon className="size-5" aria-hidden="true" />
          </div>

          <div className="min-w-0 max-w-md space-y-0.5">
            {production.isSuccess ? (
              <ProductionRenameForm
                key={current.id}
                production={current}
                canRename={canRename}
              />
            ) : (
              <p
                title={current.name}
                className="truncate text-sm font-semibold"
              >
                {current.name}
              </p>
            )}

            <p className="truncate text-xs text-muted-foreground">
              {label}
              {' · '}
              {project?.name ?? 'Proyecto no disponible'}
              {project?.status === 'ARCHIVED' ? ' · Archivado' : ''}
            </p>
          </div>
        </div>

        {onOpenEditor && (
          <Button
            type="button"
            size="sm"
            disabled={!production.isSuccess || production.isFetching}
            onClick={() => onOpenEditor(current.id)}
          >
            <Pencil aria-hidden="true" />
            Editar contenido
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <p>Creado: {formatProductionDate(current.createdAt)}</p>

        <p>Último cambio: {formatProductionDate(current.updatedAt)}</p>
      </div>

      {production.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-xs text-destructive">
            No se pudo consultar el contenido seleccionado.
          </p>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={production.isFetching}
            onClick={() => void production.refetch()}
          >
            Reintentar consulta
          </Button>
        </div>
      ) : production.isPending ? (
        <p role="status" className="text-xs text-muted-foreground">
          Cargando contenido...
        </p>
      ) : (
        <>
          {project?.status === 'ARCHIVED' ? (
            <p className="rounded-lg border border-warning/30 bg-warning/10 p-2 text-xs text-warning">
              El proyecto está archivado. Este contenido solo está disponible
              para consulta.
            </p>
          ) : !projectsAvailable || !project ? (
            <p className="text-xs text-muted-foreground">
              No pudimos comprobar el estado del proyecto. La edición está
              deshabilitada.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}
