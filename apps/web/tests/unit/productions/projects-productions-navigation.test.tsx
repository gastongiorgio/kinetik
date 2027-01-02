import type { Production, Project } from '@kinetik/contracts';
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

import { getHealth } from '@/lib/api/health';
import {
  createProduction,
  getProduction,
  getProductions
} from '@/lib/api/productions';
import { getProject, getProjects } from '@/lib/api/projects';
import { createAppRouter } from '@/router';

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

vi.mock('@/lib/api/projects', () => ({
  getProjects: vi.fn(),
  getProject: vi.fn(),
  createProject: vi.fn()
}));

vi.mock('@/lib/api/productions', () => ({
  getProductions: vi.fn(),
  getProduction: vi.fn(),
  createProduction: vi.fn(),
  renameProduction: vi.fn()
}));

const initialDate = '2026-12-08T10:00:00.000Z';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto educativo',
  description: 'Contenido educativo de prueba.',
  niche: 'Educación',
  status: 'ACTIVE',
  createdAt: initialDate,
  updatedAt: initialDate
};

const archivedProject: Project = {
  ...project,
  id: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Proyecto archivado',
  status: 'ARCHIVED'
};

const production: Production = {
  id: '550e8400-e29b-41d4-a716-446655440002',
  projectId: project.id,
  name: 'Reel educativo',
  contentType: 'REEL',
  createdAt: initialDate,
  updatedAt: initialDate
};

const archivedProduction: Production = {
  ...production,
  id: '550e8400-e29b-41d4-a716-446655440003',
  projectId: archivedProject.id,
  name: 'Producción archivada',
  contentType: 'CAROUSEL'
};

const newProductionId = '550e8400-e29b-41d4-a716-446655440004';

const unknownProjectId = '550e8400-e29b-41d4-a716-446655440005';

describe('Projects and Productions navigation', () => {
  let queryClient: QueryClient;
  let storedProductions: Production[];

  const storedProjects = [project, archivedProject];

  beforeEach(() => {
    vi.resetAllMocks();

    localStorage.clear();
    document.documentElement.classList.remove('dark');

    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: 0
        },
        mutations: {
          retry: false,
          gcTime: 0
        }
      }
    });

    storedProductions = [production, archivedProduction];

    vi.mocked(getHealth).mockResolvedValue({
      status: 'ok',
      database: 'up'
    });

    vi.mocked(getProjects).mockResolvedValue(storedProjects);

    vi.mocked(getProject).mockImplementation(async (id) => {
      const found = storedProjects.find((item) => item.id === id);

      if (!found) {
        throw new Error('Project not found');
      }

      return found;
    });

    vi.mocked(getProductions).mockImplementation(async (query = {}) => {
      return query.projectId
        ? storedProductions.filter((item) => item.projectId === query.projectId)
        : storedProductions;
    });

    vi.mocked(getProduction).mockImplementation(async (id) => {
      const found = storedProductions.find((item) => item.id === id);

      if (!found) {
        throw new Error('Production not found');
      }

      return found;
    });

    vi.mocked(createProduction).mockImplementation(async (input) => {
      const created: Production = {
        ...input,
        id: newProductionId,
        createdAt: initialDate,
        updatedAt: initialDate
      };

      storedProductions = [created, ...storedProductions];

      return created;
    });
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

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

  async function selectProject(
    user: ReturnType<typeof userEvent.setup>,
    selected: Project = project
  ) {
    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${selected.name}`
      })
    );

    const region = within(
      await screen.findByRole('region', {
        name: 'Proyecto seleccionado'
      })
    );

    await region.findByText(selected.name);

    return region;
  }

  async function findProductionForm() {
    await screen.findByRole('heading', {
      name: 'Contenido',
      level: 1
    });

    if (!screen.queryByRole('region', { name: 'Crear contenido' })) {
      const trigger = await screen.findByRole('button', {
        name: 'Crear contenido',
        expanded: false
      });

      await waitFor(() => {
        expect(trigger).toBeEnabled();
      });

      await userEvent.setup().click(trigger);
    }

    const form = within(
      await screen.findByRole('region', {
        name: 'Crear contenido'
      })
    );

    await waitFor(() => {
      expect(form.getByLabelText('Proyecto')).toBeEnabled();
    });

    return form;
  }

  it('opens the production list from an active project', async () => {
    const user = userEvent.setup();
    const router = renderRouter('/projects');

    const selected = await selectProject(user);

    await user.click(
      selected.getByRole('button', {
        name: 'Ver contenido'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Contenido',
        level: 1
      })
    ).toBeInTheDocument();

    const form = await findProductionForm();

    expect(router.state.location.pathname).toBe('/productions');

    expect(router.state.location.search).toMatchObject({
      projectId: project.id
    });

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      project.id
    );

    expect(form.getByLabelText('Proyecto')).toHaveValue(project.id);

    expect(
      await screen.findByRole('heading', {
        name: production.name
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: archivedProduction.name
      })
    ).not.toBeInTheDocument();

    expect(getProductions).toHaveBeenCalledWith(
      { projectId: project.id },
      expect.anything()
    );
  });

  it('preselects the project and creates a production from Projects', async () => {
    const user = userEvent.setup();
    const router = renderRouter('/projects');

    const selected = await selectProject(user);

    const creationButton = selected.getByRole('button', {
      name: 'Crear contenido'
    });

    await waitFor(() => {
      expect(creationButton).toBeEnabled();
    });

    await user.click(creationButton);

    const form = await findProductionForm();

    expect(router.state.location.search).toMatchObject({
      projectId: project.id,
      intent: 'create'
    });

    const nameInput = form.getByRole('textbox', {
      name: 'Nombre'
    });

    await waitFor(() => {
      expect(nameInput).toHaveFocus();
    });

    expect(form.getByLabelText('Proyecto')).toHaveValue(project.id);

    await user.type(nameInput, 'Nueva historia educativa');

    await user.click(
      form.getByRole('radio', {
        name: 'Historia'
      })
    );

    await user.click(
      form.getByRole('button', {
        name: 'Crear contenido'
      })
    );

    expect(
      await form.findByText('Contenido creado correctamente.')
    ).toBeInTheDocument();

    expect(
      vi.mocked(createProduction).mock.calls.map(([input]) => input)
    ).toEqual([
      {
        projectId: project.id,
        name: 'Nueva historia educativa',
        contentType: 'STORY'
      }
    ]);

    expect(
      await screen.findByRole('heading', {
        name: 'Nueva historia educativa'
      })
    ).toBeInTheDocument();

    expect(localStorage.getItem('kinetik.selectedProjectId')).toBe(project.id);

    expect(localStorage.getItem('kinetik.selectedProductionId')).toBe(
      newProductionId
    );
  });

  it('allows viewing productions but blocks creation from an archived project', async () => {
    const user = userEvent.setup();
    renderRouter('/projects');

    const selected = await selectProject(user, archivedProject);

    expect(
      selected.getByRole('button', {
        name: 'Crear contenido'
      })
    ).toBeDisabled();

    await user.click(
      selected.getByRole('button', {
        name: 'Ver contenido'
      })
    );

    const form = await findProductionForm();

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      archivedProject.id
    );

    expect(form.getByLabelText('Proyecto')).toHaveValue('');

    expect(
      within(form.getByLabelText('Proyecto')).queryByRole('option', {
        name: archivedProject.name
      })
    ).not.toBeInTheDocument();

    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${archivedProduction.name}`
      })
    );

    const details = within(
      await screen.findByRole('region', {
        name: 'Contenido seleccionado'
      })
    );

    expect(
      await details.findByText(/El proyecto está archivado/)
    ).toBeInTheDocument();

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeDisabled();

    expect(createProduction).not.toHaveBeenCalled();
  });

  it('supports direct access with a valid project context', async () => {
    renderRouter(`/productions?projectId=${project.id}&intent=create`);

    const form = within(
      await screen.findByRole('region', {
        name: 'Crear contenido'
      })
    );

    expect(
      screen.getByRole('button', {
        name: 'Crear contenido',
        expanded: true
      })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(form.getByLabelText('Proyecto')).toBeEnabled();

      expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
        project.id
      );

      expect(form.getByLabelText('Proyecto')).toHaveValue(project.id);
    });

    await waitFor(() => {
      expect(
        form.getByRole('textbox', {
          name: 'Nombre'
        })
      ).toHaveFocus();
    });
  });

  it('ignores invalid project identifiers in the URL', async () => {
    renderRouter('/productions?projectId=invalid-id&intent=create');

    const form = await findProductionForm();

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue('');

    expect(form.getByLabelText('Proyecto')).toHaveValue('');

    expect(
      await screen.findByRole('heading', {
        name: production.name
      })
    ).toBeInTheDocument();

    expect(getProductions).not.toHaveBeenCalledWith(
      { projectId: 'invalid-id' },
      expect.anything()
    );
  });

  it('falls back to the general list for an unavailable project', async () => {
    renderRouter(`/productions?projectId=${unknownProjectId}`);

    expect(
      await screen.findByText(/El proyecto solicitado no está disponible/)
    ).toBeInTheDocument();

    const form = await findProductionForm();

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue('');

    expect(form.getByLabelText('Proyecto')).toHaveValue('');

    expect(
      await screen.findByRole('heading', {
        name: production.name
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', {
        name: archivedProduction.name
      })
    ).toBeInTheDocument();
  });

  it('opens the general workspace from the sidebar without keeping the entry filter', async () => {
    const user = userEvent.setup();

    renderRouter(`/productions?projectId=${project.id}`);

    await findProductionForm();

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      project.id
    );

    await user.click(
      screen.getByRole('link', {
        name: 'Proyectos'
      })
    );

    await screen.findByRole('heading', {
      name: 'Proyectos',
      level: 1
    });

    await user.click(
      screen.getByRole('link', {
        name: 'Contenido'
      })
    );

    const form = await findProductionForm();

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue('');

    expect(form.getByLabelText('Proyecto')).toHaveValue('');

    expect(
      await screen.findByRole('heading', {
        name: archivedProduction.name
      })
    ).toBeInTheDocument();
  });

  it('displays the selected project in the breadcrumb and allows clearing it', async () => {
    const user = userEvent.setup();

    renderRouter('/projects');

    await selectProject(user);

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    expect(await breadcrumb.findByText(project.name)).toHaveAttribute(
      'aria-current',
      'page'
    );

    await user.click(
      breadcrumb.getByRole('link', {
        name: 'Volver a proyectos'
      })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: `Seleccionar ${project.name}`
        })
      ).toHaveAttribute('aria-pressed', 'false');
    });

    await waitFor(() => {
      expect(breadcrumb.queryByText(project.name)).not.toBeInTheDocument();

      expect(localStorage.getItem('kinetik.selectedProjectId')).toBeNull();
    });
  });

  it('returns to the contextual project from a production URL', async () => {
    const user = userEvent.setup();

    localStorage.setItem('kinetik.selectedProjectId', archivedProject.id);

    const router = renderRouter(`/productions?projectId=${project.id}`);

    await findProductionForm();

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    await user.click(
      await breadcrumb.findByRole('link', {
        name: 'Volver al proyecto'
      })
    );

    const selected = within(
      await screen.findByRole('region', {
        name: 'Proyecto seleccionado'
      })
    );

    expect(await selected.findByText(project.name)).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/projects');

    expect(router.state.location.search).toMatchObject({
      projectId: project.id
    });

    await waitFor(() => {
      expect(localStorage.getItem('kinetik.selectedProjectId')).toBe(
        project.id
      );
    });
  });

  it('opens the general project list from the breadcrumb', async () => {
    const user = userEvent.setup();

    localStorage.setItem('kinetik.selectedProjectId', project.id);

    renderRouter(`/productions?projectId=${project.id}`);

    await findProductionForm();

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    await user.click(
      await breadcrumb.findByRole('link', {
        name: 'Ir al listado de proyectos'
      })
    );

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: `Seleccionar ${project.name}`
        })
      ).toHaveAttribute('aria-pressed', 'false');
    });

    await waitFor(() => {
      expect(localStorage.getItem('kinetik.selectedProjectId')).toBeNull();
    });
  });

  it('updates the breadcrumb when the production filter changes', async () => {
    const user = userEvent.setup();

    renderRouter(`/productions?projectId=${project.id}`);

    await findProductionForm();

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    expect(await breadcrumb.findByText(project.name)).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText('Filtrar por proyecto'),
      archivedProject.id
    );

    expect(
      await breadcrumb.findByText(archivedProject.name)
    ).toBeInTheDocument();

    expect(breadcrumb.queryByText(project.name)).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filtrar por proyecto'), '');

    await waitFor(() => {
      expect(
        breadcrumb.queryByText(archivedProject.name)
      ).not.toBeInTheDocument();

      expect(breadcrumb.getByText('Contenido')).toHaveAttribute(
        'aria-current',
        'page'
      );
    });
  });

  it('shows the creation context until a production is created', async () => {
    const user = userEvent.setup();

    renderRouter(`/productions?projectId=${project.id}&intent=create`);

    const form = await findProductionForm();

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    expect(await breadcrumb.findByText('Crear contenido')).toHaveAttribute(
      'aria-current',
      'page'
    );

    await user.type(
      form.getByRole('textbox', {
        name: 'Nombre'
      }),
      'Producción desde breadcrumb'
    );

    await user.click(
      form.getByRole('button', {
        name: 'Crear contenido'
      })
    );

    await form.findByText('Contenido creado correctamente.');

    await waitFor(() => {
      expect(breadcrumb.getByText('Contenido')).toHaveAttribute(
        'aria-current',
        'page'
      );

      expect(breadcrumb.queryByText('Crear contenido')).not.toBeInTheDocument();
    });
  });

  it('navigates home through the Kinetik brand without clearing the selected project', async () => {
    const user = userEvent.setup();

    const router = renderRouter('/projects');

    await selectProject(user);

    await user.click(
      screen.getByRole('link', {
        name: 'Kinetik, ir a Inicio'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Tu espacio de trabajo',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/');

    const breadcrumb = within(
      screen.getByRole('navigation', {
        name: 'Navegación contextual'
      })
    );

    expect(breadcrumb.getByText('Inicio')).toHaveAttribute(
      'aria-current',
      'page'
    );

    expect(breadcrumb.queryByText(project.name)).not.toBeInTheDocument();

    expect(localStorage.getItem('kinetik.selectedProjectId')).toBe(project.id);
  });
});
