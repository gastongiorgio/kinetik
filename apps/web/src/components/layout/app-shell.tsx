import { useState } from 'react';

import { Link, Outlet, useRouterState } from '@tanstack/react-router';

import {
  Clapperboard,
  FolderOpen,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  Settings,
  Wrench
} from 'lucide-react';

import { ConnectionStatus } from '@/components/layout/connection-status';
import { WorkspaceBreadcrumb } from '@/components/layout/workspace-breadcrumb';

import {
  WorkspaceBreadcrumbContext,
  type WorkspaceBreadcrumbState
} from '@/components/layout/workspace-breadcrumb-context';

import { ThemeToggle } from '@/components/theme/theme-toggle';
import { ThemeProvider } from '@/theme/theme-provider';

const navigationItems = [
  {
    to: '/',
    label: 'Inicio',
    icon: LayoutDashboard
  },
  {
    to: '/projects',
    label: 'Proyectos',
    icon: FolderOpen
  },
  {
    to: '/resources',
    label: 'Biblioteca de recursos',
    icon: Images
  },
  {
    to: '/productions',
    label: 'Producciones',
    icon: Clapperboard
  },
  {
    to: '/templates',
    label: 'Plantillas',
    icon: LayoutTemplate
  },
  {
    to: '/tools',
    label: 'Herramientas',
    icon: Wrench
  },
  {
    to: '/settings',
    label: 'Configuración',
    icon: Settings
  }
] as const;

export function AppShell() {
  const pathname = useRouterState({
    select: (state) => state.location.pathname
  });

  const [breadcrumb, setBreadcrumb] = useState<WorkspaceBreadcrumbState | null>(
    null
  );

  const isEditorRoute = /^\/productions\/[^/]+\/editor\/?$/.test(pathname);

  const moduleLabel = isEditorRoute
    ? 'Editor de producciones'
    : (navigationItems.find((item) => item.to === pathname)?.label ??
      'Página no encontrada');

  return (
    <ThemeProvider>
      <WorkspaceBreadcrumbContext.Provider value={setBreadcrumb}>
        <div className="grid min-h-screen bg-background text-foreground lg:grid-cols-[16rem_minmax(0,1fr)] desktop:h-dvh desktop:min-h-0 desktop:grid-cols-[var(--sidebar-width)_minmax(0,1fr)] desktop:grid-rows-[minmax(0,1fr)] desktop:overflow-hidden">
          <aside className="kinetik-sidebar flex flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:border-r lg:border-b-0 desktop:min-h-0 desktop:overflow-y-auto">
            <div className="border-b border-sidebar-border p-5">
              <Link
                to="/"
                aria-label="Kinetik, ir a Inicio"
                title="Ir a Inicio"
                className="flex items-center gap-3 rounded-control transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-sidebar-ring"
              >
                <img
                  src="/kinetik-icon.png"
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-lg"
                />

                <span className="text-xl font-semibold tracking-tight">
                  Kinetik
                </span>
              </Link>
            </div>

            <nav
              aria-label="Navegación principal"
              className="flex-1 space-y-3 p-3"
            >
              <p className="px-3 text-xs font-medium tracking-wide text-sidebar-muted-foreground uppercase">
                Espacio de trabajo
              </p>

              <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
                {navigationItems.map(({ to, label, icon: Icon }) => (
                  <li key={to}>
                    <Link
                      to={to}
                      activeOptions={{
                        exact: to === '/',
                        includeSearch: false
                      }}
                      activeProps={{
                        'aria-current': 'page'
                      }}
                      className="kinetik-navigation-link flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground"
                    >
                      <Icon className="size-4 shrink-0" aria-hidden="true" />

                      <span>{label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="border-t border-sidebar-border p-4">
              <p className="text-xs text-sidebar-muted-foreground">
                Aplicación local
              </p>
            </div>
          </aside>

          <div className="flex min-w-0 flex-col desktop:min-h-0">
            <header className="flex min-h-16 flex-wrap items-center justify-between gap-4 border-b bg-toolbar px-6 py-3 text-card-foreground desktop:min-h-12 desktop:shrink-0 desktop:gap-2 desktop:px-3 desktop:py-1.5">
              <WorkspaceBreadcrumb
                pathname={pathname}
                moduleLabel={moduleLabel}
                context={breadcrumb}
              />

              <div className="flex shrink-0 items-center gap-4">
                <ConnectionStatus />
                <ThemeToggle />
              </div>
            </header>

            <div className="min-w-0 flex-1 desktop:min-h-0 desktop:overflow-auto">
              <Outlet />
            </div>
          </div>
        </div>
      </WorkspaceBreadcrumbContext.Provider>
    </ThemeProvider>
  );
}
