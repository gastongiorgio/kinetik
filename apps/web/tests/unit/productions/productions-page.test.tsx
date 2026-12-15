import { NotificationProvider } from '@/components/ui/notification-toast';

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
        <NotificationProvider>
          <ProductionsPage />
        </NotificationProvider>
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

    const form = screen.getByRole('region', {
      name: 'Crear contenido'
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
      name: 'Contenido seleccionado'
    });

    await within(details).findByText(item.name);

    await within(details).findByRole('button', {
      name: 'Cambiar nombre'
    });

    return within(details);
  }

  it('keeps creation hidden until requested and preserves form values', async () => {
    const user = userEvent.setup();
    const { post } = mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    expect(
      screen.queryByRole('region', { name: 'Crear contenido' })
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: 'Actualizar' })
    ).not.toBeInTheDocument();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      'Contenido pendiente'
    );

    await user.click(form.getByRole('radio', { name: 'Historia' }));

    const close = screen.getByRole('button', {
      name: 'Crear contenido',
      expanded: true
    });

    expect(close).toHaveAttribute('aria-expanded', 'true');

    await user.click(close);

    expect(
      screen.queryByRole('region', { name: 'Crear contenido' })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Crear contenido' })
    ).toHaveAttribute('aria-expanded', 'false');

    const reopened = await findCreationForm();

    expect(reopened.getByLabelText('Proyecto')).toHaveValue(project.id);

    expect(reopened.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
      'Contenido pendiente'
    );

    expect(reopened.getByRole('radio', { name: 'Historia' })).toBeChecked();

    expect(post).not.toHaveBeenCalled();
  });

  it('dismisses the creation overlay without losing its values', async () => {
    const user = userEvent.setup();
    const { post } = mockApi();

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    const input = form.getByRole('textbox', {
      name: 'Nombre'
    });

    await user.type(input, 'Contenido sin terminar');

    expect(
      screen.getByRole('button', {
        name: 'Crear contenido',
        expanded: true
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('region', {
        name: 'Mis contenidos'
      })
    );

    expect(
      screen.queryByRole('region', {
        name: 'Crear contenido'
      })
    ).not.toBeInTheDocument();

    const reopened = await findCreationForm();

    const reopenedInput = reopened.getByRole('textbox', {
      name: 'Nombre'
    });

    expect(reopenedInput).toHaveValue('Contenido sin terminar');

    await user.click(reopenedInput);
    await user.keyboard('{Escape}');

    expect(
      screen.queryByRole('region', {
        name: 'Crear contenido'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Crear contenido',
        expanded: false
      })
    ).toHaveFocus();

    const restored = await findCreationForm();

    expect(
      restored.getByRole('textbox', {
        name: 'Nombre'
      })
    ).toHaveValue('Contenido sin terminar');

    expect(post).not.toHaveBeenCalled();
  });

  it('requires checking existing content after an uncertain creation', async () => {
    const user = userEvent.setup();
    const { post, get, controls } = mockApi();

    post.mockRejectedValueOnce(new Error('Creation failed'));

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      production.name
    );

    await user.click(form.getByRole('button', { name: 'Crear contenido' }));

    expect(
      await form.findByText(/No se pudo confirmar la creación/)
    ).toBeInTheDocument();

    expect(
      form.getByRole('button', { name: 'Crear contenido' })
    ).toBeDisabled();

    controls.failList = true;

    await user.click(
      form.getByRole('button', { name: 'Comprobar contenidos' })
    );

    expect(
      await form.findByText(/No pudimos comprobar los contenidos/)
    ).toBeInTheDocument();

    expect(
      form.getByRole('button', { name: 'Crear contenido' })
    ).toBeDisabled();

    controls.failList = false;

    await user.click(
      form.getByRole('button', { name: 'Comprobar contenidos' })
    );

    expect(
      await form.findByText(/Encontramos contenido con el mismo nombre y tipo/)
    ).toBeInTheDocument();

    expect(
      form.getByRole('button', { name: 'Crear de todos modos' })
    ).toBeEnabled();

    expect(form.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
      production.name
    );

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      project.id
    );

    expect(get).toHaveBeenCalledWith(
      '/productions',
      expect.objectContaining({
        params: { projectId: project.id }
      })
    );

    expect(post).toHaveBeenCalledTimes(1);
  });

  it('allows retrying creation when no matching content is found', async () => {
    const user = userEvent.setup();
    const { post } = mockApi([]);

    post.mockRejectedValueOnce(new Error('Creation failed'));

    renderPage();

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      'Historia nueva'
    );

    await user.click(form.getByRole('button', { name: 'Crear contenido' }));

    await user.click(
      await form.findByRole('button', { name: 'Comprobar contenidos' })
    );

    expect(
      await form.findByText(/No encontramos contenido con el mismo nombre/)
    ).toBeInTheDocument();

    expect(post).toHaveBeenCalledTimes(1);

    await user.click(form.getByRole('button', { name: 'Crear contenido' }));

    expect(
      await form.findByText('Contenido creado correctamente.')
    ).toBeInTheDocument();

    expect(post).toHaveBeenCalledTimes(2);

    expect(localStorage.getItem(storageKey)).toBe(newProductionId);
  });

  it('shows loading states while retrieving data', () => {
    vi.spyOn(apiClient, 'get').mockImplementation(
      () => new Promise<never>(() => {})
    );

    renderPage();

    expect(screen.getByText('Cargando proyectos...')).toBeInTheDocument();

    expect(screen.getByText('Cargando contenidos...')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Crear contenido'
      })
    ).toBeDisabled();
  });

  it('shows an empty state when no productions exist', async () => {
    mockApi([]);

    renderPage();

    expect(
      await screen.findByText('Todavía no tenés contenido')
    ).toBeInTheDocument();
  });

  it('disables creation when no active projects exist', async () => {
    mockApi([archivedProduction], [archivedProject]);

    renderPage();

    expect(
      await screen.findByText(
        'Necesitás un proyecto activo para empezar a crear contenido.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Crear contenido'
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

    await selectProduction(user);

    expect(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem(storageKey)).toBe(production.id);

    expect(get).toHaveBeenCalledWith(
      `/productions/${production.id}`,
      expect.objectContaining({
        signal: expect.anything()
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    );

    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(
      screen.queryByRole('region', {
        name: 'Contenido seleccionado'
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('integrates editor actions into the selected content panel', async () => {
    const user = userEvent.setup();
    const onOpenEditor = vi.fn();

    mockApi();

    render(
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <ProductionsPage onOpenEditor={onOpenEditor} />
        </NotificationProvider>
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

    expect(details.getByText(/^Creado:/)).toBeInTheDocument();

    expect(details.getByText(/^Último cambio:/)).toBeInTheDocument();

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeInTheDocument();

    await user.click(openEditor);

    expect(onOpenEditor).toHaveBeenCalledExactlyOnceWith(production.id);

    await user.click(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    );

    expect(
      screen.queryByRole('button', {
        name: 'Abrir editor'
      })
    ).not.toBeInTheDocument();
  });

  it('keeps cards selectable and clears selection from the empty workspace', async () => {
    const user = userEvent.setup();

    mockApi();

    renderPage();

    const card = await screen.findByRole('button', {
      name: `Seleccionar ${production.name}`
    });

    const otherCard = await screen.findByRole('button', {
      name: `Seleccionar ${archivedProduction.name}`
    });

    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(otherCard).toHaveAttribute('aria-pressed', 'false');

    await user.click(card);

    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(otherCard).toHaveAttribute('aria-pressed', 'false');

    await user.click(otherCard);

    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(otherCard).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem(storageKey)).toBe(archivedProduction.id);

    await user.click(
      screen.getByRole('region', {
        name: 'Mis contenidos'
      })
    );

    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(otherCard).toHaveAttribute('aria-pressed', 'false');

    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(
      screen.queryByRole('region', {
        name: 'Contenido seleccionado'
      })
    ).not.toBeInTheDocument();
  });

  it('opens the editor on double click without losing selection', async () => {
    const user = userEvent.setup();
    const onOpenEditor = vi.fn();

    mockApi();

    render(
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <ProductionsPage onOpenEditor={onOpenEditor} />
        </NotificationProvider>
      </QueryClientProvider>
    );

    const card = await screen.findByRole('button', {
      name: `Seleccionar ${production.name}`
    });

    await user.click(card);

    expect(onOpenEditor).not.toHaveBeenCalled();
    expect(card).toHaveAttribute('aria-pressed', 'true');

    await user.dblClick(card);

    expect(onOpenEditor).toHaveBeenCalledExactlyOnceWith(production.id);

    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(storageKey)).toBe(production.id);
  });

  it('combines normalized name search, content type and project filters', async () => {
    const user = userEvent.setup();

    const story: Production = {
      ...production,
      id: newProductionId,
      name: 'Educación financiera',
      contentType: 'STORY'
    };

    mockApi([production, archivedProduction, story]);

    renderPage();

    await screen.findByRole('heading', {
      name: story.name
    });

    const search = screen.getByRole('searchbox', {
      name: 'Buscar contenido'
    });

    const typeFilter = screen.getByLabelText('Filtrar por tipo');
    const projectFilter = screen.getByLabelText('Filtrar por proyecto');

    await user.type(search, 'EDUCACION');

    expect(screen.getByText('1 de 3 contenidos')).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: story.name })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', { name: production.name })
    ).not.toBeInTheDocument();

    await user.selectOptions(typeFilter, 'REEL');

    expect(
      screen.getByRole('heading', {
        name: 'No encontramos contenidos'
      })
    ).toBeInTheDocument();

    await user.selectOptions(typeFilter, 'STORY');

    expect(
      screen.getByRole('heading', { name: story.name })
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(projectFilter).toBeEnabled();
    });

    await user.selectOptions(projectFilter, project.id);

    expect(await screen.findByText('1 de 2 contenidos')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));

    expect(search).toHaveValue('');
    expect(typeFilter).toHaveValue('');
    expect(projectFilter).toHaveValue('');

    expect(
      await screen.findByText('3 contenidos disponibles')
    ).toBeInTheDocument();
  });

  it('sorts contents by creation, modification and name without clearing selection', async () => {
    const user = userEvent.setup();

    const older: Production = {
      ...production,
      name: 'Zeta',
      updatedAt: '2026-12-09T10:00:00.000Z'
    };

    const newer: Production = {
      ...archivedProduction,
      name: 'Alfa',
      createdAt: updateDate,
      updatedAt: updateDate
    };

    mockApi([older, newer]);

    renderPage();

    const card = await screen.findByRole('button', {
      name: 'Seleccionar Zeta'
    });

    const list = within(
      screen.getByRole('region', {
        name: 'Mis contenidos'
      })
    );

    const sort = screen.getByLabelText('Ordenar contenidos');

    function expectOrder(names: string[]) {
      expect(
        list
          .getAllByRole('button', { name: /^Seleccionar / })
          .map((button) => button.getAttribute('aria-label'))
      ).toEqual(names.map((name) => `Seleccionar ${name}`));
    }

    expectOrder(['Alfa', 'Zeta']);

    await user.click(card);

    expect(card).toHaveAttribute('aria-pressed', 'true');

    await user.selectOptions(sort, 'oldest');
    expectOrder(['Zeta', 'Alfa']);

    await user.selectOptions(sort, 'updated');
    expectOrder(['Zeta', 'Alfa']);

    await user.selectOptions(sort, 'name-asc');
    expectOrder(['Alfa', 'Zeta']);

    await user.selectOptions(sort, 'name-desc');
    expectOrder(['Zeta', 'Alfa']);

    await user.selectOptions(sort, 'recent');
    expectOrder(['Alfa', 'Zeta']);

    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(storageKey)).toBe(older.id);
  });

  it('clears a selection hidden by filters and does not restore it when cleared', async () => {
    const user = userEvent.setup();

    mockApi();

    renderPage();

    await selectProduction(user);

    const search = screen.getByRole('searchbox', {
      name: 'Buscar contenido'
    });

    await user.type(search, 'educativa');

    expect(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    ).toHaveAttribute('aria-pressed', 'true');

    await user.selectOptions(
      screen.getByLabelText('Filtrar por tipo'),
      'CAROUSEL'
    );

    await waitFor(() => {
      expect(localStorage.getItem(storageKey)).toBeNull();
    });

    expect(
      screen.queryByRole('region', {
        name: 'Contenido seleccionado'
      })
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Mostrar todos los resultados'
      })
    );

    expect(search).toHaveValue('');

    expect(
      screen.getByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    ).toHaveAttribute('aria-pressed', 'false');
  });

  it('clears local filters when creating content so the new item remains visible', async () => {
    const user = userEvent.setup();
    const { post } = mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    const search = screen.getByRole('searchbox', {
      name: 'Buscar contenido'
    });

    const typeFilter = screen.getByLabelText('Filtrar por tipo');

    await user.type(search, 'No existe');
    await user.selectOptions(typeFilter, 'CAROUSEL');

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      'Contenido recién creado'
    );

    await user.click(form.getByRole('radio', { name: 'Reel' }));

    await user.click(form.getByRole('button', { name: 'Crear contenido' }));

    expect(
      await form.findByText('Contenido creado correctamente.')
    ).toBeInTheDocument();

    expect(search).toHaveValue('');
    expect(typeFilter).toHaveValue('');

    expect(
      await screen.findByRole('button', {
        name: 'Seleccionar Contenido recién creado'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem(storageKey)).toBe(newProductionId);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('restores a valid persisted selection', async () => {
    localStorage.setItem(storageKey, production.id);

    mockApi();

    renderPage();

    await waitFor(() => {
      const details = screen.getByRole('region', {
        name: 'Contenido seleccionado'
      });

      expect(
        within(details).getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();

      expect(within(details).getByText(production.name)).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: `Seleccionar ${production.name}`
        })
      ).toHaveAttribute('aria-pressed', 'true');
    });

    expect(localStorage.getItem(storageKey)).toBe(production.id);
  });

  it('does not select a production absent from the list', async () => {
    localStorage.setItem(storageKey, production.id);

    mockApi([]);

    renderPage();

    await screen.findByText('Todavía no tenés contenido');

    expect(
      screen.queryByRole('region', {
        name: 'Contenido seleccionado'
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
        name: 'Contenido seleccionado'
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
          name: 'Crear contenido'
        })
      );

      expect(
        await form.findByText('Contenido creado correctamente.')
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
        name: 'Contenido seleccionado'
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
        name: 'Crear contenido'
      })
    );

    expect(
      form.getByText('Seleccioná un proyecto activo.')
    ).toBeInTheDocument();

    expect(
      form.getByText('Ingresá un nombre para el contenido.')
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
        name: 'Crear contenido'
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
        name: 'Crear contenido'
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

  it('focuses and selects the name during inline editing and saves with Enter', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    renderPage();

    const details = await selectProduction(user);

    const edit = details.getByRole('button', {
      name: 'Cambiar nombre'
    });

    await waitFor(() => {
      expect(edit).toBeEnabled();
    });

    await user.click(edit);

    const input = details.getByRole<HTMLInputElement>('textbox', {
      name: 'Nuevo nombre'
    });

    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(production.name.length);

    await user.clear(input);
    await user.type(input, 'Nombre editado en línea');
    await user.keyboard('{Enter}');

    expect(
      await details.findByText('Nombre guardado correctamente.')
    ).toBeInTheDocument();

    expect(patch).toHaveBeenCalledExactlyOnceWith(
      `/productions/${production.id}`,
      { name: 'Nombre editado en línea' }
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Nombre editado en línea'
      })
    ).toBeInTheDocument();

    expect(
      details.queryByRole('textbox', {
        name: 'Nuevo nombre'
      })
    ).not.toBeInTheDocument();

    expect(localStorage.getItem(storageKey)).toBe(production.id);
  });

  it('cancels inline name editing with Escape and restores focus', async () => {
    const user = userEvent.setup();
    const { patch } = mockApi();

    renderPage();

    const details = await selectProduction(user);

    const edit = details.getByRole('button', {
      name: 'Cambiar nombre'
    });

    await waitFor(() => {
      expect(edit).toBeEnabled();
    });

    await user.click(edit);

    const input = details.getByRole('textbox', {
      name: 'Nuevo nombre'
    });

    await user.clear(input);
    await user.type(input, 'Nombre descartado');
    await user.keyboard('{Escape}');

    expect(
      details.queryByRole('textbox', {
        name: 'Nuevo nombre'
      })
    ).not.toBeInTheDocument();

    expect(
      details.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toHaveFocus();

    expect(details.getByText(production.name)).toBeInTheDocument();

    expect(patch).not.toHaveBeenCalled();
    expect(localStorage.getItem(storageKey)).toBe(production.id);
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
      await screen.findByText('No se pudieron cargar los contenidos.')
    ).toBeInTheDocument();

    const notificationViewport = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    const errorNotification = within(notificationViewport).getByText(
      'No se pudieron cargar los contenidos.'
    );

    expect(errorNotification).toBeInTheDocument();

    expect(screen.getByRole('main')).not.toContainElement(errorNotification);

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
      await screen.findByText('No se pudieron cargar los contenidos.')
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
        name: 'Contenido seleccionado'
      })
    );

    expect(
      await details.findByText(
        'No se pudo consultar el contenido seleccionado.'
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
        name: 'Crear contenido'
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
          name: 'Crear contenido'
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
        name: 'Contenido seleccionado'
      })
    ).not.toBeInTheDocument();
  });

  it('adjusts the active filter after creating a production in another project', async () => {
    const user = userEvent.setup();

    mockApi();

    renderPage();

    await screen.findByRole('heading', {
      name: production.name
    });

    await user.selectOptions(
      screen.getByLabelText('Filtrar por proyecto'),
      archivedProject.id
    );

    const form = await findCreationForm();

    await user.selectOptions(form.getByLabelText('Proyecto'), project.id);

    await user.type(
      form.getByRole('textbox', { name: 'Nombre' }),
      'Nueva pieza educativa'
    );

    await user.click(
      form.getByRole('button', {
        name: 'Crear contenido'
      })
    );

    await form.findByText('Contenido creado correctamente.');

    expect(screen.getByLabelText('Filtrar por proyecto')).toHaveValue(
      project.id
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Nueva pieza educativa'
      })
    ).toBeInTheDocument();

    const details = await screen.findByRole('region', {
      name: 'Contenido seleccionado'
    });

    expect(
      await within(details).findByText('Nueva pieza educativa')
    ).toBeInTheDocument();
  });
});
