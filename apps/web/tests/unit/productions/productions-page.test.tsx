import {
  createProductionSchema,
  productionQuerySchema,
  updateProductionSchema,
  type Production,
  type Project
} from '@kinetik/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { productionKeys } from '@/features/productions/hooks/use-productions';
import { apiClient } from '@/lib/api/client';
import { ProductionsPage } from '@/pages/productions-page';

const storageKey = 'kinetik.selectedProductionId';

const initialDate = '2026-12-08T10:00:00.000Z';
const updateDate = '2026-12-08T10:15:00.000Z';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto educativo',
  description: null,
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
  name: 'Producción educativa',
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

describe('ProductionsPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    localStorage.clear();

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
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  function renderPage() {
    return render(
      <QueryClientProvider client={queryClient}>
        <ProductionsPage />
      </QueryClientProvider>
    );
  }

  function mockApi(
    initialProductions: Production[] = [production, archivedProduction],
    initialProjects: Project[] = [project, archivedProject]
  ) {
    let storedProductions = [...initialProductions];

    const controls = {
      failProjects: false,
      failList: false,
      failDetail: false
    };

    const get = vi
      .spyOn(apiClient, 'get')
      .mockImplementation(async (url, config) => {
        if (url === '/projects') {
          if (controls.failProjects) {
            throw new Error('Projects request failed');
          }

          return { data: initialProjects };
        }

        if (url === '/productions') {
          if (controls.failList) {
            throw new Error('Productions request failed');
          }

          const { projectId } = productionQuerySchema.parse(
            config?.params ?? {}
          );

          return {
            data: projectId
              ? storedProductions.filter((item) => item.projectId === projectId)
              : storedProductions
          };
        }

        if (url.startsWith('/productions/')) {
          if (controls.failDetail) {
            throw new Error('Production detail failed');
          }

          const id = url.slice('/productions/'.length);

          const found = storedProductions.find((item) => item.id === id);

          if (!found) {
            throw new Error('Production not found');
          }

          return { data: found };
        }

        throw new Error(`Unexpected request: ${url}`);
      });

    const post = vi
      .spyOn(apiClient, 'post')
      .mockImplementation(async (url, input) => {
        if (url !== '/productions') {
          throw new Error(`Unexpected request: ${url}`);
        }

        const data = createProductionSchema.parse(input);

        const created: Production = {
          id: newProductionId,
          ...data,
          createdAt: initialDate,
          updatedAt: initialDate
        };

        storedProductions = [created, ...storedProductions];

        return { data: created };
      });

    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockImplementation(async (url, input) => {
        const id = url.slice('/productions/'.length);

        const current = storedProductions.find((item) => item.id === id);

        if (!current) {
          throw new Error('Production not found');
        }

        const data = updateProductionSchema.parse(input);

        const updated: Production = {
          ...current,
          name: data.name,
          updatedAt: data.name === current.name ? current.updatedAt : updateDate
        };

        storedProductions = storedProductions.map((item) =>
          item.id === id ? updated : item
        );

        return { data: updated };
      });

    return {
      get,
      post,
      patch,
      controls
    };
  }

  async function findCreationForm() {
    const form = screen.getByRole('region', {
      name: 'Nueva producción'
    });

    await waitFor(() => {
      expect(within(form).getByLabelText('Proyecto')).toBeEnabled();
    });

    return within(form);
  }

  async function selectProduction(
    user: ReturnType<typeof userEvent.setup>,
    item: Production = production
  ) {
    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${item.name}`
      })
    );

    const details = screen.getByRole('region', {
      name: 'Producción seleccionada'
    });

    await within(details).findByText(item.name);

    await within(details).findByRole('button', {
      name: 'Cambiar nombre'
    });

    return within(details);
  }

  it('shows loading states while retrieving data', () => {
    vi.spyOn(apiClient, 'get').mockImplementation(
      () => new Promise<never>(() => {})
    );

    renderPage();

    expect(screen.getByText('Cargando proyectos...')).toBeInTheDocument();

    expect(screen.getByText('Cargando producciones...')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Crear producción'
      })
    ).toBeDisabled();
  });

  it('shows an empty state when no productions exist', async () => {
    mockApi([]);

    renderPage();

    expect(
      await screen.findByText('Todavía no tenés producciones')
    ).toBeInTheDocument();
  });

  it('disables creation when no active projects exist', async () => {
    mockApi([archivedProduction], [archivedProject]);

    renderPage();

    expect(
      await screen.findByText(
        'Necesitás un proyecto activo para crear una producción.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Crear producción'
      })
    ).toBeDisabled();
  });

  it('offers only active projects for creation and all projects for filtering', async () => {
    mockApi();

    renderPage();

    const form = await findCreationForm();

    const projectSelect = form.getByLabelText('Proyecto');

    expect(
      within(projectSelect).getByRole('option', {
        name: project.name
      })
    ).toBeInTheDocument();

    expect(
      within(projectSelect).queryByRole('option', {
        name: archivedProject.name
      })
    ).not.toBeInTheDocument();

    expect(
      within(screen.getByLabelText('Filtrar por proyecto')).getByRole(
        'option',
        {
          name: `${archivedProject.name} (Archivado)`
        }
      )
    ).toBeInTheDocument();
  });

  it('filters productions through the API', async () => {
    const user = userEvent.setup();
    const { get } = mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    await findCreationForm();

    await user.selectOptions(
      screen.getByLabelText('Filtrar por proyecto'),
      archivedProject.id
    );

    await screen.findByRole('heading', {
      name: archivedProduction.name
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: production.name
        })
      ).not.toBeInTheDocument();
    });

    expect(get).toHaveBeenCalledWith(
      '/productions',
      expect.objectContaining({
        params: { projectId: archivedProject.id }
      })
    );
  });

  it('selects and deselects a production', async () => {
    const user = userEvent.setup();
    const { get } = mockApi();

    renderPage();

    const details = await selectProduction(user);

    expect(
      details.getByRole('button', {
        name: 'Quitar selección'
      })
    ).toBeInTheDocument();

    expect(localStorage.getItem(storageKey)).toBe(production.id);

    expect(get).toHaveBeenCalledWith(
      `/productions/${production.id}`,
      expect.objectContaining({
        signal: expect.anything()
      })
    );

    await user.click(
      details.getByRole('button', {
        name: 'Quitar selección'
      })
    );

    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(
      screen.getByText('Ninguna producción seleccionada')
    ).toBeInTheDocument();
  });

  it('integrates editor actions into the selected production card', async () => {
    const user = userEvent.setup();
    const onOpenEditor = vi.fn();

    mockApi();

    render(
      <QueryClientProvider client={queryClient}>
        <ProductionsPage onOpenEditor={onOpenEditor} />
      </QueryClientProvider>
    );

    await screen.findByRole('heading', {
      name: production.name
    });

    expect(
      screen.queryByRole('button', {
        name: 'Abrir editor'
      })
    ).not.toBeInTheDocument();

    const details = await selectProduction(user);

    const openEditor = details.getByRole('button', {
      name: 'Abrir editor'
    });

    await waitFor(() => {
      expect(openEditor).toBeEnabled();
    });

    expect(
      screen.getAllByRole('heading', {
        name: production.name
      })
    ).toHaveLength(1);

    expect(details.getByText(/^Creada:/)).toBeInTheDocument();

    expect(details.getByText(/^Modificada:/)).toBeInTheDocument();

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeInTheDocument();

    await user.click(openEditor);

    expect(onOpenEditor).toHaveBeenCalledExactlyOnceWith(production.id);

    await user.click(
      details.getByRole('button', {
        name: 'Quitar selección'
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Abrir editor'
      })
    ).not.toBeInTheDocument();
  });

  it('restores a valid persisted selection', async () => {
    localStorage.setItem(storageKey, production.id);

    mockApi();

    renderPage();

    const details = await screen.findByRole('region', {
      name: 'Producción seleccionada'
    });

    expect(
      await within(details).findByText(production.name)
    ).toBeInTheDocument();
  });

  it('does not select a production absent from the list', async () => {
    localStorage.setItem(storageKey, production.id);

    mockApi([]);

    renderPage();

    await screen.findByText('Todavía no tenés producciones');

    expect(
      screen.queryByRole('region', {
        name: 'Producción seleccionada'
      })
    ).not.toBeInTheDocument();
  });

  it('ignores invalid persisted identifiers', async () => {
    localStorage.setItem(storageKey, 'invalid-id');

    const { get } = mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    expect(
      screen.queryByRole('region', {
        name: 'Producción seleccionada'
      })
    ).not.toBeInTheDocument();

    expect(get).not.toHaveBeenCalledWith(
      '/productions/invalid-id',
      expect.anything()
    );
  });

  it.each([
    ['REEL', 'Reel'],
    ['STORY', 'Historia'],
    ['CAROUSEL', 'Carrusel']
  ] as const)(
    'creates a %s production and updates the workspace',
    async (contentType, label) => {
      const user = userEvent.setup();
      const { post } = mockApi([]);

      renderPage();

      const form = await findCreationForm();

      await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

      await user.type(
        form.getByRole('textbox', { name: 'Nombre' }),
        ' Nueva producción de prueba '
      );

      await user.click(form.getByRole('radio', { name: label }));

      await user.click(
        form.getByRole('button', {
          name: 'Crear producción'
        })
      );

      expect(
        await form.findByText('Producción creada correctamente.')
      ).toBeInTheDocument();

      expect(
        await screen.findByRole('heading', {
          name: 'Nueva producción de prueba'
        })
      ).toBeInTheDocument();

      expect(post).toHaveBeenCalledExactlyOnceWith('/productions', {
        projectId: project.id,
        name: 'Nueva producción de prueba',
        contentType
      });

      expect(form.getByRole('textbox', { name: 'Nombre' })).toHaveValue('');

      expect(form.getByLabelText('Proyecto')).toHaveValue(project.id);

      expect(form.getByRole('radio', { name: label })).toBeChecked();

      expect(localStorage.getItem(storageKey)).toBe(newProductionId);

      const details = await screen.findByRole('region', {
        name: 'Producción seleccionada'
      });

      expect(
        await within(details).findByText('Nueva producción de prueba')
      ).toBeInTheDocument();
    }
  );

  it('rejects creation without a project or name', async () => {
    const user = userEvent.setup();
    const { post } = mockApi([]);

    renderPage();

    const form = await findCreationForm();

    await user.click(
      form.getByRole('button', {
        name: 'Crear producción'
      })
    );

    expect(
      form.getByText('Seleccioná un proyecto activo.')
    ).toBeInTheDocument();

    expect(
      form.getByText('Ingresá un nombre para la producción.')
    ).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
  });

  it('rejects names exceeding the maximum length', async () => {
    const user = userEvent.setup();
    const { post } = mockApi([]);

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    fireEvent.change(form.getByRole('textbox', { name: 'Nombre' }), {
      target: { value: 'a'.repeat(121) }
    });

    await user.click(
      form.getByRole('button', {
        name: 'Crear producción'
      })
    );

    expect(
      form.getByText('El nombre no puede superar los 120 caracteres.')
    ).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
  });

  it('preserves creation values after a failed request', async () => {
    const user = userEvent.setup();
    const { post } = mockApi([]);

    post.mockRejectedValue(new Error('Creation failed'));

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      production.name
    );

    await user.click(form.getByRole('radio', { name: 'Historia' }));

    await user.click(
      form.getByRole('button', {
        name: 'Crear producción'
      })
    );

    expect(
      await form.findByText(/No se pudo confirmar la creación/)
    ).toBeInTheDocument();

    expect(form.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
      production.name
    );

    expect(form.getByLabelText('Proyecto')).toHaveValue(project.id);

    expect(form.getByRole('radio', { name: 'Historia' })).toBeChecked();

    expect(post).toHaveBeenCalledTimes(1);
  });

  it('renames a production and refreshes its list and detail', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    renderPage();

    const details = await selectProduction(user);

    await waitFor(() => {
      expect(
        details.getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();
    });

    await user.click(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    );

    const input = details.getByRole('textbox', {
      name: 'Nuevo nombre'
    });

    await user.clear(input);
    await user.type(input, ' Nuevo nombre ');

    await user.click(
      details.getByRole('button', {
        name: 'Guardar nombre'
      })
    );

    expect(
      await details.findByText('Nombre guardado correctamente.')
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', {
        name: 'Nuevo nombre'
      })
    ).toBeInTheDocument();

    expect(details.getByText('Nuevo nombre')).toBeInTheDocument();

    expect(patch).toHaveBeenCalledExactlyOnceWith(
      `/productions/${production.id}`,
      { name: 'Nuevo nombre' }
    );
  });

  it('preserves the entered name after a failed rename', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    patch.mockRejectedValue(new Error('Rename failed'));

    renderPage();

    const details = await selectProduction(user);

    await waitFor(() => {
      expect(
        details.getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();
    });

    await user.click(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    );

    const input = details.getByRole('textbox', {
      name: 'Nuevo nombre'
    });

    await user.clear(input);
    await user.type(input, 'Nombre pendiente');

    await user.click(
      details.getByRole('button', {
        name: 'Guardar nombre'
      })
    );

    expect(
      await details.findByText(/No se pudo confirmar el cambio de nombre/)
    ).toBeInTheDocument();

    expect(input).toHaveValue('Nombre pendiente');

    expect(
      screen.getByRole('heading', {
        name: production.name
      })
    ).toBeInTheDocument();
  });

  it('allows cancelling a rename without writing', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    renderPage();

    const details = await selectProduction(user);

    await waitFor(() => {
      expect(
        details.getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();
    });

    await user.click(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    );

    await user.clear(
      details.getByRole('textbox', {
        name: 'Nuevo nombre'
      })
    );

    await user.click(
      details.getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(
      details.queryByRole('textbox', {
        name: 'Nuevo nombre'
      })
    ).not.toBeInTheDocument();

    expect(patch).not.toHaveBeenCalled();
  });

  it('allows consultation but not renaming for archived projects', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    renderPage();

    await findCreationForm();

    const details = await selectProduction(user, archivedProduction);

    expect(details.getByText(/El proyecto está archivado/)).toBeInTheDocument();

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeDisabled();

    expect(patch).not.toHaveBeenCalled();
  });

  it('recovers from a production list failure', async () => {
    const user = userEvent.setup();
    const { controls } = mockApi();

    controls.failList = true;

    renderPage();

    expect(
      await screen.findByText('No se pudieron cargar las producciones.')
    ).toBeInTheDocument();

    controls.failList = false;

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar listado'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: production.name
      })
    ).toBeInTheDocument();
  });

  it('does not show stale productions after a failed refresh', async () => {
    const { controls } = mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    controls.failList = true;

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: productionKeys.lists()
      });
    });

    expect(
      await screen.findByText('No se pudieron cargar las producciones.')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: production.name
      })
    ).not.toBeInTheDocument();
  });

  it('recovers from a selected production request failure', async () => {
    const user = userEvent.setup();
    const { controls } = mockApi();

    controls.failDetail = true;

    renderPage();

    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    );

    const details = within(
      screen.getByRole('region', {
        name: 'Producción seleccionada'
      })
    );

    expect(
      await details.findByText(
        'No se pudo consultar la producción seleccionada.'
      )
    ).toBeInTheDocument();

    controls.failDetail = false;

    await user.click(
      details.getByRole('button', {
        name: 'Reintentar consulta'
      })
    );

    expect(await details.findByText(production.name)).toBeInTheDocument();

    expect(
      await details.findByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeInTheDocument();
  });

  it('blocks writes when project data is unavailable and allows recovery', async () => {
    const user = userEvent.setup();
    const { controls } = mockApi();

    controls.failProjects = true;

    renderPage();

    expect(
      await screen.findByText('No se pudieron cargar los proyectos.')
    ).toBeInTheDocument();

    const details = await selectProduction(user);

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeDisabled();

    expect(
      screen.getByRole('button', {
        name: 'Crear producción'
      })
    ).toBeDisabled();

    controls.failProjects = false;

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar proyectos'
      })
    );

    await waitFor(() => {
      expect(
        details.getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();

      expect(
        screen.getByRole('button', {
          name: 'Crear producción'
        })
      ).toBeEnabled();
    });
  });

  it('clears the selection when the project filter changes', async () => {
    const user = userEvent.setup();

    mockApi();

    renderPage();

    await selectProduction(user);
    await findCreationForm();

    await user.selectOptions(
      screen.getByLabelText('Filtrar por proyecto'),
      archivedProject.id
    );

    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(
      screen.queryByRole('region', {
        name: 'Producción seleccionada'
      })
    ).not.toBeInTheDocument();
  });

  it('adjusts the active filter after creating a production in another project', async () => {
    const user = userEvent.setup();

    mockApi();

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(
      screen.getByLabelText('Filtrar por proyecto'),
      archivedProject.id
    );

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      'Nueva pieza educativa'
    );

    await user.click(
      form.getByRole('button', {
        name: 'Crear producción'
      })
    );

    await form.findByText('Producción creada correctamente.');

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      project.id
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Nueva pieza educativa'
      })
    ).toBeInTheDocument();

    const details = await screen.findByRole('region', {
      name: 'Producción seleccionada'
    });

    expect(
      await within(details).findByText('Nueva pieza educativa')
    ).toBeInTheDocument();
  });
});
