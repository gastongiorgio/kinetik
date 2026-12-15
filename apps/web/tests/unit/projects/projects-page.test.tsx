import { NotificationProvider } from '@/components/ui/notification-toast';

import type { Project } from '@kinetik/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { projectKeys } from '@/features/projects/hooks/use-projects';
import { apiClient } from '@/lib/api/client';
import { ProjectsPage } from '@/pages/projects-page';

const storageKey = 'kinetik.selectedProjectId';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto educativo',
  description: 'Contenido educativo de prueba.',
  niche: 'Educación',
  status: 'ACTIVE',
  createdAt: '2026-12-07T12:00:00.000Z',
  updatedAt: '2026-12-07T12:00:00.000Z'
};

describe('ProjectsPage', () => {
  let queryClient: QueryClient;

  function renderPage() {
    return render(
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <ProjectsPage onOpenProductions={vi.fn()} />
        </NotificationProvider>
      </QueryClientProvider>
    );
  }

  async function openCreation(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      screen.getByRole('button', {
        name: 'Crear proyecto',
        expanded: false
      })
    );

    return within(
      screen.getByRole('region', {
        name: 'Nuevo proyecto'
      })
    );
  }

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

  it('opens and dismisses the creation overlay without losing form values', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    const postRequest = vi.spyOn(apiClient, 'post');

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    const trigger = screen.getByRole('button', {
      name: 'Crear proyecto',
      expanded: false
    });

    expect(
      screen.queryByRole('region', {
        name: 'Nuevo proyecto'
      })
    ).not.toBeInTheDocument();

    const form = await openCreation(user);

    await user.type(
      form.getByRole('textbox', {
        name: 'Nombre'
      }),
      'Proyecto pendiente'
    );

    await user.type(
      form.getByLabelText('Descripción (opcional)'),
      'Descripción pendiente'
    );

    await user.type(form.getByLabelText('Temática (opcional)'), 'Educación');

    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // Cerrar desde el mismo boton.
    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    expect(
      screen.queryByRole('region', {
        name: 'Nuevo proyecto'
      })
    ).not.toBeInTheDocument();

    await openCreation(user);

    // Cerrar desde un espacio exterior.
    await user.click(
      screen.getByRole('region', {
        name: 'Mis proyectos'
      })
    );

    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    const reopened = await openCreation(user);

    const nameInput = reopened.getByRole('textbox', {
      name: 'Nombre'
    });

    expect(nameInput).toHaveValue('Proyecto pendiente');

    expect(reopened.getByLabelText('Descripción (opcional)')).toHaveValue(
      'Descripción pendiente'
    );

    expect(reopened.getByLabelText('Temática (opcional)')).toHaveValue(
      'Educación'
    );

    // Cerrar con Escape y devolver el foco al boton.
    await user.click(nameInput);
    await user.keyboard('{Escape}');

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();

    expect(
      screen.queryByRole('region', {
        name: 'Nuevo proyecto'
      })
    ).not.toBeInTheDocument();

    const restored = await openCreation(user);

    expect(
      restored.getByRole('textbox', {
        name: 'Nombre'
      })
    ).toHaveValue('Proyecto pendiente');

    expect(postRequest).not.toHaveBeenCalled();
  });

  it('shows the loading state while retrieving projects', () => {
    vi.spyOn(apiClient, 'get').mockImplementation(
      () => new Promise<never>(() => {})
    );

    renderPage();

    expect(screen.getByText('Cargando proyectos...')).toBeInTheDocument();
  });

  it('shows an empty state when no projects exist', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    renderPage();

    expect(
      await screen.findByText('Todavía no tenés proyectos')
    ).toBeInTheDocument();
  });

  it('lists projects and allows selecting and deselecting one', async () => {
    const user = userEvent.setup();

    const request = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: [project]
      })
      .mockResolvedValue({
        data: project
      });

    renderPage();

    const selectButton = await screen.findByRole('button', {
      name: `Seleccionar ${project.name}`
    });

    expect(selectButton).toHaveAttribute('aria-pressed', 'false');

    await user.click(selectButton);

    const selectedSection = await screen.findByRole('region', {
      name: 'Proyecto seleccionado'
    });

    expect(
      await within(selectedSection).findByText(project.name)
    ).toBeInTheDocument();

    expect(selectButton).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem(storageKey)).toBe(project.id);

    expect(request).toHaveBeenCalledWith(
      `/projects/${project.id}`,
      expect.objectContaining({
        signal: expect.anything()
      })
    );

    await user.click(selectButton);

    expect(selectButton).toHaveAttribute('aria-pressed', 'false');

    expect(localStorage.getItem(storageKey)).toBeNull();

    expect(
      screen.queryByRole('region', {
        name: 'Proyecto seleccionado'
      })
    ).not.toBeInTheDocument();
  });

  it('switches selection between project cards', async () => {
    const user = userEvent.setup();

    const anotherProject: Project = {
      ...project,
      id: '550e8400-e29b-41d4-a716-446655440001',
      name: 'Otro proyecto'
    };

    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/projects') {
        return { data: [project, anotherProject] };
      }

      return {
        data: url === `/projects/${project.id}` ? project : anotherProject
      };
    });

    renderPage();

    const first = await screen.findByRole('button', {
      name: `Seleccionar ${project.name}`
    });

    const second = screen.getByRole('button', {
      name: `Seleccionar ${anotherProject.name}`
    });

    await user.click(first);

    expect(first).toHaveAttribute('aria-pressed', 'true');
    expect(second).toHaveAttribute('aria-pressed', 'false');

    await user.click(second);

    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(second).toHaveAttribute('aria-pressed', 'true');

    expect(localStorage.getItem(storageKey)).toBe(anotherProject.id);
  });

  it('opens project actions without requiring selection', async () => {
    const user = userEvent.setup();
    const onOpenProductions = vi.fn();

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [project]
    });

    render(
      <QueryClientProvider client={queryClient}>
        <NotificationProvider>
          <ProjectsPage onOpenProductions={onOpenProductions} />
        </NotificationProvider>
      </QueryClientProvider>
    );

    const card = await screen.findByRole('button', {
      name: `Seleccionar ${project.name}`
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Ver contenido'
      })
    );

    expect(onOpenProductions).toHaveBeenCalledWith(project.id, 'view');

    await user.click(
      screen.getByRole('button', {
        name: 'Crear contenido'
      })
    );

    expect(onOpenProductions).toHaveBeenCalledWith(project.id, 'create');

    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('clears selection only when clicking empty list space', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: [project]
      })
      .mockResolvedValue({
        data: project
      });

    renderPage();

    const card = await screen.findByRole('button', {
      name: `Seleccionar ${project.name}`
    });

    expect(
      screen.queryByRole('button', {
        name: 'Actualizar'
      })
    ).not.toBeInTheDocument();

    await user.click(card);

    expect(card).toHaveAttribute('aria-pressed', 'true');

    const form = await openCreation(user);

    await user.click(form.getByRole('textbox', { name: 'Nombre' }));

    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem(storageKey)).toBe(project.id);

    const grid = card.closest('.kinetik-workspace-items');

    if (!grid) {
      throw new Error('Project grid not found.');
    }

    await user.click(grid);

    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem(storageKey)).toBeNull();
  });

  it('restores a previously selected project', async () => {
    localStorage.setItem(storageKey, project.id);

    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: [project]
      })
      .mockResolvedValue({
        data: project
      });

    renderPage();

    const selectedSection = await screen.findByRole('region', {
      name: 'Proyecto seleccionado'
    });

    expect(
      await within(selectedSection).findByText(project.name)
    ).toBeInTheDocument();
  });

  it('does not select a project absent from the list', async () => {
    localStorage.setItem(storageKey, project.id);

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    renderPage();

    expect(
      await screen.findByText('Todavía no tenés proyectos')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('region', {
        name: 'Proyecto seleccionado'
      })
    ).not.toBeInTheDocument();
  });

  it('allows recovering from a list request failure', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get')
      .mockRejectedValueOnce(new Error('Connection failed'))
      .mockResolvedValue({
        data: [project]
      });

    renderPage();

    expect(
      await screen.findByText('No pudimos cargar tus proyectos.')
    ).toBeInTheDocument();

    const notificationViewport = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    const errorNotification = within(notificationViewport).getByText(
      'No pudimos cargar tus proyectos.'
    );

    expect(errorNotification).toBeInTheDocument();

    expect(screen.getByRole('main')).not.toContainElement(errorNotification);

    await user.click(
      screen.getByRole('button', {
        name: 'Volver a intentar'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: project.name
      })
    ).toBeInTheDocument();
  });

  it('does not show stale projects after a failed refresh', async () => {
    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [project]
    });

    renderPage();

    expect(
      await screen.findByRole('heading', {
        name: project.name
      })
    ).toBeInTheDocument();

    request.mockRejectedValue(new Error('Connection lost'));

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: projectKeys.list()
      });
    });

    expect(
      await screen.findByText('No pudimos cargar tus proyectos.')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: project.name
      })
    ).not.toBeInTheDocument();
  });

  it('creates a project and refreshes the displayed list', async () => {
    const user = userEvent.setup();

    const createdProject: Project = {
      ...project,
      description: null
    };

    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: []
      })
      .mockResolvedValue({
        data: [createdProject]
      });

    const postRequest = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: createdProject
    });

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    await openCreation(user);

    await user.type(
      screen.getByRole('textbox', { name: 'Nombre' }),
      ` ${project.name} `
    );

    await user.type(
      screen.getByLabelText('Temática (opcional)'),
      ' Educación '
    );

    await user.click(
      within(
        screen.getByRole('region', {
          name: 'Nuevo proyecto'
        })
      ).getByRole('button', {
        name: 'Crear proyecto'
      })
    );

    expect(await screen.findByText('Proyecto creado.')).toBeInTheDocument();

    expect(
      await screen.findByRole('heading', {
        name: project.name
      })
    ).toBeInTheDocument();

    expect(postRequest).toHaveBeenCalledTimes(1);

    expect(postRequest).toHaveBeenCalledWith('/projects', {
      name: project.name,
      description: null,
      niche: 'Educación'
    });

    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue('');
  });

  it('rejects an empty project name', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    const postRequest = vi.spyOn(apiClient, 'post');

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    await openCreation(user);

    await user.click(
      within(
        screen.getByRole('region', {
          name: 'Nuevo proyecto'
        })
      ).getByRole('button', {
        name: 'Crear proyecto'
      })
    );

    expect(
      screen.getByText('Ingresá un nombre para el proyecto.')
    ).toBeInTheDocument();

    expect(postRequest).not.toHaveBeenCalled();
  });

  it('rejects fields exceeding their maximum lengths', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    const postRequest = vi.spyOn(apiClient, 'post');

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    await openCreation(user);

    fireEvent.change(screen.getByRole('textbox', { name: 'Nombre' }), {
      target: { value: 'a'.repeat(121) }
    });

    fireEvent.change(screen.getByLabelText('Descripción (opcional)'), {
      target: { value: 'a'.repeat(2001) }
    });

    fireEvent.change(screen.getByLabelText('Temática (opcional)'), {
      target: { value: 'a'.repeat(121) }
    });

    await user.click(
      within(
        screen.getByRole('region', {
          name: 'Nuevo proyecto'
        })
      ).getByRole('button', {
        name: 'Crear proyecto'
      })
    );

    expect(
      screen.getByText('El nombre no puede superar los 120 caracteres.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('La descripción no puede superar los 2000 caracteres.')
    ).toBeInTheDocument();

    expect(
      screen.getByText('La temática no puede superar los 120 caracteres.')
    ).toBeInTheDocument();

    expect(postRequest).not.toHaveBeenCalled();
  });

  it('preserves form values after a failed creation', async () => {
    const user = userEvent.setup();

    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    const postRequest = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValue(new Error('Creation failed'));

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    await openCreation(user);

    await user.type(
      screen.getByRole('textbox', { name: 'Nombre' }),
      project.name
    );

    await user.click(
      within(
        screen.getByRole('region', {
          name: 'Nuevo proyecto'
        })
      ).getByRole('button', {
        name: 'Crear proyecto'
      })
    );

    expect(
      await screen.findByText(/No pudimos confirmar que el proyecto se creó/)
    ).toBeInTheDocument();

    expect(screen.getByRole('textbox', { name: 'Nombre' })).toHaveValue(
      project.name
    );

    expect(postRequest).toHaveBeenCalledTimes(1);
  });

  it('checks existing projects after an uncertain creation', async () => {
    const user = userEvent.setup();

    const getRequest = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    const postRequest = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValue(new Error('Connection lost'));

    renderPage();

    await screen.findByText('Todavía no tenés proyectos');

    await openCreation(user);

    const nameInput = screen.getByRole('textbox', {
      name: 'Nombre'
    });

    await user.type(nameInput, project.name);

    await user.click(
      within(
        screen.getByRole('region', {
          name: 'Nuevo proyecto'
        })
      ).getByRole('button', {
        name: 'Crear proyecto'
      })
    );

    expect(
      await screen.findByText(/No pudimos confirmar que el proyecto se creó/)
    ).toBeInTheDocument();

    getRequest.mockResolvedValue({
      data: [project]
    });

    await user.click(
      screen.getByRole('button', {
        name: 'Comprobar proyectos'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: project.name
      })
    ).toBeInTheDocument();

    expect(nameInput).toHaveValue(project.name);
    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(getRequest).toHaveBeenCalledTimes(2);
  });

  it('allows recovering from a selected project request failure', async () => {
    const user = userEvent.setup();

    localStorage.setItem(storageKey, project.id);

    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: [project]
      })
      .mockRejectedValueOnce(new Error('Project request failed'))
      .mockResolvedValue({
        data: project
      });

    renderPage();

    expect(
      await screen.findByText('No pudimos abrir el proyecto.')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Volver a intentar'
      })
    );

    const selectedSection = screen.getByRole('region', {
      name: 'Proyecto seleccionado'
    });

    expect(
      await within(selectedSection).findByText(project.name)
    ).toBeInTheDocument();
  });
});
