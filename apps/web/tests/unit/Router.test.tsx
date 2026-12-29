import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';

import { cleanup, render, screen } from '@testing-library/react';

import userEvent from '@testing-library/user-event';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getHealth } from '@/lib/api/health';
import { getProductions } from '@/lib/api/productions';
import { getProjects } from '@/lib/api/projects';
import {
  getMediaAssets,
  getMediaImportCapabilities
} from '@/lib/api/resources';

import { createAppRouter } from '@/router';
import { THEME_STORAGE_KEY } from '@/theme/theme';

vi.mock('@/lib/api/dashboard', () => ({
  getDashboardModule: async (module: string) =>
    module === 'summary'
      ? {
          module,
          activeProjects: 0,
          productions: 0,
          activeJobs: 0,
          approvedResults: 0
        }
      : { module, items: [], hasMore: false }
}));

vi.mock('@/lib/api/health', () => ({
  getHealth: vi.fn()
}));

vi.mock('@/lib/api/productions', () => ({
  getProductions: vi.fn(),
  getProduction: vi.fn(),
  createProduction: vi.fn(),
  renameProduction: vi.fn()
}));

vi.mock('@/lib/api/projects', () => ({
  getProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn()
}));

vi.mock('@/lib/api/resources', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api/resources')>();

  return {
    ...actual,
    getMediaAssets: vi.fn(),
    getMediaImportCapabilities: vi.fn()
  };
});

describe('Router', () => {
  let queryClient: QueryClient;

  function renderRouter(path: string) {
    const router = createAppRouter(
      createMemoryHistory({
        initialEntries: [path]
      })
    );

    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    );

    return router;
  }

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');

    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0
        }
      }
    });

    vi.mocked(getHealth).mockReset();

    vi.mocked(getHealth).mockResolvedValue({
      status: 'ok',
      database: 'up'
    });

    vi.mocked(getProjects).mockReset();
    vi.mocked(getProjects).mockResolvedValue([]);

    vi.mocked(getProductions).mockReset();
    vi.mocked(getProductions).mockResolvedValue([]);

    vi.mocked(getMediaAssets).mockReset();
    vi.mocked(getMediaAssets).mockResolvedValue([]);

    vi.mocked(getMediaImportCapabilities).mockReset();
    vi.mocked(getMediaImportCapabilities).mockResolvedValue({
      maxImportBytes: 536_870_912
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('renders the home route', async () => {
    renderRouter('/');

    expect(
      await screen.findByRole('heading', {
        name: 'Tu espacio de trabajo',
        level: 1
      })
    ).toBeInTheDocument();
  });

  it('renders the not found page for unknown routes', async () => {
    renderRouter('/unknown-route');

    expect(
      await screen.findByRole('heading', {
        name: 'Página no encontrada'
      })
    ).toBeInTheDocument();
  });

  it('allows returning to the home route', async () => {
    const user = userEvent.setup();

    const router = renderRouter('/unknown-route');

    await user.click(
      await screen.findByRole('link', {
        name: 'Volver al inicio'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Tu espacio de trabajo',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/');
  });

  it.each([
    ['Proyectos', '/projects'],
    ['Biblioteca', '/resources'],
    ['Contenido', '/productions'],
    ['Plantillas', '/templates'],
    ['Herramientas', '/tools'],
    ['Configuración', '/settings']
  ])('navigates to %s from the sidebar', async (label, path) => {
    const user = userEvent.setup();
    const router = renderRouter('/');

    expect(
      await screen.findByRole('link', {
        name: 'Inicio'
      })
    ).toHaveAttribute('aria-current', 'page');

    await user.click(
      screen.getByRole('link', {
        name: label
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: label,
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(path);

    expect(
      screen.getByRole('link', {
        name: label
      })
    ).toHaveAttribute('aria-current', 'page');

    expect(
      screen.getByRole('link', {
        name: 'Inicio'
      })
    ).not.toHaveAttribute('aria-current', 'page');
  });

  it('collapses and expands navigation while preserving route access', async () => {
    const user = userEvent.setup();
    const router = renderRouter('/');

    const toggle = await screen.findByRole('button', {
      name: 'Contraer navegación lateral'
    });

    const sidebar = screen.getByRole('complementary', {
      name: 'Barra lateral'
    });

    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    await user.click(toggle);

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');

    expect(localStorage.getItem('kinetik.sidebar.collapsed.v1')).toBe('true');

    const projects = screen.getByRole('link', {
      name: 'Proyectos'
    });

    expect(projects).toHaveAttribute('title', 'Proyectos');

    await user.click(projects);

    expect(
      await screen.findByRole('heading', {
        name: 'Proyectos',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/projects');
    expect(projects).toHaveAttribute('aria-current', 'page');
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');

    await user.click(
      screen.getByRole('button', {
        name: 'Expandir navegación lateral'
      })
    );

    expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    expect(localStorage.getItem('kinetik.sidebar.collapsed.v1')).toBe('false');

    expect(router.state.location.pathname).toBe('/projects');
  });

  it('restores the saved sidebar preference', async () => {
    localStorage.setItem('kinetik.sidebar.collapsed.v1', 'true');

    renderRouter('/projects');

    const toggle = await screen.findByRole('button', {
      name: 'Expandir navegación lateral'
    });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.getByRole('complementary', {
        name: 'Barra lateral'
      })
    ).toHaveAttribute('data-collapsed', 'true');

    expect(
      screen.getByRole('link', {
        name: 'Proyectos'
      })
    ).toHaveAttribute('aria-current', 'page');
  });

  it('supports direct access to a module route', async () => {
    renderRouter('/productions');

    expect(
      await screen.findByRole('heading', {
        name: 'Contenido',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('link', {
        name: 'Contenido'
      })
    ).toHaveAttribute('aria-current', 'page');
  });

  it('loads the resource library on direct access', async () => {
    renderRouter('/resources');

    expect(
      await screen.findByRole('heading', {
        name: 'Biblioteca',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByText('No hay recursos para mostrar')
    ).toBeInTheDocument();

    expect(getMediaAssets).toHaveBeenCalled();
  });

  it('preserves the selected theme across routes', async () => {
    const user = userEvent.setup();

    renderRouter('/');

    await user.click(
      await screen.findByRole('button', {
        name: 'Activar tema claro'
      })
    );

    await user.click(
      screen.getByRole('link', {
        name: 'Proyectos'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Proyectos',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Activar tema oscuro'
      })
    ).toBeInTheDocument();

    expect(document.documentElement).not.toHaveClass('dark');

    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });
});
