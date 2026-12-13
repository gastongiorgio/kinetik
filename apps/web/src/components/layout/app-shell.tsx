import { useEffect, useState } from 'react';

import { Link, Outlet, useRouterState } from '@tanstack/react-router';

import {
  Clapperboard,
  FolderOpen,
  Images,
  LayoutDashboard,
  LayoutTemplate,
  PanelLeftClose,
  PanelLeftOpen,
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
import { NotificationProvider } from '@/components/ui/notification-toast';

const SIDEBAR_STORAGE_KEY = 'kinetik.sidebar.collapsed.v1';

function readSidebarPreference(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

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
    label: 'Contenido',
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    readSidebarPreference
  );

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(sidebarCollapsed));
    } catch {
      // La navegacion funciona sin almacenamiento local.
    }
  }, [sidebarCollapsed]);

  const sidebarAction = sidebarCollapsed
    ? 'Expandir navegación lateral'
    : 'Contraer navegación lateral';

  const SidebarIcon = sidebarCollapsed ? PanelLeftOpen : PanelLeftClose;

  const pathname = useRouterState({
    select: (state) => state.location.pathname
  });

  const [breadcrumb, setBreadcrumb] = useState<WorkspaceBreadcrumbState | null>(
    null
  );

  const isEditorRoute = /^\/productions\/[^/]+\/editor\/?$/.test(pathname);

  const moduleLabel = isEditorRoute
    ? 'Editor'
    : (navigationItems.find((item) => item.to === pathname)?.label ??
      'Página no encontrada');

  return (
    <ThemeProvider>
      <NotificationProvider>
        <WorkspaceBreadcrumbContext.Provider value={setBreadcrumb}>
          <div
            className={`grid min-h-screen bg-background text-foreground lg:grid-cols-[16rem_minmax(0,1fr)] desktop:h-dvh desktop:min-h-0 desktop:grid-rows-[minmax(0,1fr)] desktop:overflow-hidden ${
              sidebarCollapsed
                ? 'desktop:grid-cols-[4rem_minmax(0,1fr)]'
                : 'desktop:grid-cols-[var(--sidebar-width)_minmax(0,1fr)]'
            }`}
          >
            <aside
              id="kinetik-main-sidebar"
              aria-label="Barra lateral"
              data-collapsed={sidebarCollapsed}
              className="kinetik-sidebar flex min-w-0 flex-col border-b border-sidebar-border bg-sidebar text-sidebar-foreground lg:border-r lg:border-b-0 desktop:min-h-0 desktop:overflow-x-hidden desktop:overflow-y-auto"
            >
              <div className="p-5 desktop:px-3">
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

                  <span
                    className={`text-xl font-semibold tracking-tight ${
                      sidebarCollapsed ? 'desktop:sr-only' : ''
                    }`}
                  >
                    Kinetik
                  </span>
                </Link>
              </div>

              <nav
                aria-label="Navegación principal"
                className="flex-1 space-y-3 p-3 desktop:px-2"
              >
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
                        aria-label={label}
                        title={label}
                        className="kinetik-navigation-link flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-sidebar-ring data-[status=active]:bg-sidebar-accent data-[status=active]:text-sidebar-accent-foreground desktop:h-12 desktop:px-3 desktop:py-0"
                      >
                        <Icon
                          className="size-4 shrink-0 desktop:size-5"
                          aria-hidden="true"
                        />

                        <span
                          className={
                            sidebarCollapsed ? 'desktop:sr-only' : undefined
                          }
                        >
                          {label}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>

              <div
                className={`border-t border-sidebar-border p-4 ${
                  sidebarCollapsed ? 'desktop:hidden' : ''
                }`}
              >
                <p className="text-xs text-sidebar-muted-foreground">
                  Aplicación local
                </p>
              </div>
            </aside>

            <div className="flex min-w-0 flex-col desktop:min-h-0">
              <header className="flex min-h-16 flex-wrap items-center justify-between gap-4 border-b bg-toolbar px-6 py-3 text-card-foreground desktop:min-h-12 desktop:shrink-0 desktop:gap-2 desktop:px-3 desktop:py-1.5">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <button
                    type="button"
                    aria-label={sidebarAction}
                    title={sidebarAction}
                    aria-controls="kinetik-main-sidebar"
                    aria-expanded={!sidebarCollapsed}
                    className="hidden size-8 shrink-0 items-center justify-center rounded-control text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring desktop:inline-flex"
                    onClick={() => setSidebarCollapsed((current) => !current)}
                  >
                    <SidebarIcon
                      aria-hidden="true"
                      className="pointer-events-none size-4"
                    />
                  </button>

                  <WorkspaceBreadcrumb
                    pathname={pathname}
                    moduleLabel={moduleLabel}
                    context={breadcrumb}
                  />
                </div>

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
      </NotificationProvider>
    </ThemeProvider>
  );
}
