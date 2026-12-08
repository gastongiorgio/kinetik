import { Link } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';

import type { WorkspaceBreadcrumbState } from './workspace-breadcrumb-context';

interface WorkspaceBreadcrumbProps {
  pathname: string;
  moduleLabel: string;
  context: WorkspaceBreadcrumbState | null;
}

const linkClassName =
  'min-w-0 rounded-control text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring';

const backClassName =
  'inline-flex size-8 shrink-0 items-center justify-center rounded-control border border-transparent text-foreground transition-colors hover:border-border hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring';

export function WorkspaceBreadcrumb({
  pathname,
  moduleLabel,
  context
}: WorkspaceBreadcrumbProps) {
  const isProjectContext =
    pathname === '/projects' && context?.module === 'projects';

  const isProductionContext =
    pathname === '/productions' && context?.module === 'productions';

  if (!context || (!isProjectContext && !isProductionContext)) {
    return (
      <nav aria-label="Navegación contextual">
        <span
          aria-current="page"
          className="text-sm font-medium text-foreground"
        >
          {moduleLabel}
        </span>
      </nav>
    );
  }

  return (
    <nav aria-label="Navegación contextual" className="min-w-0">
      <div className="flex min-w-0 items-center gap-2">
        <Link
          to="/projects"
          search={{
            projectId: isProjectContext ? null : context.projectId
          }}
          aria-label={
            isProjectContext ? 'Volver a proyectos' : 'Volver al proyecto'
          }
          className={backClassName}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </Link>

        <ol className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <li>
            <Link
              to="/projects"
              search={{ projectId: null }}
              aria-label="Ir al listado de proyectos"
              className={linkClassName}
            >
              Proyectos
            </Link>
          </li>

          <li aria-hidden="true" className="text-muted-foreground">
            /
          </li>

          {isProjectContext ? (
            <li className="min-w-0">
              <span
                aria-current="page"
                title={context.projectName}
                className="font-medium wrap-break-word text-foreground"
              >
                {context.projectName}
              </span>
            </li>
          ) : (
            <>
              <li className="min-w-0">
                <Link
                  to="/projects"
                  search={{
                    projectId: context.projectId
                  }}
                  aria-label={`Abrir proyecto ${context.projectName}`}
                  className={`${linkClassName} wrap-break-word`}
                >
                  {context.projectName}
                </Link>
              </li>

              <li aria-hidden="true" className="text-muted-foreground">
                /
              </li>

              <li>
                <span
                  aria-current="page"
                  className="font-medium text-foreground"
                >
                  {context.creating ? 'Nueva producción' : 'Producciones'}
                </span>
              </li>
            </>
          )}
        </ol>
      </div>
    </nav>
  );
}
