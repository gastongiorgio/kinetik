import type {
  ContentType,
  Production,
  ProductionDraft,
  ProductionRenderEntry,
  Project
} from '@kinetik/contracts';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { createMemoryHistory, RouterProvider } from '@tanstack/react-router';

import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { AxiosError } from 'axios';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createInitialComposition } from '@/features/productions/create-initial-composition';

import { apiClient } from '@/lib/api/client';
import { createAppRouter } from '@/router';

const initialDate = '2026-12-09T12:00:00.000Z';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  name: 'Proyecto educativo',
  description: null,
  niche: 'Educación',
  status: 'ACTIVE',
  createdAt: initialDate,
  updatedAt: initialDate
};

const production: Production = {
  id: '550e8400-e29b-41d4-a716-446655440002',
  projectId: project.id,
  name: 'Producción educativa',
  contentType: 'REEL',
  createdAt: initialDate,
  updatedAt: initialDate
};

const containerId = '550e8400-e29b-41d4-a716-446655440003';

const elementId = '550e8400-e29b-41d4-a716-446655440004';

const secondContainerId = '550e8400-e29b-41d4-a716-446655440005';

const editorPath = `/productions/${production.id}/editor`;

const draftEndpoint = `/productions/${production.id}/draft`;

function createHttpError(status: number): AxiosError {
  return Object.assign(new AxiosError(`HTTP ${status}`), {
    response: {
      status
    }
  });
}

function createPersistedDraft(): ProductionDraft {
  const composition = createInitialComposition(
    {
      contentType: 'REEL',
      mode: 'TEMPORAL'
    },
    () => containerId
  );

  if (composition.mode !== 'TEMPORAL') {
    throw new Error('Expected temporal composition');
  }

  return {
    productionId: production.id,

    composition: {
      ...composition,

      scenes: [
        {
          ...composition.scenes[0],

          layers: [
            {
              startMs: 0,
              durationMs: 5000,

              element: {
                id: elementId,
                name: 'Rectángulo de prueba',
                type: 'SHAPE',

                transform: {
                  x: 100,
                  y: 200,
                  width: 300,
                  height: 400,
                  rotation: 0
                },

                opacity: 1,
                visible: true,

                properties: {
                  shape: 'RECTANGLE',
                  fillColor: '#336699',
                  stroke: null,
                  cornerRadius: 0
                }
              }
            }
          ]
        },

        {
          id: secondContainerId,
          name: 'Escena 2',
          durationMs: 5000,
          layers: []
        }
      ]
    },

    revision: 4,
    createdAt: initialDate,
    updatedAt: initialDate
  };
}

interface MockApiOptions {
  contentType?: ContentType;
  archived?: boolean;
  missingProduction?: boolean;
  draft?: ProductionDraft | null;
  renderHistory?: ProductionRenderEntry[];
}

describe('Production editor navigation', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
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

  function mockApi(options: MockApiOptions = {}) {
    const currentProject: Project = {
      ...project,
      status: options.archived ? 'ARCHIVED' : 'ACTIVE'
    };

    let currentProduction: Production = {
      ...production,
      contentType: options.contentType ?? 'REEL'
    };

    const controls = {
      draftStatus: null as number | null,
      failProject: false,
      failProduction: false,
      failResources: false
    };

    const get = vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === '/health') {
        return {
          data: {
            status: 'ok',
            database: 'up'
          }
        };
      }

      if (url === '/projects') {
        return {
          data: [currentProject]
        };
      }

      if (url === `/projects/${currentProject.id}`) {
        if (controls.failProject) {
          throw createHttpError(500);
        }

        return {
          data: currentProject
        };
      }

      if (url === '/productions') {
        return {
          data: options.missingProduction ? [] : [currentProduction]
        };
      }

      if (url === `/productions/${currentProduction.id}`) {
        if (controls.failProduction) {
          throw createHttpError(500);
        }

        if (options.missingProduction) {
          throw createHttpError(404);
        }

        return {
          data: currentProduction
        };
      }

      if (url === `/productions/${currentProduction.id}/resources`) {
        return {
          data: { assetIds: [] }
        };
      }

      if (url === '/assets') {
        if (controls.failResources) {
          throw createHttpError(500);
        }

        return {
          data: []
        };
      }

      if (url === '/productions/' + currentProduction.id + '/render-jobs') {
        return { data: options.renderHistory ?? [] };
      }

      if (url === draftEndpoint) {
        if (controls.draftStatus !== null) {
          throw createHttpError(controls.draftStatus);
        }

        if (!options.draft) {
          throw createHttpError(404);
        }

        return {
          data: options.draft
        };
      }

      throw new Error(`Unexpected request: ${url}`);
    });

    const post = vi
      .spyOn(apiClient, 'post')
      .mockRejectedValue(new Error('Unexpected write operation'));

    const put = vi
      .spyOn(apiClient, 'put')
      .mockRejectedValue(new Error('Unexpected write operation'));

    const patch = vi
      .spyOn(apiClient, 'patch')
      .mockImplementation(async (url, input) => {
        if (url !== `/productions/${currentProduction.id}`) {
          throw new Error(`Unexpected request: ${url}`);
        }

        const { name } = input as Pick<Production, 'name'>;

        currentProduction = {
          ...currentProduction,
          name
        };

        return {
          data: { ...currentProduction }
        };
      });

    return {
      get,
      post,
      put,
      patch,
      controls
    };
  }

  it('opens the exact requested generation from a dashboard link', async () => {
    const requestedJob = '550e8400-e29b-41d4-a716-446655440071';
    const otherJob = '550e8400-e29b-41d4-a716-446655440072';
    const versionId = '550e8400-e29b-41d4-a716-446655440073';
    const entry = (
      jobId: string,
      generationNumber: number
    ): ProductionRenderEntry => ({
      job: {
        id: jobId,
        productionId: production.id,
        versionId,
        status: 'COMPLETED',
        progress: 100,
        createdAt: initialDate,
        startedAt: initialDate,
        finishedAt: initialDate,
        cancellationRequestedAt: null,
        errorCode: null
      },
      versionNumber: 1,
      generationNumber,
      deletionPending: false,
      draftRevision: 4,
      result: null,
      review: null
    });
    mockApi({
      draft: createPersistedDraft(),
      renderHistory: [entry(otherJob, 2), entry(requestedJob, 1)]
    });
    renderRouter(editorPath + '?jobId=' + requestedJob);
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Videos generados' })
    );
    const chosen = await dialog.findByRole('button', { name: /Reel 1/ });
    expect(chosen).toHaveAttribute('aria-pressed', 'true');
    expect(dialog.getByRole('button', { name: /Reel 2/ })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(dialog.getAllByText('Archivo no disponible').length).toBeGreaterThan(
      0
    );
  });

  it('renames content from the editor without discarding unsaved composition changes', async () => {
    const user = userEvent.setup();

    const { patch, post, put } = mockApi({
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    const toolbar = await screen.findByRole('region', {
      name: 'Estado del borrador'
    });

    await waitFor(() => {
      expect(
        within(toolbar).getByRole('button', {
          name: 'Cambiar nombre'
        })
      ).toBeEnabled();
    });

    const editName = within(toolbar).getByRole('button', {
      name: 'Cambiar nombre'
    });
    const generate = within(toolbar).getByRole('button', {
      name: 'Generar video'
    });
    expect(generate).toBeEnabled();

    const preset = screen.getByLabelText('Formato del lienzo');

    await user.selectOptions(preset, 'square');

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();
    expect(generate).toBeDisabled();

    await user.click(editName);

    const input = screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Nuevo nombre'
    });

    expect(input).toHaveFocus();
    expect(input.selectionStart).toBe(0);
    expect(input.selectionEnd).toBe(production.name.length);

    await user.clear(input);
    await user.type(input, 'Contenido editado desde el editor');
    await user.keyboard('{Enter}');

    expect(
      await screen.findByRole('heading', {
        name: 'Contenido editado desde el editor',
        level: 2
      })
    ).toBeInTheDocument();

    expect(patch).toHaveBeenCalledExactlyOnceWith(
      `/productions/${production.id}`,
      { name: 'Contenido editado desde el editor' }
    );

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByText('Revisión 4')).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('does not allow renaming content from an archived project', async () => {
    const { patch } = mockApi({
      archived: true,
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    await screen.findByText('Modo de solo lectura.');

    expect(
      screen.getByRole('button', {
        name: 'Cambiar nombre'
      })
    ).toBeDisabled();

    expect(patch).not.toHaveBeenCalled();
  });

  it('keeps technical information available in a compact disclosure', async () => {
    const user = userEvent.setup();

    mockApi({
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    const toolbar = await screen.findByRole('region', {
      name: 'Estado del borrador'
    });

    const summary = within(toolbar).getByLabelText('Información técnica');

    const disclosure = summary.closest('details');

    expect(disclosure).not.toBeNull();
    expect(disclosure).not.toHaveAttribute('open');

    await user.click(summary);

    expect(disclosure).toHaveAttribute('open');

    expect(within(toolbar).getByText('Revisión 4')).toBeVisible();

    expect(within(toolbar).getByText('1080 × 1920')).toBeVisible();

    await user.click(summary);

    expect(disclosure).not.toHaveAttribute('open');
  });

  it('opens the editor from the selected production and returns to its project context', async () => {
    mockApi();

    const user = userEvent.setup();

    const router = renderRouter('/productions');

    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${production.name}`
      })
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Abrir editor'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Editor',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(editorPath);

    expect(
      await screen.findByText('Sin borrador guardado')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('link', {
        name: 'Volver a Contenido'
      })
    );

    const dialog = await screen.findByRole('alertdialog', {
      name: '¿Salir del editor?'
    });

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Salir sin guardar'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Contenido',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe('/productions');

    expect(router.state.location.search).toEqual(
      expect.objectContaining({
        projectId: project.id
      })
    );
  });

  it('protects unsaved changes when navigating through the sidebar', async () => {
    const { post, put } = mockApi({
      draft: createPersistedDraft()
    });

    const user = userEvent.setup();
    const router = renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const preset = screen.getByLabelText('Formato del lienzo');

    await waitFor(() => expect(preset).toBeEnabled());

    await user.selectOptions(preset, 'square');

    const navigation = screen.getByRole('navigation', {
      name: 'Navegación principal'
    });

    const projectsLink = within(navigation).getByRole('link', {
      name: 'Proyectos'
    });

    await user.click(projectsLink);

    expect(
      await screen.findByRole('alertdialog', {
        name: '¿Salir del editor?'
      })
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    expect(router.state.location.pathname).toBe(editorPath);

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    await user.click(projectsLink);

    const dialog = await screen.findByRole('alertdialog');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Salir sin guardar'
      })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/projects');
    });

    await act(async () => {
      await router.navigate({
        to: '/productions/$productionId/editor',
        params: {
          productionId: production.id
        }
      });
    });

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1920'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('allows leaving a clean draft without confirmation after visual inspection', async () => {
    const { post, put } = mockApi({
      draft: createPersistedDraft()
    });

    const user = userEvent.setup();
    const router = renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    await user.click(
      screen.getByRole('button', {
        name: 'Rectángulo de prueba'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Acercar lienzo'
      })
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    await user.click(
      screen.getByRole('link', {
        name: 'Volver a Contenido'
      })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/productions');
    });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('opens legacy temporal drafts using global tracks without writing to the server', async () => {
    const { post, put } = mockApi({
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    const block = await screen.findByRole('button', {
      name: 'Seleccionar en línea de tiempo: Rectángulo de prueba, Pista visual 1'
    });

    expect(block).toHaveAttribute('data-timeline-track-id');

    expect(block).toHaveAttribute('data-start-ms', '0');
    expect(block).toHaveAttribute('data-duration-ms', '5000');

    expect(
      screen.queryByRole('button', {
        name: 'Convertir a pistas globales'
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('loads a persisted draft and supports element and scene selection', async () => {
    mockApi({
      draft: createPersistedDraft()
    });

    const user = userEvent.setup();

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    const properties = within(
      screen.getByRole('region', {
        name: 'Propiedades de selección'
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Rectángulo de prueba'
      })
    );

    expect(
      properties.getByText('Rectángulo de prueba', { selector: 'dd' })
    ).toBeInTheDocument();

    expect(properties.getByText('300 × 400')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    );

    expect(
      properties.getByRole('heading', { name: 'Ajustes del lienzo' })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('creates and updates a draft in the same editor session', async () => {
    const options: MockApiOptions = {};
    const { post, put } = mockApi(options);
    const user = userEvent.setup();

    post.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      options.draft = {
        productionId: production.id,
        composition,
        revision: 1,
        createdAt: initialDate,
        updatedAt: initialDate
      };

      return { data: options.draft };
    });

    put.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      options.draft = {
        productionId: production.id,
        composition,
        revision: 2,
        createdAt: initialDate,
        updatedAt: initialDate
      };

      return { data: options.draft };
    });

    renderRouter(editorPath);

    await screen.findByText('Sin borrador guardado');

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Revisión 1')).toBeInTheDocument();

    expect(post).toHaveBeenCalledTimes(1);

    expect(post).toHaveBeenCalledWith(
      draftEndpoint,
      expect.objectContaining({
        composition: expect.objectContaining({
          canvas: expect.objectContaining({
            width: 1080,
            height: 1080
          })
        })
      })
    );

    expect(put).not.toHaveBeenCalled();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'horizontal'
    );

    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Revisión 2')).toBeInTheDocument();

    expect(put).toHaveBeenCalledTimes(1);

    expect(put).toHaveBeenCalledWith(
      draftEndpoint,
      expect.objectContaining({
        expectedRevision: 1,
        composition: expect.objectContaining({
          canvas: expect.objectContaining({
            width: 1920,
            height: 1080
          })
        })
      })
    );

    expect(
      screen.queryByText(/Hay otra versión guardada de esta producción/)
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    cleanup();
    queryClient.clear();

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 2')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1920 / 1080'
    );

    expect(post).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('saves and restores advanced layer edits after reopening the editor', async () => {
    const options: MockApiOptions = {
      draft: createPersistedDraft()
    };

    const { post, put } = mockApi(options);

    const user = userEvent.setup();

    put.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      options.draft = {
        ...options.draft!,
        composition: structuredClone(composition),
        revision: 5
      };

      return {
        data: options.draft
      };
    });

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const originalName = 'Rectángulo de prueba';

    const copyName = `${originalName} (copia)`;

    const actions = await screen.findByRole('button', {
      name: `Acciones de capa: ${originalName}`
    });

    await waitFor(() => expect(actions).toBeEnabled());

    // Duplicar la capa original.

    await user.click(actions);

    await user.click(
      screen.getByRole('button', {
        name: 'Duplicar capa'
      })
    );

    const copy = screen.getByRole('button', {
      name: copyName
    });

    expect(copy).toHaveAttribute('aria-pressed', 'true');

    // Global ordering is managed by temporal tracks.
    // Vertical track reordering is not available yet.

    expect(
      screen.getByRole('button', {
        name: `Reordenar capa: ${copyName}`
      })
    ).toBeEnabled();

    // Bloquear y ocultar la copia.

    await user.click(
      screen.getByRole('button', {
        name: `Bloquear capa: ${copyName}`
      })
    );

    await user.click(
      screen.getByRole('button', {
        name: `Ocultar capa: ${copyName}`
      })
    );

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).not.toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    // Guardar el borrador.

    await user.click(
      screen.getByRole('button', {
        name: 'Guardar'
      })
    );

    expect(await screen.findByText('Revisión 5')).toBeInTheDocument();

    expect(put).toHaveBeenCalledTimes(1);
    expect(post).not.toHaveBeenCalled();

    expect(put).toHaveBeenCalledWith(
      draftEndpoint,
      expect.objectContaining({
        expectedRevision: 4
      })
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    const savedComposition = options.draft!.composition;

    if (savedComposition.mode !== 'TEMPORAL') {
      throw new Error('Expected temporal composition');
    }

    expect(
      savedComposition.scenes.every((scene) => scene.layers.length === 0)
    ).toBe(true);

    const savedLayers = savedComposition.tracks.flatMap((track) =>
      track.type === 'OVERLAY' ? track.items : []
    );

    expect(savedLayers.map((layer) => layer.element.name)).toEqual([
      originalName,
      copyName
    ]);

    expect(savedLayers[1].element).toMatchObject({
      name: copyName,
      locked: true,
      visible: false,
      transform: {
        x: 120,
        y: 220,
        width: 300,
        height: 400,
        rotation: 0
      }
    });

    expect(savedLayers[0].element).toMatchObject({
      id: elementId,
      name: originalName,
      visible: true
    });

    expect(savedLayers[0].element.locked).toBeUndefined();

    expect(savedLayers[1].element.id).not.toBe(elementId);

    // Cerrar el editor y eliminar su cache.
    // La siguiente apertura debe recuperar el borrador guardado.

    cleanup();

    queryClient.clear();

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 5')).toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    const layers = within(
      screen.getByRole('group', {
        name: 'Elementos de Escena 1'
      })
    );

    const layerOrder = layers
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('aria-pressed'))
      .map((button) => button.getAttribute('aria-label'));

    // El panel muestra el orden inverso al almacenamiento.

    expect(layerOrder).toEqual([`${copyName} (oculto)`, originalName]);

    expect(
      screen.getByRole('button', {
        name: `Reordenar capa: ${copyName}`
      })
    ).toBeDisabled();

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).not.toBeInTheDocument();

    const showButton = screen.getByRole('button', {
      name: `Mostrar capa: ${copyName}`
    });

    await waitFor(() => expect(showButton).toBeEnabled());

    // Comprobar que puede volver a mostrarse.

    await user.click(showButton);

    expect(
      screen.getByRole('button', {
        name: `Seleccionar en lienzo: ${copyName}`
      })
    ).toBeVisible();

    // El bloqueo debe haberse recuperado correctamente.

    expect(
      screen.getByRole('button', {
        name: `Desbloquear capa: ${copyName}`
      })
    ).toBeEnabled();

    expect(
      screen.getByRole('button', {
        name: `Reordenar capa: ${copyName}`
      })
    ).toBeDisabled();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(put).toHaveBeenCalledTimes(1);
  });

  it('updates an existing draft and preserves the active scene and zoom', async () => {
    const persisted = createPersistedDraft();
    const { post, put } = mockApi({ draft: persisted });
    const user = userEvent.setup();

    put.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      return {
        data: {
          ...persisted,
          composition,
          revision: 5
        }
      };
    });

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const preset = screen.getByLabelText('Formato del lienzo');

    await waitFor(() => expect(preset).toBeEnabled());

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    await user.selectOptions(preset, 'square');

    await user.click(screen.getByRole('button', { name: 'Escena 2' }));

    await user.click(screen.getByRole('button', { name: 'Acercar lienzo' }));

    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(await screen.findByText('Revisión 5')).toBeInTheDocument();

    expect(put).toHaveBeenCalledWith(
      draftEndpoint,
      expect.objectContaining({ expectedRevision: 4 })
    );

    expect(post).not.toHaveBeenCalled();

    expect(screen.getByRole('button', { name: 'Escena 2' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    expect(
      screen.getByRole('slider', { name: 'Zoom del lienzo' })
    ).toHaveAttribute('aria-valuetext', '101% del ajuste automático');

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(
      screen.queryByText(/Hay otra versión guardada de esta producción/)
    ).not.toBeInTheDocument();
  });

  it('preserves local changes after a failed save and allows retrying', async () => {
    const persisted = createPersistedDraft();
    const { put } = mockApi({ draft: persisted });
    const user = userEvent.setup();

    put.mockRejectedValueOnce(createHttpError(500));

    put.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      return {
        data: {
          ...persisted,
          composition,
          revision: 5
        }
      };
    });

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const preset = screen.getByLabelText('Formato del lienzo');

    await waitFor(() => expect(preset).toBeEnabled());
    await user.selectOptions(preset, 'square');

    const save = screen.getByRole('button', {
      name: 'Guardar'
    });

    await user.click(save);

    expect(
      await screen.findByText(/No se pudo guardar el borrador/)
    ).toBeInTheDocument();

    expect(screen.getByText('Revisión 4')).toBeInTheDocument();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    expect(save).toBeEnabled();

    await user.click(save);

    expect(await screen.findByText('Revisión 5')).toBeInTheDocument();
    expect(put).toHaveBeenCalledTimes(2);

    expect(
      screen.queryByText(/No se pudo guardar el borrador/)
    ).not.toBeInTheDocument();

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    const notifications = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    expect(
      await within(notifications).findByText(
        'El borrador se guardó correctamente.'
      )
    ).toBeInTheDocument();

    await user.click(
      within(notifications).getByRole('button', {
        name: 'Cerrar notificación'
      })
    );

    expect(
      within(notifications).queryByText('El borrador se guardó correctamente.')
    ).not.toBeInTheDocument();
  });

  it('blocks repeated saves after a server conflict', async () => {
    const persisted = createPersistedDraft();
    const { put } = mockApi({ draft: persisted });
    const user = userEvent.setup();

    put.mockRejectedValueOnce(
      Object.assign(createHttpError(409), {
        response: {
          status: 409,
          data: {
            code: 'DRAFT_REVISION_CONFLICT'
          }
        }
      })
    );

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const preset = screen.getByLabelText('Formato del lienzo');

    await waitFor(() => expect(preset).toBeEnabled());
    await user.selectOptions(preset, 'square');

    const save = screen.getByRole('button', {
      name: 'Guardar'
    });

    await user.click(save);

    expect(
      await screen.findByText(/Hay otra versión guardada de esta producción/)
    ).toBeInTheDocument();

    expect(save).toBeDisabled();
    expect(screen.getByText('Revisión 4')).toBeInTheDocument();
    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    await user.click(save);

    expect(put).toHaveBeenCalledTimes(1);
  });

  it.each(['local', 'server'] as const)(
    'resolves a newer saved version using the %s strategy',
    async (strategy) => {
      const options: MockApiOptions = {
        draft: createPersistedDraft()
      };

      const { post, put } = mockApi(options);
      const user = userEvent.setup();

      renderRouter(editorPath);

      await screen.findByText('Revisión 4');

      const preset = screen.getByLabelText('Formato del lienzo');

      await waitFor(() => expect(preset).toBeEnabled());
      await user.selectOptions(preset, 'square');

      const persisted = createPersistedDraft();

      options.draft = {
        ...persisted,
        revision: 5,
        composition: {
          ...persisted.composition,
          canvas: {
            ...persisted.composition.canvas,
            width: 1920,
            height: 1080
          }
        }
      };

      await act(async () => {
        await queryClient.invalidateQueries({
          queryKey: ['production-drafts']
        });
      });

      const resolve = await screen.findByRole('button', {
        name: 'Elegir qué conservar'
      });

      await user.click(resolve);

      let dialog = await screen.findByRole('alertdialog');

      await user.click(
        within(dialog).getByRole('button', { name: 'Cancelar' })
      );

      expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
        '1080 / 1080'
      );

      await user.click(resolve);

      dialog = await screen.findByRole('alertdialog');

      await user.click(
        within(dialog).getByRole('button', {
          name:
            strategy === 'local'
              ? 'Conservar mi trabajo'
              : 'Recuperar versión guardada'
        })
      );

      expect(await screen.findByText('Revisión 5')).toBeInTheDocument();

      expect(
        screen.queryByText('Hay otra versión guardada de esta producción')
      ).not.toBeInTheDocument();

      expect(post).not.toHaveBeenCalled();
      expect(put).not.toHaveBeenCalled();

      const save = screen.getByRole('button', {
        name: 'Guardar'
      });

      if (strategy === 'server') {
        expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
          '1920 / 1080'
        );

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();

        expect(save).toBeDisabled();
      } else {
        expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
          '1080 / 1080'
        );

        expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

        await waitFor(() => expect(save).toBeEnabled());

        put.mockImplementationOnce(async (_url, input) => {
          const { composition } = input as Pick<ProductionDraft, 'composition'>;

          return {
            data: {
              ...persisted,
              composition,
              revision: 6
            }
          };
        });

        await user.click(save);

        expect(await screen.findByText('Revisión 6')).toBeInTheDocument();

        expect(put).toHaveBeenCalledTimes(1);

        expect(put).toHaveBeenCalledWith(
          draftEndpoint,
          expect.objectContaining({
            expectedRevision: 5,
            composition: expect.objectContaining({
              canvas: expect.objectContaining({
                width: 1080,
                height: 1080
              })
            })
          })
        );

        expect(screen.getByText('Todo guardado')).toBeInTheDocument();
      }
    }
  );

  it('recovers an already created draft after a failed refresh', async () => {
    const options: MockApiOptions = {};
    const { post, put, controls } = mockApi(options);
    const user = userEvent.setup();

    post.mockRejectedValueOnce(
      Object.assign(createHttpError(409), {
        response: {
          status: 409,
          data: { code: 'DRAFT_ALREADY_EXISTS' }
        }
      })
    );

    renderRouter(editorPath);

    await screen.findByText('Sin borrador guardado');

    await user.selectOptions(
      screen.getByLabelText('Formato del lienzo'),
      'square'
    );

    await user.click(screen.getByRole('button', { name: 'Guardar' }));

    await screen.findByText('Hay otra versión guardada de esta producción');

    expect(
      screen.getByRole('button', { name: 'Elegir qué conservar' })
    ).toBeDisabled();

    options.draft = {
      ...createPersistedDraft(),
      revision: 1
    };

    controls.draftStatus = 500;

    await user.click(
      screen.getByRole('button', { name: 'Buscar última versión' })
    );

    expect(
      await screen.findByText(/No pudimos encontrar la última versión/)
    ).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    controls.draftStatus = null;

    await user.click(
      screen.getByRole('button', { name: 'Buscar última versión' })
    );

    const resolve = screen.getByRole('button', {
      name: 'Elegir qué conservar'
    });

    await waitFor(() => expect(resolve).toBeEnabled());
    await user.click(resolve);

    const dialog = await screen.findByRole('alertdialog');

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Recuperar versión guardada'
      })
    );

    expect(await screen.findByText('Revisión 1')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1920'
    );

    expect(screen.getByText('Todo guardado')).toBeInTheDocument();

    expect(post).toHaveBeenCalledTimes(1);
    expect(put).not.toHaveBeenCalled();
  });

  it.each([
    ['PROJECT_ARCHIVED', 'Este proyecto está archivado.'],
    [
      'DRAFT_REVISION_EXHAUSTED',
      'Esta producción alcanzó el límite de guardados.'
    ],
    ['UNKNOWN_CONFLICT', 'No se pudo guardar el borrador.']
  ])(
    'blocks saving without offering revision recovery for %s',
    async (code, message) => {
      const { put } = mockApi({
        draft: createPersistedDraft()
      });

      const user = userEvent.setup();

      put.mockRejectedValueOnce(
        Object.assign(createHttpError(409), {
          response: {
            status: 409,
            data: { code }
          }
        })
      );

      renderRouter(editorPath);

      await screen.findByText('Revisión 4');

      const preset = screen.getByLabelText('Formato del lienzo');

      await waitFor(() => expect(preset).toBeEnabled());
      await user.selectOptions(preset, 'square');

      const save = screen.getByRole('button', {
        name: 'Guardar'
      });

      await user.click(save);

      expect(
        await screen.findByText(message, { exact: false })
      ).toBeInTheDocument();

      expect(save).toBeDisabled();

      expect(
        screen.queryByRole('button', { name: 'Elegir qué conservar' })
      ).not.toBeInTheDocument();

      expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

      expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
        '1080 / 1080'
      );

      expect(put).toHaveBeenCalledTimes(1);
    }
  );

  it('prevents duplicate saves while a request is pending', async () => {
    const { post, put } = mockApi();
    const user = userEvent.setup();

    let finishSave: () => void = () => {
      throw new Error('Save request has not started');
    };

    post.mockImplementationOnce(async (_url, input) => {
      const { composition } = input as Pick<ProductionDraft, 'composition'>;

      await new Promise<void>((resolve) => {
        finishSave = resolve;
      });

      return {
        data: {
          productionId: production.id,
          composition,
          revision: 1,
          createdAt: initialDate,
          updatedAt: initialDate
        }
      };
    });

    renderRouter(editorPath);

    await screen.findByText('Sin borrador guardado');

    const save = screen.getByRole('button', {
      name: 'Guardar'
    });

    await waitFor(() => expect(save).toBeEnabled());
    await user.click(save);

    const pendingButton = await screen.findByRole('button', {
      name: 'Guardando...'
    });

    expect(pendingButton).toBeDisabled();

    expect(screen.getByLabelText('Formato del lienzo')).toBeDisabled();

    await user.click(pendingButton);

    expect(post).toHaveBeenCalledTimes(1);
    expect(put).not.toHaveBeenCalled();

    await user.click(
      screen.getByRole('link', {
        name: 'Volver a Contenido'
      })
    );

    const dialog = await screen.findByRole('alertdialog', {
      name: 'Guardado en curso'
    });

    expect(
      within(dialog).queryByRole('button', {
        name: 'Salir sin guardar'
      })
    ).not.toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('button', {
        name: 'Seguir editando'
      })
    );

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    expect(screen.getByText('Sin borrador guardado')).toBeInTheDocument();

    await act(async () => {
      finishSave();
    });

    expect(await screen.findByText('Revisión 1')).toBeInTheDocument();
    expect(screen.getByText('Todo guardado')).toBeInTheDocument();
  });

  it('does not allow saving an archived production', async () => {
    const { post, put } = mockApi({
      archived: true,
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    expect(
      await screen.findByText('Modo de solo lectura.')
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('initializes an empty reel without writing to the server', async () => {
    const { post, put } = mockApi();

    renderRouter(editorPath);

    expect(
      await screen.findByText('Sin borrador guardado')
    ).toBeInTheDocument();

    expect(screen.getByText('1080 × 1920')).toBeInTheDocument();

    expect(screen.getByText('MP4')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 1'
      })
    ).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('initializes an empty carousel with a static page', async () => {
    mockApi({
      contentType: 'CAROUSEL'
    });

    renderRouter(editorPath);

    expect(
      await screen.findByText('Sin borrador guardado')
    ).toBeInTheDocument();

    expect(screen.getByText('1080 × 1350')).toBeInTheDocument();

    expect(screen.getByText('PNG')).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Página 1'
      })
    ).toBeInTheDocument();
  });

  it.each([
    ['Historia estática', 'PNG', 'Página 1'],
    ['Historia animada', 'MP4', 'Escena 1']
  ])(
    'initializes the selected story mode: %s',
    async (label, output, containerName) => {
      const { post, put } = mockApi({
        contentType: 'STORY'
      });

      const user = userEvent.setup();

      renderRouter(editorPath);

      expect(
        await screen.findByRole('heading', {
          name: 'Elegí la modalidad de la historia'
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByText('Sin borrador guardado')
      ).not.toBeInTheDocument();

      await user.click(
        screen.getByRole('button', {
          name: label
        })
      );

      expect(
        await screen.findByText('Sin borrador guardado')
      ).toBeInTheDocument();

      expect(screen.getByText(output)).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: containerName
        })
      ).toBeInTheDocument();

      expect(post).not.toHaveBeenCalled();
      expect(put).not.toHaveBeenCalled();
    }
  );

  it('does not initialize a composition after a server failure and allows retrying', async () => {
    const { controls, post, put } = mockApi();

    controls.draftStatus = 500;

    const user = userEvent.setup();

    renderRouter(editorPath);

    expect(
      await screen.findByText('No se pudo cargar el borrador de la producción.')
    ).toBeInTheDocument();

    expect(screen.queryByText('Sin borrador guardado')).not.toBeInTheDocument();

    controls.draftStatus = null;

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar'
      })
    );

    expect(
      await screen.findByText('Sin borrador guardado')
    ).toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('rejects an invalid production identifier without querying the production API', async () => {
    const { get } = mockApi();

    renderRouter('/productions/invalid-id/editor');

    expect(
      await screen.findByText('El identificador de la producción no es válido.')
    ).toBeInTheDocument();

    expect(get.mock.calls.some(([url]) => url.startsWith('/productions'))).toBe(
      false
    );
  });

  it('does not request a draft for a missing production', async () => {
    const { get } = mockApi({
      missingProduction: true
    });

    renderRouter(editorPath);

    expect(
      await screen.findByText('No se pudo consultar la producción solicitada.')
    ).toBeInTheDocument();

    expect(get.mock.calls.some(([url]) => url === draftEndpoint)).toBe(false);
  });

  it('opens an archived production draft in read-only mode', async () => {
    mockApi({
      archived: true,
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    expect(
      await screen.findByText('Modo de solo lectura.')
    ).toBeInTheDocument();
  });

  it('does not initialize a new draft for an archived project', async () => {
    const { post, put } = mockApi({
      archived: true
    });

    renderRouter(editorPath);

    expect(
      await screen.findByText(
        'El proyecto está archivado. Esta producción solo está disponible para consulta.'
      )
    ).toBeInTheDocument();

    expect(
      await screen.findByText(/No hay un borrador guardado/)
    ).toBeInTheDocument();

    expect(screen.queryByText('Sin borrador guardado')).not.toBeInTheDocument();

    expect(post).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it('preserves access to an existing draft when the project cannot be confirmed', async () => {
    const { controls } = mockApi({
      draft: createPersistedDraft()
    });

    controls.failProject = true;

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    expect(
      await screen.findByText('Modo de solo lectura.')
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        'No se pudo confirmar el proyecto asociado. La edición está deshabilitada.'
      )
    ).toBeInTheDocument();
  });

  it('rejects a persisted draft with an incompatible content type', async () => {
    mockApi({
      contentType: 'CAROUSEL',
      draft: createPersistedDraft()
    });

    renderRouter(editorPath);

    expect(
      await screen.findByText(
        'El borrador no coincide con el tipo de contenido de la producción.'
      )
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.queryByText('Revisión 4')).not.toBeInTheDocument();
    });
  });

  it('preserves the editor session when a draft refresh fails or returns a different revision', async () => {
    const persistedDraft = createPersistedDraft();

    const { controls } = mockApi({
      draft: persistedDraft
    });

    const user = userEvent.setup();

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    await user.click(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    );

    controls.draftStatus = 500;

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['production-drafts']
      });
    });

    expect(
      await screen.findByText(
        'No se pudo actualizar el borrador. Se conserva la información previamente recuperada.'
      )
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Revisión 4')).toBeInTheDocument();

    expect(screen.getByText('Modo de solo lectura.')).toBeInTheDocument();

    controls.draftStatus = null;

    persistedDraft.revision = 5;

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['production-drafts']
      });
    });

    expect(
      await screen.findByText(/Hay otra versión guardada de esta producción/)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Revisión 4')).toBeInTheDocument();
  });

  it('groups editor query failures and retries only unresolved requests', async () => {
    const { controls } = mockApi({
      draft: createPersistedDraft()
    });

    const user = userEvent.setup();

    renderRouter(editorPath);

    await screen.findByText('Revisión 4');

    const preset = screen.getByLabelText('Formato del lienzo');

    await waitFor(() => {
      expect(preset).toBeEnabled();
    });

    await user.selectOptions(preset, 'square');

    await waitFor(() => {
      expect(queryClient.isFetching()).toBe(0);
    });

    controls.failProduction = true;
    controls.failProject = true;
    controls.draftStatus = 500;
    controls.failResources = true;

    await act(async () => {
      await queryClient.invalidateQueries();
    });

    const notifications = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    expect(
      await within(notifications).findByText('Datos sin actualizar')
    ).toBeInTheDocument();

    expect(
      within(notifications).getAllByTestId('notification-toast')
    ).toHaveLength(1);

    expect(within(notifications).getByRole('alert')).toHaveTextContent(
      'No se pudieron actualizar: contenido, proyecto, borrador, recursos.'
    );

    expect(screen.getByText('Modo de solo lectura.')).toBeInTheDocument();

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );

    // Una actualizacion repetida no debe duplicar avisos.

    await act(async () => {
      await queryClient.invalidateQueries();
    });

    expect(
      within(notifications).getAllByTestId('notification-toast')
    ).toHaveLength(1);

    // Recuperar solamente tres de las cuatro consultas.

    controls.failProduction = false;
    controls.failProject = false;
    controls.draftStatus = null;

    await user.click(
      within(notifications).getByRole('button', {
        name: 'Reintentar todo'
      })
    );

    expect(
      await within(notifications).findByText(
        'No se pudieron actualizar los recursos.'
      )
    ).toBeInTheDocument();

    expect(
      within(notifications).getAllByTestId('notification-toast')
    ).toHaveLength(1);

    expect(
      within(notifications).queryByText('Datos sin actualizar')
    ).not.toBeInTheDocument();

    // Recuperar el ultimo recurso pendiente.

    controls.failResources = false;

    await user.click(
      within(notifications).getByRole('button', {
        name: 'Reintentar recursos'
      })
    );

    await waitFor(() => {
      expect(
        within(notifications).queryByTestId('notification-toast')
      ).not.toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Guardar'
        })
      ).toBeEnabled();
    });

    expect(screen.getByText('Cambios sin guardar')).toBeInTheDocument();

    expect(screen.getByTestId('composition-canvas').style.aspectRatio).toBe(
      '1080 / 1080'
    );
  });

  it('preserves the selected initial story mode after a draft refresh', async () => {
    mockApi({
      contentType: 'STORY'
    });

    const user = userEvent.setup();

    renderRouter(editorPath);

    await user.click(
      await screen.findByRole('button', {
        name: 'Historia estática'
      })
    );

    await screen.findByText('Sin borrador guardado');

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: ['production-drafts']
      });
    });

    await waitFor(() => {
      expect(screen.getByText('PNG')).toBeInTheDocument();

      expect(
        screen.getByRole('button', {
          name: 'Página 1'
        })
      ).toHaveAttribute('aria-pressed', 'true');

      expect(
        screen.queryByRole('heading', {
          name: 'Elegí la modalidad de la historia'
        })
      ).not.toBeInTheDocument();

      expect(
        screen.queryByText('Modo de solo lectura.')
      ).not.toBeInTheDocument();
    });
  });
});
