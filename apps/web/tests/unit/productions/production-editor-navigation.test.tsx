import type {
  ContentType,
  Production,
  ProductionDraft,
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

    const currentProduction: Production = {
      ...production,
      contentType: options.contentType ?? 'REEL'
    };

    const controls = {
      draftStatus: null as number | null,
      failProject: false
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
        if (options.missingProduction) {
          throw createHttpError(404);
        }

        return {
          data: currentProduction
        };
      }

      if (url === '/assets') {
        return {
          data: []
        };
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

    return {
      get,
      post,
      put,
      controls
    };
  }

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
        name: 'Editor de producciones',
        level: 1
      })
    ).toBeInTheDocument();

    expect(router.state.location.pathname).toBe(editorPath);

    expect(
      await screen.findByText('Sin borrador guardado')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('link', {
        name: 'Volver a producciones'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Producciones',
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

  it('loads a persisted draft and supports element and scene selection', async () => {
    mockApi({
      draft: createPersistedDraft()
    });

    const user = userEvent.setup();

    renderRouter(editorPath);

    expect(await screen.findByText('Revisión 4')).toBeInTheDocument();

    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();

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

    expect(properties.getByText('Rectángulo de prueba')).toBeInTheDocument();

    expect(properties.getByText('300 × 400')).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    );

    expect(
      properties.getByText('Ningún elemento seleccionado.')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Sin cambios pendientes')).toBeInTheDocument();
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
      await screen.findByText(/Existe una revisión diferente en el servidor/)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Escena 2'
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(screen.getByText('Revisión 4')).toBeInTheDocument();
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
