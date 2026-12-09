import type { Project } from '@kinetik/contracts';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useProduction } from '../hooks/use-productions';
import {
  formatProductionDate,
  productionTypes
} from '../production-presentation';
import { ProductionRenameForm } from './production-rename-form';

interface ProductionDetailsProps {
  id: string;
  projects: Project[];
  projectsAvailable: boolean;
  onClear: () => void;
  onOpenEditor?: (productionId: string) => void;
}

export function ProductionDetails({
  id,
  projects,
  projectsAvailable,
  onClear,
  onOpenEditor
}: ProductionDetailsProps) {
  const production = useProduction(id);

  const project = production.isSuccess
    ? projects.find((item) => item.id === production.data.projectId)
    : undefined;

  const canRename =
    production.isSuccess &&
    !production.isFetching &&
    projectsAvailable &&
    project?.status === 'ACTIVE';

  return (
    <section
      aria-labelledby="selected-production-heading"
      className={cn(
        'workspace-panel min-w-0 space-y-4 rounded-xl border bg-card p-5 text-card-foreground',
        production.isSuccess && 'workspace-selected-summary'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="selected-production-heading" className="text-sm font-semibold">
          Producción seleccionada
        </h2>

        <Button type="button" variant="ghost" onClick={onClear}>
          Quitar selección
        </Button>
      </div>

      {production.isError ? (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-destructive">
            No se pudo consultar la producción seleccionada.
          </p>

          <Button
            type="button"
            variant="outline"
            disabled={production.isFetching}
            onClick={() => void production.refetch()}
          >
            Reintentar consulta
          </Button>
        </div>
      ) : production.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">
          Consultando producción...
        </p>
      ) : (
        <>
          <div className="space-y-3">
            <p className="text-lg font-semibold wrap-break-word">
              {production.data.name}
            </p>

            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted-foreground">Proyecto</dt>

                <dd className="wrap-break-word">
                  {project?.name ?? 'Proyecto no disponible'}
                </dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Tipo de contenido
                </dt>

                <dd>{productionTypes[production.data.contentType].label}</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Fecha de creación
                </dt>

                <dd>{formatProductionDate(production.data.createdAt)}</dd>
              </div>

              <div>
                <dt className="text-xs text-muted-foreground">
                  Última modificación
                </dt>

                <dd>{formatProductionDate(production.data.updatedAt)}</dd>
              </div>
            </dl>
          </div>

          {onOpenEditor && (
            <Button
              type="button"
              className="min-h-10 w-full"
              disabled={production.isFetching}
              onClick={() => onOpenEditor(production.data.id)}
            >
              Abrir editor
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            disabled={production.isFetching}
            onClick={() => void production.refetch()}
            className="min-h-10 w-full"
          >
            Actualizar detalle
          </Button>

          {project?.status === 'ARCHIVED' ? (
            <p className="rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning">
              El proyecto está archivado. Esta producción solo está disponible
              para consulta.
            </p>
          ) : !projectsAvailable || !project ? (
            <p className="text-sm text-muted-foreground">
              No se puede confirmar el estado del proyecto asociado. La edición
              está deshabilitada.
            </p>
          ) : null}

          <ProductionRenameForm
            key={production.data.id}
            production={production.data}
            canRename={canRename}
          />
        </>
      )}
    </section>
  );
}
