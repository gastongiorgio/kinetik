import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';
import {
  cleanup,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DashboardResponse, Project } from '@kinetik/contracts';
import { createAppRouter } from '@/router';
import { apiClient } from '@/lib/api/client';
import { getDashboardModule } from '@/lib/api/dashboard';
import { DASHBOARD_STORAGE_KEY } from '@/features/dashboard/dashboard-preferences';

const now = '2026-12-29T12:00:00.000Z';
const id = (n: number) =>
  '550e8400-e29b-41d4-a716-' + String(n).padStart(12, '0');
const project: Project = {
  id: id(1),
  name: 'Proyecto de prueba',
  status: 'ACTIVE',
  description: null,
  niche: null,
  createdAt: now,
  updatedAt: now
};
const production = {
  productionId: id(2),
  productionName: 'Reel de prueba',
  projectId: project.id,
  projectName: project.name,
  contentType: 'REEL' as const
};
const job = {
  ...production,
  jobId: id(3),
  versionNumber: 2,
  generationNumber: 2,
  createdAt: now
};
const result = {
  ...job,
  jobId: id(4),
  generationNumber: 1,
  status: 'COMPLETED' as const,
  progress: 100,
  reviewStatus: 'APPROVED' as const
};
const summary = {
  module: 'summary' as const,
  activeProjects: 1,
  productions: 6,
  activeJobs: 1,
  approvedResults: 4
};

describe('Dashboard de Inicio', () => {
  let client: QueryClient;
  let failJobs: boolean;
  let empty: boolean;
  const makeClient = () =>
    new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } }
    });

  async function show() {
    const router = createAppRouter(
      createMemoryHistory({ initialEntries: ['/'] })
    );
    render(
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    );
    await screen.findByRole('heading', {
      name: 'Tu espacio de trabajo',
      level: 1
    });
    return router;
  }

  function section(name: string) {
    return within(screen.getByRole('region', { name }));
  }

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    client = makeClient();
    failJobs = false;
    empty = false;
    vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
      if (url === '/health') return { data: { status: 'ok', database: 'up' } };
      if (url === '/projects') return { data: empty ? [] : [project] };
      if (url === '/productions' || url === '/assets') return { data: [] };
      if (url === '/assets/capabilities')
        return { data: { maxImportBytes: 536870912 } };
      const params = config?.params as
        { projectId?: string; offset?: number; limit?: number } | undefined;
      const module = url.split('/').at(-1);
      let data: DashboardResponse;
      switch (module) {
        case 'summary':
          data = empty
            ? {
                ...summary,
                activeProjects: 0,
                productions: 0,
                activeJobs: 0,
                approvedResults: 0
              }
            : { ...summary, productions: params?.projectId ? 2 : 6 };
          break;
        case 'drafts':
          data = {
            module,
            items: empty
              ? []
              : [{ ...production, updatedAt: now, status: 'DRAFT' }],
            hasMore: false
          };
          break;
        case 'jobs':
          if (failJobs) throw new Error('Unavailable');
          data = {
            module,
            items: empty
              ? []
              : params?.offset
                ? [
                    {
                      ...job,
                      jobId: id(5),
                      productionName: 'Generación anterior',
                      status: 'FAILED',
                      progress: 25,
                      reviewStatus: null
                    }
                  ]
                : [
                    {
                      ...job,
                      status: 'RUNNING',
                      progress: 42,
                      reviewStatus: null
                    },
                    result
                  ],
            hasMore: !empty && !params?.offset
          };
          break;
        case 'projects':
          if (url !== '/dashboard/projects')
            throw new Error('Unexpected project request');
          data = {
            module,
            items: empty
              ? []
              : [
                  {
                    projectId: project.id,
                    projectName: project.name,
                    productions: 6,
                    updatedAt: now
                  }
                ],
            hasMore: false
          };
          break;
        default:
          throw new Error('Unexpected request: ' + url);
      }
      return { data };
    });
  });

  afterEach(() => {
    cleanup();
    client.clear();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('renders real counts, record states and links to the exact production or result', async () => {
    await show();
    expect(
      await screen.findByRole('heading', {
        name: 'Tu espacio de trabajo',
        level: 1
      })
    ).toBeInTheDocument();
    expect(await section('Resumen general').findByText('6')).toBeVisible();
    const summaryRegion = screen.getByRole('region', {
      name: 'Resumen general'
    });
    expect(screen.getByRole('main')).toHaveClass('@container');
    expect(screen.getByRole('main')).not.toHaveClass('max-w-[76rem]');
    expect(summaryRegion.parentElement).toHaveClass('@min-[60rem]:grid-cols-3');
    expect(summaryRegion.parentElement).not.toHaveClass(
      '@min-[86rem]:grid-cols-4'
    );
    expect(summaryRegion.parentElement).not.toHaveClass('max-w-[76rem]');
    expect(summaryRegion).toHaveClass('col-span-full');
    expect(summaryRegion).not.toHaveClass('@min-[86rem]:col-span-1');
    expect(section('Resumen general').getByText('4')).toBeVisible();
    expect(
      await section('Seguir editando').findByText('Borrador')
    ).toBeVisible();
    expect(
      await section('Videos recientes').findByText('Generando · 42%')
    ).toBeVisible();
    expect(
      section('Videos recientes').getByRole('progressbar')
    ).toHaveAttribute('value', '42');
    const link = await section('Videos recientes').findByRole('link', {
      name: /Listo para descargar/
    });
    expect(link).toHaveTextContent('Reel 1');
    expect(link).toHaveTextContent(production.productionName);
    expect(link).toHaveAttribute(
      'href',
      `/productions/${production.productionId}/editor?jobId=${result.jobId}`
    );
    expect(
      section('Videos recientes').getByText('Listo para descargar')
    ).toBeVisible();
    expect(section('Videos recientes').getAllByRole('link')).toHaveLength(2);
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/dashboard/results',
      expect.anything()
    );
    expect(
      await section('Proyectos activos').findByRole('link', {
        name: /Proyecto de prueba/
      })
    ).toHaveAttribute('href', `/projects?projectId=${project.id}`);
  });

  it('keeps the summary as a full-width row when navigation collapses and expands', async () => {
    await show();
    await section('Resumen general').findByText('6');
    const sidebar = screen.getByRole('complementary', {
      name: 'Barra lateral'
    });
    const toggle = screen.getByRole('button', {
      name: 'Contraer navegación lateral'
    });
    const expectStableLayout = () => {
      const region = screen.getByRole('region', { name: 'Resumen general' });
      expect(region.parentElement?.firstElementChild).toBe(region);
      expect(region.parentElement).toHaveClass('@min-[60rem]:grid-cols-3');
      expect(region.parentElement).not.toHaveClass('@min-[86rem]:grid-cols-4');
      expect(region).toHaveClass('col-span-full');
      expect(region).not.toHaveClass('@min-[86rem]:col-span-1');
      const metrics = region.querySelector('.workspace-panel');
      expect(metrics).toHaveClass('grid-cols-2', '@min-[42rem]:grid-cols-4');
      expect(metrics).not.toHaveClass('@min-[86rem]:grid-cols-2');
    };

    expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    expectStableLayout();
    await userEvent.click(toggle);
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    expectStableLayout();
    await userEvent.click(toggle);
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    expectStableLayout();
  });

  it('filters every visible module by the selected project', async () => {
    await show();
    await section('Resumen general').findByText('6');
    const filter = screen.getByRole('combobox', {
      name: 'Filtrar por proyecto'
    });
    await waitFor(() => expect(filter).toBeEnabled());
    await userEvent.selectOptions(filter, project.id);
    expect(await section('Resumen general').findByText('2')).toBeVisible();
    for (const module of ['summary', 'drafts', 'jobs', 'projects']) {
      expect(apiClient.get).toHaveBeenCalledWith(
        '/dashboard/' + module,
        expect.objectContaining({
          params: expect.objectContaining({ projectId: project.id, limit: 2 })
        })
      );
    }
    expect(
      screen.getByRole('link', { name: 'Crear contenido' })
    ).toHaveAttribute('href', expect.stringContaining(project.id));
  });

  it('opens customization without replacing the workspace; hides, reorders and persists modules', async () => {
    await show();
    await section('Videos recientes').findByText('Generando · 42%');
    await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }));
    const popup = within(
      screen.getByRole('dialog', { name: 'Personalizar Inicio' })
    );
    expect(screen.getByRole('main')).toBeInTheDocument();
    await userEvent.click(
      popup.getByRole('checkbox', { name: 'Videos recientes' })
    );
    await userEvent.click(
      popup.getByRole('button', { name: 'Subir Proyectos activos' })
    );
    await userEvent.click(
      popup.getByRole('button', { name: 'Subir Proyectos activos' })
    );
    await userEvent.click(popup.getByRole('button', { name: 'Listo' }));
    expect(
      screen.queryByRole('region', { name: 'Videos recientes' })
    ).not.toBeInTheDocument();
    const summaryRegion = screen.getByRole('region', {
      name: 'Resumen general'
    });
    expect(summaryRegion.parentElement).toHaveClass('max-w-[76rem]');
    expect(summaryRegion.parentElement).not.toHaveClass(
      '@min-[86rem]:grid-cols-4'
    );
    expect(summaryRegion).toHaveClass('col-span-full');
    expect(summaryRegion).not.toHaveClass('@min-[86rem]:col-span-1');
    const regions = within(screen.getByRole('main')).getAllByRole('region');
    expect(regions.map((region) => region.getAttribute('aria-label'))).toEqual([
      'Resumen general',
      'Proyectos activos',
      'Seguir editando'
    ]);
    expect(
      JSON.parse(localStorage.getItem(DASHBOARD_STORAGE_KEY) ?? '{}')
    ).toMatchObject({ hidden: ['jobs'] });
    cleanup();
    client.clear();
    client = makeClient();
    vi.mocked(apiClient.get).mockClear();
    await show();
    await section('Proyectos activos').findByText('Proyecto de prueba');
    expect(apiClient.get).not.toHaveBeenCalledWith(
      '/dashboard/jobs',
      expect.anything()
    );
    await userEvent.click(screen.getByRole('button', { name: 'Personalizar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Restablecer' }));
    await userEvent.keyboard('{Escape}');
    expect(
      await section('Videos recientes').findByText('Generando · 42%')
    ).toBeVisible();
  });

  it('migrates old preferences without losing a visible video module', async () => {
    localStorage.setItem(
      DASHBOARD_STORAGE_KEY,
      JSON.stringify({
        order: ['summary', 'results', 'drafts', 'projects', 'jobs'],
        hidden: ['jobs', 'projects']
      })
    );
    await show();
    expect(
      await section('Videos recientes').findByText('Listo para descargar')
    ).toBeVisible();
    expect(
      screen.queryByRole('region', { name: 'Proyectos activos' })
    ).not.toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem(DASHBOARD_STORAGE_KEY) ?? '{}')
    ).toEqual({
      order: ['summary', 'jobs', 'drafts', 'projects'],
      hidden: ['projects']
    });
  });

  it('contains failures to the affected module and offers a retry', async () => {
    failJobs = true;
    await show();
    expect(
      await section('Videos recientes').findByRole('alert')
    ).toHaveTextContent('No se pudo consultar');
    expect(await section('Resumen general').findByText('6')).toBeVisible();
    failJobs = false;
    await userEvent.click(
      section('Videos recientes').getByRole('button', {
        name: 'Reintentar'
      })
    );
    expect(
      await section('Videos recientes').findByText('Generando · 42%')
    ).toBeVisible();
  });

  it('offers a paginated overlay instead of growing the dashboard', async () => {
    await show();
    await section('Videos recientes').findByText('Generando · 42%');
    await userEvent.click(
      section('Videos recientes').getByRole('button', {
        name: /Ver todos/
      })
    );
    const dialog = within(
      screen.getByRole('dialog', { name: 'Videos recientes' })
    );
    expect(await dialog.findByText('Generando · 42%')).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Anterior' })).toBeDisabled();
    await userEvent.click(dialog.getByRole('button', { name: 'Siguiente' }));
    expect(await dialog.findByText(/Generación anterior/)).toBeVisible();
    expect(dialog.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
    await userEvent.click(
      dialog.getByRole('button', { name: 'Cerrar listado' })
    );
    expect(
      screen.queryByRole('dialog', { name: 'Videos recientes' })
    ).not.toBeInTheDocument();
  });

  it('recovers from corrupt preferences and distinguishes an empty workspace', async () => {
    localStorage.setItem(
      DASHBOARD_STORAGE_KEY,
      '{"order":["summary","summary"],"hidden":[]}'
    );
    empty = true;
    await show();
    expect(await section('Resumen general').findAllByText('0')).toHaveLength(4);
    expect(
      await section('Seguir editando').findByText(
        'No hay contenido pendiente para retomar.'
      )
    ).toBeVisible();
    expect(
      screen.getByRole('button', { name: 'Crear contenido' })
    ).toBeDisabled();
    expect(
      await section('Videos recientes').findByText(
        'Todavía no hay videos generados.'
      )
    ).toBeVisible();
  });

  it('opens the existing creation panel without requiring a selected project', async () => {
    const router = await show();
    await userEvent.click(
      await screen.findByRole('link', { name: 'Crear contenido' })
    );
    expect(
      await screen.findByRole('heading', { name: 'Contenido', level: 1 })
    ).toBeVisible();
    expect(router.state.location.pathname).toBe('/productions');
    expect(router.state.location.search).toMatchObject({ intent: 'create' });
    expect(
      await screen.findByRole('button', {
        name: 'Crear contenido',
        expanded: true
      })
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens the existing import control from Inicio', async () => {
    const router = await show();
    await userEvent.click(
      await screen.findByRole('link', { name: 'Importar archivos' })
    );
    expect(router.state.location.pathname).toBe('/resources');
    const title = await screen.findByRole('heading', {
      name: 'Importación multimedia'
    });
    expect(title.closest('details')).toHaveAttribute('open');
  });

  it('rejects a response for an unexpected module or project', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: summary });
    await expect(getDashboardModule('jobs', project.id, 2, 0)).rejects.toThrow(
      'Unexpected dashboard module'
    );
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        module: 'drafts',
        items: [
          { ...production, projectId: id(6), updatedAt: now, status: 'DRAFT' }
        ],
        hasMore: false
      }
    });
    await expect(
      getDashboardModule('drafts', project.id, 2, 0)
    ).rejects.toThrow('Unexpected dashboard project');
  });
});
