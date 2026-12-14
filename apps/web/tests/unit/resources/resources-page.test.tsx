import { NotificationProvider } from '@/components/ui/notification-toast';

import {
  mediaAssetQuerySchema,
  productionQuerySchema,
  mediaAssetUploadMetadataSchema,
  type MediaAsset,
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

import { apiClient } from '@/lib/api/client';
import { ResourcesPage } from '@/pages/resources-page';

import {
  asset,
  projectAsset,
  projectId,
  anotherProjectId,
  productionId,
  deletionImpact,
  deletedAsset,
  pendingAsset,
  createUploadFile
} from './fixtures';

const project: Project = {
  id: projectId,
  name: 'Proyecto educativo',
  description: null,
  niche: null,
  status: 'ACTIVE',
  createdAt: asset.createdAt,
  updatedAt: asset.updatedAt
};

const archivedProject: Project = {
  ...project,
  id: anotherProjectId,
  name: 'Proyecto archivado',
  status: 'ARCHIVED'
};

const videoAsset: MediaAsset = {
  ...asset,
  id: '550e8400-e29b-41d4-a716-446655440008',
  name: 'Video educativo',
  file: {
    ...asset.file,
    id: '550e8400-e29b-41d4-a716-446655440009',
    originalFileName: 'video.mp4',
    metadata: {
      mediaType: 'VIDEO',
      format: 'MP4',
      width: 1080,
      height: 1920,
      durationMs: 5000,
      videoCodec: 'h264',
      audioCodec: 'aac'
    }
  }
};

const audioAsset: MediaAsset = {
  ...asset,
  id: '550e8400-e29b-41d4-a716-446655440010',
  name: 'Música de fondo',
  file: {
    ...asset.file,
    id: '550e8400-e29b-41d4-a716-446655440011',
    originalFileName: 'musica.mp3',
    metadata: {
      mediaType: 'AUDIO',
      format: 'MP3',
      durationMs: 30000,
      audioCodec: 'mp3',
      sampleRate: 44100,
      channels: 2
    }
  }
};

const archivedAsset: MediaAsset = {
  ...projectAsset,
  id: '550e8400-e29b-41d4-a716-446655440012',
  name: 'Imagen archivada',
  scope: {
    type: 'PROJECT',
    projectId: anotherProjectId
  },
  file: {
    ...projectAsset.file,
    id: '550e8400-e29b-41d4-a716-446655440013'
  }
};

const production: Production = {
  id: productionId,
  projectId,
  name: 'Reel de prueba',
  contentType: 'REEL',
  createdAt: asset.createdAt,
  updatedAt: asset.updatedAt
};

const exclusiveAsset: MediaAsset = {
  ...asset,
  id: '550e8400-e29b-41d4-a716-446655440020',
  name: 'Imagen exclusiva',
  scope: {
    type: 'PRODUCTION',
    projectId,
    productionId
  },
  file: {
    ...asset.file,
    id: '550e8400-e29b-41d4-a716-446655440021'
  }
};

const recoveryKey = 'kinetik.lastResourceDeletionId';

describe('ResourcesPage', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    localStorage.clear();

    queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
          gcTime: Infinity
        },
        mutations: {
          retry: false,
          gcTime: Infinity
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
          <ResourcesPage />
        </NotificationProvider>
      </QueryClientProvider>
    );
  }

  function mockApi(
    initialAssets: MediaAsset[] = [
      asset,
      projectAsset,
      videoAsset,
      audioAsset,
      archivedAsset
    ]
  ) {
    let stored = [...initialAssets];

    const controls = {
      failCapabilities: false,
      failProjects: false,
      failList: false,
      failImport: false,
      failDeletion: false,
      failImpact: false
    };

    const get = vi
      .spyOn(apiClient, 'get')
      .mockImplementation(async (url, config) => {
        if (url === '/assets/capabilities') {
          if (controls.failCapabilities) {
            throw new Error('Capabilities unavailable');
          }

          return {
            data: {
              maxImportBytes: 1_048_576
            }
          };
        }

        if (url === '/projects') {
          if (controls.failProjects) {
            throw new Error('Projects unavailable');
          }

          return {
            data: [project, archivedProject]
          };
        }

        if (url === '/productions') {
          const query = productionQuerySchema.parse(config?.params ?? {});

          return {
            data: query.projectId === projectId ? [production] : []
          };
        }

        if (url === '/assets') {
          if (controls.failList) {
            throw new Error('Resources unavailable');
          }

          const query = mediaAssetQuerySchema.parse(config?.params ?? {});

          return {
            data: stored.filter((item) => {
              if (item.file.availability !== 'AVAILABLE') {
                return false;
              }

              const matchesScope =
                item.scope.type === 'GLOBAL' ||
                (item.scope.type === 'PROJECT' &&
                  item.scope.projectId === query.projectId) ||
                (item.scope.type === 'PRODUCTION' &&
                  item.scope.projectId === query.projectId &&
                  item.scope.productionId === query.productionId);

              const matchesType =
                !query.mediaType ||
                query.mediaType === item.file.metadata.mediaType;

              const term = query.search?.toLowerCase() ?? '';

              const matchesSearch =
                !term ||
                item.name.toLowerCase().includes(term) ||
                item.file.originalFileName.toLowerCase().includes(term);

              return matchesScope && matchesType && matchesSearch;
            })
          };
        }

        if (url.endsWith('/deletion-impact')) {
          if (controls.failImpact) {
            throw new Error('Impact unavailable');
          }

          return {
            data: deletionImpact
          };
        }

        if (url.startsWith('/assets/')) {
          const id = url.slice('/assets/'.length);

          const found = stored.find((item) => item.id === id);

          if (!found) {
            throw new Error('Resource not found');
          }

          return {
            data: found
          };
        }

        throw new Error(`Unexpected request: ${url}`);
      });

    const post = vi
      .spyOn(apiClient, 'post')
      .mockImplementation(async (_url, body) => {
        if (controls.failImport) {
          throw new Error('Import failed');
        }

        if (!(body instanceof FormData)) {
          throw new Error('Expected multipart data');
        }

        const metadata = mediaAssetUploadMetadataSchema.parse(
          JSON.parse(String(body.get('metadata')))
        );

        const created: MediaAsset = {
          ...asset,
          name: metadata.name,
          scope: metadata.scope,
          description: metadata.description ?? null,
          licenseInfo: metadata.licenseInfo ?? null,
          file: {
            ...asset.file,
            originalFileName: metadata.originalFileName
          }
        };

        stored = [...stored.filter((item) => item.id !== created.id), created];

        return {
          data: created
        };
      });

    const remove = vi
      .spyOn(apiClient, 'delete')
      .mockImplementation(async () => {
        const next = controls.failDeletion ? pendingAsset : deletedAsset;

        stored = stored.map((item) => (item.id === next.id ? next : item));

        if (controls.failDeletion) {
          throw new Error('File is locked');
        }

        return {
          data: next
        };
      });

    return {
      controls,
      get,
      post,
      remove
    };
  }

  async function openImport(user: ReturnType<typeof userEvent.setup>) {
    await user.click(
      screen.getByText('Importar recurso', {
        exact: true
      })
    );
  }

  async function selectAsset(
    user: ReturnType<typeof userEvent.setup>,
    name = asset.name
  ) {
    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${name}`
      })
    );

    return screen.getByRole('region', {
      name: 'Detalles del archivo'
    });
  }

  async function openDeletion(user: ReturnType<typeof userEvent.setup>) {
    await selectAsset(user);

    await user.click(
      await screen.findByRole('button', {
        name: 'Eliminar archivo'
      })
    );

    return screen.getByRole('region', {
      name: 'Confirmar eliminación'
    });
  }

  it('toggles resource selection without interfering with preview controls', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const first = await screen.findByRole('button', {
      name: `Seleccionar ${asset.name}`
    });

    const second = screen.getByRole('button', {
      name: `Seleccionar ${videoAsset.name}`
    });

    await user.click(first);

    expect(first).toHaveAttribute('aria-pressed', 'true');

    await user.click(second);

    expect(first).toHaveAttribute('aria-pressed', 'false');
    expect(second).toHaveAttribute('aria-pressed', 'true');

    const preview = await screen.findByLabelText(`Video de ${videoAsset.name}`);

    await user.click(preview);

    expect(second).toHaveAttribute('aria-pressed', 'true');

    expect(
      screen.queryByRole('button', {
        name: 'Quitar selección'
      })
    ).not.toBeInTheDocument();

    await user.click(second);

    expect(second).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByText('Ningún recurso seleccionado')).toBeInTheDocument();

    await user.click(first);

    const grid = first.closest('.kinetik-workspace-items');

    if (!grid) {
      throw new Error('Resource list not found.');
    }

    await user.click(grid);

    expect(first).toHaveAttribute('aria-pressed', 'false');
  });

  it('locks resource selection and filters while deletion is pending', async () => {
    const user = userEvent.setup();
    const api = mockApi();

    let finishDeletion: () => void = () => {};

    const pendingDeletion = new Promise<void>((resolve) => {
      finishDeletion = resolve;
    });

    api.remove.mockImplementationOnce(async () => {
      await pendingDeletion;
      throw new Error('File is locked');
    });

    renderPage();

    const confirmation = await openDeletion(user);

    await within(confirmation).findByText(
      'Contenidos que usan este archivo: 1'
    );

    await user.click(
      within(confirmation).getByRole('button', {
        name: 'Confirmar eliminación'
      })
    );

    const first = screen.getByRole('button', {
      name: `Seleccionar ${asset.name}`
    });

    const second = screen.getByRole('button', {
      name: `Seleccionar ${videoAsset.name}`
    });

    try {
      await waitFor(() => expect(first).toBeDisabled());

      expect(second).toBeDisabled();

      expect(screen.getByLabelText('Buscar recursos')).toBeDisabled();

      expect(screen.getByLabelText('Tipo de recurso')).toBeDisabled();

      expect(screen.getByLabelText('Ordenar por')).toBeDisabled();

      expect(
        screen.getByLabelText('Biblioteca', { exact: true })
      ).toBeDisabled();

      await user.click(second);

      expect(first).toHaveAttribute('aria-pressed', 'true');
      expect(second).toHaveAttribute('aria-pressed', 'false');

      const grid = first.closest('.kinetik-workspace-items');

      if (!grid) {
        throw new Error('Resource list not found.');
      }

      await user.click(grid);

      expect(first).toHaveAttribute('aria-pressed', 'true');
    } finally {
      await act(async () => {
        finishDeletion();
      });
    }

    await waitFor(() => expect(second).toBeEnabled());

    await user.click(second);

    expect(second).toHaveAttribute('aria-pressed', 'true');
    expect(first).toHaveAttribute('aria-pressed', 'false');

    expect(api.remove).toHaveBeenCalledTimes(1);
  });

  it('clears a recovered resource when the library is empty', async () => {
    const user = userEvent.setup();

    localStorage.setItem(recoveryKey, asset.id);

    mockApi([pendingAsset]);
    renderPage();

    await screen.findByText('No hay recursos para mostrar');

    await user.click(screen.getByLabelText('Opciones de biblioteca'));

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar por ID'
      })
    );

    await screen.findByText(/Eliminación pendiente\. El recurso/);

    await user.click(screen.getByText('No hay recursos para mostrar'));

    expect(screen.getByText('Ningún recurso seleccionado')).toBeInTheDocument();

    expect(localStorage.getItem(recoveryKey)).toBe(asset.id);
  });

  it('dismisses action panels without losing form values', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const trigger = screen.getByLabelText('Opciones de biblioteca');
    const panel = trigger.closest('details');

    await user.click(trigger);

    expect(panel).toHaveAttribute('open');

    const recoveryInput = screen.getByLabelText('Identificador del recurso');

    await user.type(recoveryInput, asset.id);

    expect(panel).toHaveAttribute('open');

    await user.click(screen.getByRole('heading', { name: 'Mis recursos' }));

    expect(panel).not.toHaveAttribute('open');

    await user.click(trigger);

    expect(panel).toHaveAttribute('open');
    expect(recoveryInput).toHaveValue(asset.id);

    await user.click(recoveryInput);
    await user.keyboard('{Escape}');

    expect(panel).not.toHaveAttribute('open');
    expect(trigger).toHaveFocus();

    await user.click(trigger);

    expect(panel).toHaveAttribute('open');

    await user.click(trigger);

    expect(panel).not.toHaveAttribute('open');
  });

  it('keeps only one action panel open at a time', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const importTrigger = screen.getByText('Importar recurso', {
      exact: true
    });

    const recoveryTrigger = screen.getByLabelText('Opciones de biblioteca');

    const importPanel = importTrigger.closest('details');
    const recoveryPanel = recoveryTrigger.closest('details');

    await user.click(importTrigger);

    expect(importPanel).toHaveAttribute('open');
    expect(recoveryPanel).not.toHaveAttribute('open');

    await user.click(recoveryTrigger);

    expect(importPanel).not.toHaveAttribute('open');
    expect(recoveryPanel).toHaveAttribute('open');

    await user.click(importTrigger);

    expect(importPanel).toHaveAttribute('open');
    expect(recoveryPanel).not.toHaveAttribute('open');
  });

  it('shows the global library by default', async () => {
    mockApi();
    renderPage();

    expect(
      screen.getByRole('heading', {
        name: 'Biblioteca de recursos',
        level: 1
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar ${projectAsset.name}`
      })
    ).not.toBeInTheDocument();
  });

  it('lists global and project resources when a project is selected', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    await within(
      screen.getByLabelText('Biblioteca', { exact: true })
    ).findByRole('option', {
      name: project.name
    });

    await waitFor(() => {
      expect(
        screen.getByLabelText('Biblioteca', {
          exact: true
        })
      ).toBeEnabled();
    });

    await user.selectOptions(
      screen.getByLabelText('Biblioteca', {
        exact: true
      }),
      project.id
    );

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${projectAsset.name}`
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar ${archivedAsset.name}`
      })
    ).not.toBeInTheDocument();
  });

  it('allows managing exclusive resources from the main library', async () => {
    const user = userEvent.setup();

    mockApi([asset, projectAsset, exclusiveAsset]);

    renderPage();

    const library = screen.getByLabelText('Biblioteca', {
      exact: true
    });

    await within(library).findByRole('option', {
      name: project.name
    });

    await waitFor(() => {
      expect(library).toBeEnabled();
    });

    await user.selectOptions(library, projectId);

    const contentFilter = await screen.findByLabelText('Contenido', {
      exact: true
    });

    await within(contentFilter).findByRole('option', {
      name: production.name
    });

    await waitFor(() => {
      expect(contentFilter).toBeEnabled();
    });

    await user.selectOptions(contentFilter, productionId);

    await user.click(
      await screen.findByRole('button', {
        name: `Seleccionar ${exclusiveAsset.name}`
      })
    );

    const details = await screen.findByRole('region', {
      name: 'Detalles del archivo'
    });

    await waitFor(() => {
      expect(
        within(details).getByRole('button', {
          name: 'Eliminar archivo'
        })
      ).toBeEnabled();
    });

    await user.selectOptions(contentFilter, '');

    await waitFor(() => {
      expect(
        screen.queryByRole('button', {
          name: `Seleccionar ${exclusiveAsset.name}`
        })
      ).not.toBeInTheDocument();
    });

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${projectAsset.name}`
      })
    ).toBeInTheDocument();
  });

  it('filters the library by media type', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    await screen.findByRole('button', {
      name: `Seleccionar ${asset.name}`
    });

    await user.selectOptions(screen.getByLabelText('Tipo de recurso'), 'VIDEO');

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: `Seleccionar ${videoAsset.name}`
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('button', {
          name: `Seleccionar ${asset.name}`
        })
      ).not.toBeInTheDocument();
    });
  });

  it('filters by resource name or original file name', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    await user.type(screen.getByLabelText('Buscar recursos'), 'musica.mp3');

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: `Seleccionar ${audioAsset.name}`
        })
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('button', {
          name: `Seleccionar ${asset.name}`
        })
      ).not.toBeInTheDocument();
    });
  });

  it('sorts resources without losing the current selection', async () => {
    const user = userEvent.setup();

    const sortableAssets: MediaAsset[] = [
      {
        ...asset,
        name: 'Zeta',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
        file: {
          ...asset.file,
          sizeBytes: 200,
          createdAt: '2026-01-01T00:00:00.000Z'
        }
      },
      {
        ...videoAsset,
        name: 'Alfa',
        createdAt: '2026-01-03T00:00:00.000Z',
        updatedAt: '2026-01-03T00:00:00.000Z',
        file: {
          ...videoAsset.file,
          sizeBytes: 300,
          createdAt: '2026-01-03T00:00:00.000Z'
        }
      },
      {
        ...audioAsset,
        name: 'Medio',
        createdAt: '2026-01-02T00:00:00.000Z',
        updatedAt: '2026-01-02T00:00:00.000Z',
        file: {
          ...audioAsset.file,
          sizeBytes: 100,
          createdAt: '2026-01-02T00:00:00.000Z'
        }
      }
    ];

    const api = mockApi(sortableAssets);

    renderPage();

    const selected = await screen.findByRole('button', {
      name: 'Seleccionar Zeta'
    });

    await user.click(selected);

    const catalog = screen.getByRole('region', {
      name: 'Mis recursos'
    });

    const sort = within(catalog).getByLabelText('Ordenar por');

    function getResourceOrder() {
      return within(catalog)
        .getAllByRole('button', { name: /^Seleccionar / })
        .map((button) => button.getAttribute('aria-label'));
    }

    const listRequestCount = () =>
      api.get.mock.calls.filter(([url]) => url === '/assets').length;

    const initialRequestCount = listRequestCount();

    expect(sort).toHaveValue('newest');

    const cases = [
      ['newest', ['Alfa', 'Medio', 'Zeta']],
      ['oldest', ['Zeta', 'Medio', 'Alfa']],
      ['name-asc', ['Alfa', 'Medio', 'Zeta']],
      ['name-desc', ['Zeta', 'Medio', 'Alfa']],
      ['size-desc', ['Alfa', 'Zeta', 'Medio']],
      ['size-asc', ['Medio', 'Zeta', 'Alfa']]
    ] as const;

    for (const [order, names] of cases) {
      await user.selectOptions(sort, order);

      expect(getResourceOrder()).toEqual(
        names.map((name) => `Seleccionar ${name}`)
      );

      expect(
        within(catalog).getByRole('button', {
          name: 'Seleccionar Zeta'
        })
      ).toHaveAttribute('aria-pressed', 'true');
    }

    expect(listRequestCount()).toBe(initialRequestCount);
  });

  it('clears search and media filters while preserving library and sort order', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const library = screen.getByLabelText('Biblioteca', {
      exact: true
    });

    await waitFor(() => expect(library).toBeEnabled());

    await user.selectOptions(library, project.id);

    await screen.findByRole('button', {
      name: `Seleccionar ${projectAsset.name}`
    });

    const search = screen.getByLabelText('Buscar recursos');
    const mediaType = screen.getByLabelText('Tipo de recurso');
    const sort = screen.getByLabelText('Ordenar por');

    await user.selectOptions(sort, 'oldest');
    await user.selectOptions(mediaType, 'AUDIO');
    await user.type(search, 'recurso-inexistente');

    expect(
      await screen.findByText('No se encontraron recursos')
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', {
        name: 'Limpiar filtros'
      })
    );

    expect(search).toHaveValue('');
    expect(mediaType).toHaveValue('');
    expect(library).toHaveValue(project.id);
    expect(sort).toHaveValue('oldest');

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${projectAsset.name}`
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Limpiar filtros'
      })
    ).not.toBeInTheDocument();
  });

  it('shows an empty library state', async () => {
    mockApi([]);
    renderPage();

    expect(
      await screen.findByText('No hay recursos para mostrar')
    ).toBeInTheDocument();
  });

  it('shows image preview and technical metadata', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const detail = await selectAsset(user);

    const preview = await within(detail).findByRole('img', {
      name: `Vista previa de ${asset.name}`
    });

    expect(preview).toHaveAttribute('src', `/api/assets/${asset.id}/content`);

    expect(within(detail).getByText('1080 × 1920 px')).toBeInTheDocument();

    const trigger = within(detail).getByRole('button', {
      name: 'Opciones del archivo'
    });

    expect(
      screen.queryByRole('dialog', {
        name: 'Información técnica'
      })
    ).not.toBeInTheDocument();

    await user.click(trigger);

    const technicalPanel = await screen.findByRole('dialog', {
      name: 'Información técnica'
    });

    expect(
      within(technicalPanel).getByText(asset.file.originalFileName)
    ).toBeVisible();

    expect(within(technicalPanel).getByText(asset.id)).toBeVisible();

    expect(within(technicalPanel).getByText(asset.file.checksum)).toBeVisible();

    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(technicalPanel).not.toBeInTheDocument();
    });

    expect(trigger).toHaveFocus();
  });

  it.each([
    {
      item: videoAsset,
      label: `Video de ${videoAsset.name}`,
      tag: 'VIDEO',
      codec: 'h264'
    },
    {
      item: audioAsset,
      label: `Audio de ${audioAsset.name}`,
      tag: 'AUDIO',
      codec: 'mp3'
    }
  ])(
    'provides a custom $tag player and technical metadata',
    async ({ item, label, tag, codec }) => {
      const user = userEvent.setup();

      mockApi();
      renderPage();

      const detail = await selectAsset(user, item.name);

      const player = await within(detail).findByLabelText(label);

      expect(player.tagName).toBe(tag);

      expect(player).toHaveAttribute('src', `/api/assets/${item.id}/content`);

      expect(player).not.toHaveAttribute('controls');

      expect(
        within(detail).getByRole('button', {
          name: 'Reproducir'
        })
      ).toBeEnabled();

      expect(
        within(detail).getByLabelText('Posición de reproducción')
      ).toBeInTheDocument();

      expect(within(detail).getByLabelText('Volumen')).toBeInTheDocument();

      expect(
        within(detail).getByRole('button', {
          name: 'Silenciar'
        })
      ).toBeInTheDocument();

      await user.click(
        within(detail).getByRole('button', {
          name: 'Opciones del archivo'
        })
      );

      const technicalPanel = await screen.findByRole('dialog', {
        name: 'Información técnica'
      });

      expect(within(technicalPanel).getByText(codec)).toBeVisible();
    }
  );

  it('plays and pauses video using custom controls', async () => {
    const user = userEvent.setup();

    const play = vi
      .spyOn(HTMLMediaElement.prototype, 'play')
      .mockImplementation(async function (this: HTMLMediaElement) {
        fireEvent.play(this);
      });

    const pause = vi
      .spyOn(HTMLMediaElement.prototype, 'pause')
      .mockImplementation(function (this: HTMLMediaElement) {
        fireEvent.pause(this);
      });

    mockApi();
    renderPage();

    const detail = await selectAsset(user, videoAsset.name);

    const overlay = await within(detail).findByRole('button', {
      name: 'Reproducir video'
    });

    await user.click(overlay);

    expect(play).toHaveBeenCalledTimes(1);

    expect(
      within(detail).queryByRole('button', {
        name: 'Reproducir video'
      })
    ).not.toBeInTheDocument();

    await user.click(
      within(detail).getByRole('button', {
        name: 'Pausar'
      })
    );

    expect(pause).toHaveBeenCalledTimes(1);

    expect(
      within(detail).getByRole('button', {
        name: 'Reproducir video'
      })
    ).toBeInTheDocument();

    await user.click(
      within(detail).getByRole('button', {
        name: 'Reproducir'
      })
    );

    expect(play).toHaveBeenCalledTimes(2);
  });

  it('synchronizes playback position and volume with the media element', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const detail = await selectAsset(user, videoAsset.name);

    const player = await within(detail).findByLabelText(
      `Video de ${videoAsset.name}`
    );

    if (!(player instanceof HTMLVideoElement)) {
      throw new Error('Expected a video element.');
    }

    Object.defineProperty(player, 'duration', {
      configurable: true,
      value: 5
    });

    fireEvent.loadedMetadata(player);

    player.currentTime = 2;
    fireEvent.timeUpdate(player);

    const progress = within(detail).getByLabelText('Posición de reproducción');

    expect(progress).toHaveValue('2');

    expect(within(detail).getByText('0:02 / 0:05')).toBeInTheDocument();

    fireEvent.change(progress, {
      target: { value: '4' }
    });

    expect(player.currentTime).toBe(4);

    const volume = within(detail).getByLabelText('Volumen');

    fireEvent.change(volume, {
      target: { value: '35' }
    });

    expect(player.volume).toBeCloseTo(0.35);

    await user.click(
      within(detail).getByRole('button', {
        name: 'Silenciar'
      })
    );

    expect(player.muted).toBe(true);
    expect(volume).toHaveValue('0');

    await user.click(
      within(detail).getByRole('button', {
        name: 'Activar sonido'
      })
    );

    expect(player.muted).toBe(false);
    expect(volume).toHaveValue('35');

    expect(
      within(detail).getByRole('button', {
        name: 'Pantalla completa'
      })
    ).toBeInTheDocument();
  });

  it('copies technical identifiers and handles clipboard failures', async () => {
    const user = userEvent.setup();

    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);

    mockApi();
    renderPage();

    const detail = await selectAsset(user);

    await user.click(
      within(detail).getByRole('button', {
        name: 'Opciones del archivo'
      })
    );

    const panel = await screen.findByRole('dialog', {
      name: 'Información técnica'
    });

    const fields = [
      {
        label: 'Copiar identificador del recurso',
        value: asset.id
      },
      {
        label: 'Copiar identificador del archivo',
        value: asset.file.id
      },
      {
        label: 'Copiar huella digital (sha-256)',
        value: asset.file.checksum
      }
    ];

    for (const field of fields) {
      await user.click(
        within(panel).getByRole('button', {
          name: field.label
        })
      );

      expect(writeText).toHaveBeenLastCalledWith(field.value);

      expect(await within(panel).findByRole('status')).toHaveTextContent(
        'Copiado al portapapeles.'
      );
    }

    expect(writeText).toHaveBeenCalledTimes(3);

    writeText.mockRejectedValueOnce(new Error('Clipboard unavailable'));

    await user.click(
      within(panel).getByRole('button', {
        name: 'Copiar identificador del recurso'
      })
    );

    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'No pudimos copiar el dato.'
    );

    await user.click(
      screen.getByRole('heading', {
        name: 'Mis recursos'
      })
    );

    await waitFor(() => {
      expect(panel).not.toBeInTheDocument();
    });
  });

  it('allows retrying an unavailable image preview', async () => {
    const user = userEvent.setup();

    mockApi();
    renderPage();

    const detail = await selectAsset(user);

    const image = await within(detail).findByRole('img', {
      name: `Vista previa de ${asset.name}`
    });

    fireEvent.error(image);

    expect(within(detail).getByRole('alert')).toHaveTextContent(
      'No pudimos abrir la vista previa.'
    );

    await user.click(
      within(detail).getByRole('button', {
        name: 'Volver a intentar'
      })
    );

    expect(
      within(detail).getByRole('img', {
        name: `Vista previa de ${asset.name}`
      })
    ).toBeInTheDocument();
  });

  it('imports a file and selects the confirmed resource', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    renderPage();

    await openImport(user);

    await user.upload(
      screen.getByLabelText('Archivo multimedia'),
      createUploadFile()
    );

    const name = screen.getByLabelText('Nombre del recurso');

    expect(name).toHaveValue('Imagen de presentación');

    await user.clear(name);
    await user.type(name, asset.name);

    await user.click(
      screen.getByRole('button', {
        name: 'Importar archivo'
      })
    );

    expect(
      await screen.findByText('Recurso importado correctamente.')
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).toHaveAttribute('aria-pressed', 'true');

    expect(api.post).toHaveBeenCalledTimes(1);

    expect(name).toHaveValue('');
  });

  it('displays the effective import size limit', async () => {
    const user = userEvent.setup();

    mockApi([]);
    renderPage();

    await openImport(user);

    expect(
      await screen.findByText('1.00 MiB', {
        exact: true
      })
    ).toBeInTheDocument();
  });

  it('rejects an oversized file before transferring it', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    renderPage();

    await openImport(user);

    const file = new File(['test'], 'large.mp4', {
      type: 'video/mp4'
    });

    Object.defineProperty(file, 'size', {
      value: 1_048_577
    });

    await user.upload(screen.getByLabelText('Archivo multimedia'), file);

    const submit = screen.getByRole('button', {
      name: 'Importar archivo'
    });

    await waitFor(() => {
      expect(submit).toBeEnabled();
    });

    await user.click(submit);

    expect(
      screen.getByText(
        'El archivo supera el tamaño máximo permitido de 1.00 MiB.'
      )
    ).toBeInTheDocument();

    expect(api.post).not.toHaveBeenCalled();
  });

  it('allows a file exactly at the configured size limit', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    renderPage();

    await openImport(user);

    const file = createUploadFile();

    Object.defineProperty(file, 'size', {
      value: 1_048_576
    });

    await user.upload(screen.getByLabelText('Archivo multimedia'), file);

    const submit = screen.getByRole('button', {
      name: 'Importar archivo'
    });

    await waitFor(() => {
      expect(submit).toBeEnabled();
    });

    await user.click(submit);

    expect(
      await screen.findByText('Recurso importado correctamente.')
    ).toBeInTheDocument();

    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('prevents importing until the effective limit can be confirmed', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    api.controls.failCapabilities = true;

    renderPage();

    await openImport(user);

    expect(
      await screen.findByText('No se pudo consultar el límite de importación.')
    ).toBeInTheDocument();

    const submit = screen.getByRole('button', {
      name: 'Importar archivo'
    });

    expect(submit).toBeDisabled();

    api.controls.failCapabilities = false;

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar capacidades'
      })
    );

    await waitFor(() => {
      expect(submit).toBeEnabled();
    });

    expect(api.post).not.toHaveBeenCalled();
  });

  it('requires a file before starting the import', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    renderPage();

    await openImport(user);

    await user.click(
      screen.getByRole('button', {
        name: 'Importar archivo'
      })
    );

    expect(
      screen.getByText('Seleccioná un archivo multimedia.')
    ).toBeInTheDocument();

    expect(api.post).not.toHaveBeenCalled();
  });

  it('preserves the selected file and name after a failed import', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);
    api.controls.failImport = true;

    renderPage();
    await openImport(user);

    await user.upload(
      screen.getByLabelText('Archivo multimedia'),
      createUploadFile()
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Importar archivo'
      })
    );

    expect(
      await screen.findByText(/No se pudo confirmar la importación/)
    ).toBeInTheDocument();

    expect(screen.getByLabelText('Nombre del recurso')).toHaveValue(
      'Imagen de presentación'
    );

    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('distinguishes upload completion from server processing', async () => {
    const user = userEvent.setup();

    const api = mockApi([]);

    let release: (() => void) | undefined;

    const processing = new Promise<void>((resolve) => {
      release = resolve;
    });

    api.post.mockImplementation(async (_url, _body, config) => {
      config?.onUploadProgress?.({
        loaded: 100,
        total: 100,
        bytes: 100,
        lengthComputable: true
      });

      await processing;

      return {
        data: asset
      };
    });

    renderPage();
    await openImport(user);

    await user.upload(
      screen.getByLabelText('Archivo multimedia'),
      createUploadFile()
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Importar archivo'
      })
    );

    expect(
      await screen.findByText('Archivo enviado. Validando y guardando...')
    ).toBeInTheDocument();

    expect(screen.getByRole('progressbar')).toHaveValue(100);

    await act(async () => {
      release?.();
    });

    expect(
      await screen.findByText('Recurso importado correctamente.')
    ).toBeInTheDocument();
  });

  it('keeps global resources accessible if projects cannot be loaded', async () => {
    const api = mockApi();

    api.controls.failProjects = true;

    renderPage();

    expect(
      await screen.findByText('No se pudieron cargar los proyectos.')
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).toBeInTheDocument();
  });

  it('recovers the resource list after a request failure', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    api.controls.failList = true;

    renderPage();

    expect(
      await screen.findByText('No se pudieron cargar los recursos.')
    ).toBeInTheDocument();

    const notificationViewport = screen.getByRole('region', {
      name: 'Notificaciones'
    });

    const errorNotification = within(notificationViewport).getByText(
      'No se pudieron cargar los recursos.'
    );

    expect(errorNotification).toBeInTheDocument();

    expect(screen.getByRole('main')).not.toContainElement(errorNotification);

    api.controls.failList = false;

    await user.click(
      screen.getByRole('button', {
        name: 'Reintentar listado'
      })
    );

    expect(
      await screen.findByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).toBeInTheDocument();
  });

  it('does not allow deletion from an archived project', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    renderPage();

    await screen.findByRole('option', {
      name: 'Proyecto archivado (Archivado)'
    });

    await waitFor(() => {
      expect(
        screen.getByLabelText('Biblioteca', {
          exact: true
        })
      ).toBeEnabled();
    });

    await user.selectOptions(
      screen.getByLabelText('Biblioteca', {
        exact: true
      }),
      archivedProject.id
    );

    await selectAsset(user, archivedAsset.name);

    expect(
      await screen.findByRole('button', {
        name: 'Eliminar archivo'
      })
    ).toBeDisabled();

    expect(api.remove).not.toHaveBeenCalled();
  });

  it('shows affected drafts before allowing deletion', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    renderPage();

    const confirmation = await openDeletion(user);

    expect(
      await within(confirmation).findByText(
        'Contenidos que usan este archivo: 1'
      )
    ).toBeInTheDocument();

    expect(
      within(confirmation).getByText('Reel educativo')
    ).toBeInTheDocument();

    expect(api.remove).not.toHaveBeenCalled();

    await user.click(
      within(confirmation).getByRole('button', {
        name: 'Cancelar'
      })
    );

    expect(
      screen.queryByRole('region', {
        name: 'Confirmar eliminación'
      })
    ).not.toBeInTheDocument();

    expect(api.remove).not.toHaveBeenCalled();
  });

  it('does not allow confirmation when the impact request fails', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    api.controls.failImpact = true;

    renderPage();

    const confirmation = await openDeletion(user);

    expect(
      await within(confirmation).findByText(
        'No pudimos comprobar dónde se usa este archivo.'
      )
    ).toBeInTheDocument();

    expect(
      within(confirmation).getByRole('button', {
        name: 'Confirmar eliminación'
      })
    ).toBeDisabled();

    expect(api.remove).not.toHaveBeenCalled();
  });

  it('deletes a confirmed resource and retains historical metadata', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    renderPage();

    const confirmation = await openDeletion(user);

    await within(confirmation).findByText(
      'Contenidos que usan este archivo: 1'
    );

    await user.click(
      within(confirmation).getByRole('button', {
        name: 'Confirmar eliminación'
      })
    );

    expect(await screen.findByText('Archivo eliminado.')).toBeInTheDocument();

    expect(
      screen.getByText(
        'El archivo fue eliminado. Podés consultar sus detalles.'
      )
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: `Seleccionar ${asset.name}`
      })
    ).not.toBeInTheDocument();

    expect(api.remove).toHaveBeenCalledExactlyOnceWith(`/assets/${asset.id}`, {
      params: {
        confirmationToken: deletionImpact.confirmationToken
      }
    });

    expect(localStorage.getItem(recoveryKey)).toBeNull();
  });

  it('retains a pending deletion and allows retrying it', async () => {
    const user = userEvent.setup();

    const api = mockApi();
    api.controls.failDeletion = true;

    renderPage();

    const confirmation = await openDeletion(user);

    await within(confirmation).findByText(
      'Contenidos que usan este archivo: 1'
    );

    await user.click(
      within(confirmation).getByRole('button', {
        name: 'Confirmar eliminación'
      })
    );

    expect(
      await screen.findByText(/Eliminación pendiente\. El recurso/)
    ).toBeInTheDocument();

    expect(localStorage.getItem(recoveryKey)).toBe(asset.id);

    api.controls.failDeletion = false;

    const confirm = screen.getByRole('button', {
      name: 'Confirmar eliminación'
    });

    await waitFor(() => {
      expect(confirm).toBeEnabled();
    });

    await user.click(confirm);

    expect(await screen.findByText('Archivo eliminado.')).toBeInTheDocument();

    expect(api.remove).toHaveBeenCalledTimes(2);

    expect(localStorage.getItem(recoveryKey)).toBeNull();
  });

  it('recovers the last pending deletion after reopening the page', async () => {
    const user = userEvent.setup();

    localStorage.setItem(recoveryKey, asset.id);

    mockApi([pendingAsset]);
    renderPage();

    await user.click(screen.getByLabelText('Opciones de biblioteca'));

    expect(screen.getByLabelText('Identificador del recurso')).toHaveValue(
      asset.id
    );

    await user.click(
      screen.getByRole('button', {
        name: 'Consultar por ID'
      })
    );

    expect(
      await screen.findByText(/Eliminación pendiente\. El recurso/)
    ).toBeInTheDocument();

    expect(
      await screen.findByRole('button', {
        name: 'Retomar eliminación'
      })
    ).toBeEnabled();
  });
});
