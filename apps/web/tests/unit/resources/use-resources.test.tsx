import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

import type { PropsWithChildren } from 'react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { mediaAssetQuerySchema } from '@kinetik/contracts';

import {
  resourceKeys,
  useMediaAssets,
  useMediaAsset,
  useMediaAssetDeletionImpact,
  useImportMediaAsset,
  useDeleteMediaAsset
} from '@/features/resources/hooks/use-resources';

import { apiClient } from '@/lib/api/client';

import {
  asset,
  projectAsset,
  pendingAsset,
  deletedAsset,
  projectId,
  anotherProjectId,
  productionId,
  validInput,
  deletionImpact,
  createUploadFile
} from './fixtures';

describe('Resource queries and mutations', () => {
  let queryClient: QueryClient;

  function Wrapper({ children }: PropsWithChildren) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  }

  beforeEach(() => {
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
  });

  const confirmation = {
    confirmationToken: deletionImpact.confirmationToken
  };

  describe('resourceKeys', () => {
    it('uses a common prefix for resource lists', () => {
      expect(resourceKeys.lists()).toEqual(['resources', 'list']);

      expect(resourceKeys.list().slice(0, 2)).toEqual(resourceKeys.lists());

      expect(resourceKeys.list({ projectId }).slice(0, 2)).toEqual(
        resourceKeys.lists()
      );
    });

    it('distinguishes every supported list filter', () => {
      const keys = [
        resourceKeys.list(),
        resourceKeys.list({ projectId }),
        resourceKeys.list({
          projectId: anotherProjectId
        }),
        resourceKeys.list({
          projectId,
          productionId
        }),
        resourceKeys.list({
          mediaType: 'IMAGE'
        }),
        resourceKeys.list({
          mediaType: 'VIDEO'
        }),
        resourceKeys.list({
          search: 'Portada'
        })
      ];

      expect(new Set(keys.map((key) => JSON.stringify(key))).size).toBe(
        keys.length
      );
    });

    it('keeps details and deletion impacts separate', () => {
      expect(resourceKeys.detail(asset.id)).not.toEqual(
        resourceKeys.deletionImpact(asset.id)
      );

      expect(resourceKeys.detail(asset.id).slice(0, 2)).not.toEqual(
        resourceKeys.lists()
      );

      expect(resourceKeys.deletionImpact(asset.id).slice(0, 2)).not.toEqual(
        resourceKeys.lists()
      );
    });

    it('normalizes identifier casing in detail keys', () => {
      expect(resourceKeys.detail(asset.id.toUpperCase())).toEqual(
        resourceKeys.detail(asset.id)
      );

      expect(resourceKeys.deletionImpact(asset.id.toUpperCase())).toEqual(
        resourceKeys.deletionImpact(asset.id)
      );
    });
  });

  describe('useMediaAssets', () => {
    it('loads resources and exposes query state', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [asset]
      });

      const { result } = renderHook(() => useMediaAssets(), {
        wrapper: Wrapper
      });

      expect(result.current.isPending).toBe(true);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([asset]);

      expect(request).toHaveBeenCalledWith(
        '/assets',
        expect.objectContaining({
          params: {},
          signal: expect.anything()
        })
      );
    });

    it('maintains separate caches for different project contexts', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (_url, config) => {
        const query = mediaAssetQuerySchema.parse(config?.params ?? {});

        return {
          data: query.projectId === projectId ? [asset, projectAsset] : [asset]
        };
      });

      const { result } = renderHook(
        () => ({
          global: useMediaAssets(),
          project: useMediaAssets({
            projectId
          }),
          other: useMediaAssets({
            projectId: anotherProjectId
          })
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.global.isSuccess).toBe(true);

        expect(result.current.project.isSuccess).toBe(true);

        expect(result.current.other.isSuccess).toBe(true);
      });

      expect(result.current.global.data).toEqual([asset]);

      expect(result.current.project.data).toEqual([asset, projectAsset]);

      expect(result.current.other.data).toEqual([asset]);

      expect(
        queryClient.getQueryData(resourceKeys.list({ projectId }))
      ).toEqual([asset, projectAsset]);
    });

    it('maintains separate caches for media type and search filters', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (_url, config) => {
        const query = mediaAssetQuerySchema.parse(config?.params ?? {});

        return {
          data:
            query.mediaType === 'VIDEO' || query.search === 'Other'
              ? []
              : [asset]
        };
      });

      const { result } = renderHook(
        () => ({
          images: useMediaAssets({
            mediaType: 'IMAGE'
          }),
          videos: useMediaAssets({
            mediaType: 'VIDEO'
          }),
          search: useMediaAssets({
            search: 'Other'
          })
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.images.isSuccess).toBe(true);

        expect(result.current.videos.isSuccess).toBe(true);

        expect(result.current.search.isSuccess).toBe(true);
      });

      expect(result.current.images.data).toEqual([asset]);

      expect(result.current.videos.data).toEqual([]);

      expect(result.current.search.data).toEqual([]);
    });

    it('exposes errors without automatically retrying requests', async () => {
      const error = new Error('Connection failed');

      const request = vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      const { result } = renderHook(() => useMediaAssets(), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);

      expect(request).toHaveBeenCalledTimes(1);
    });

    it('cancels a pending request when the observer is removed', async () => {
      let requestSignal: AbortSignal | undefined;

      const request = vi
        .spyOn(apiClient, 'get')
        .mockImplementation((_url, config) => {
          requestSignal = config?.signal as AbortSignal | undefined;

          return new Promise<never>(() => {});
        });

      const { unmount } = renderHook(() => useMediaAssets(), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(request).toHaveBeenCalledTimes(1);

        expect(requestSignal).toBeDefined();
      });

      expect(requestSignal?.aborted).toBe(false);

      unmount();

      expect(requestSignal?.aborted).toBe(true);
    });
  });

  describe('useMediaAsset', () => {
    it('loads individual resource metadata', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: asset
      });

      const { result } = renderHook(() => useMediaAsset(asset.id), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(asset);

      expect(request).toHaveBeenCalledWith(
        `/assets/${asset.id}`,
        expect.objectContaining({
          signal: expect.anything()
        })
      );
    });

    it('does not fetch when no resource is selected', () => {
      const request = vi.spyOn(apiClient, 'get');

      const { result } = renderHook(() => useMediaAsset(null), {
        wrapper: Wrapper
      });

      expect(result.current.fetchStatus).toBe('idle');

      expect(request).not.toHaveBeenCalled();
    });
  });

  describe('useMediaAssetDeletionImpact', () => {
    it('does not fetch until a resource is selected', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: deletionImpact
      });

      const { result, rerender } = renderHook(
        ({ id }: { id: string | null }) => useMediaAssetDeletionImpact(id),
        {
          initialProps: { id: null as string | null },
          wrapper: Wrapper
        }
      );

      expect(result.current.fetchStatus).toBe('idle');

      expect(request).not.toHaveBeenCalled();

      rerender({
        id: asset.id
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(deletionImpact);

      expect(request).toHaveBeenCalledWith(
        `/assets/${asset.id}/deletion-impact`,
        expect.objectContaining({
          signal: expect.anything()
        })
      );
    });

    it('refreshes the deletion impact when reopened', async () => {
      const updatedImpact = {
        ...deletionImpact,
        confirmationToken: 'ef'.repeat(32),
        drafts: [
          {
            ...deletionImpact.drafts[0],
            revision: 2
          }
        ]
      };

      const request = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: deletionImpact
        })
        .mockResolvedValueOnce({
          data: updatedImpact
        });

      const first = renderHook(() => useMediaAssetDeletionImpact(asset.id), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(first.result.current.data).toEqual(deletionImpact);
      });

      first.unmount();

      const second = renderHook(() => useMediaAssetDeletionImpact(asset.id), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(second.result.current.data).toEqual(updatedImpact);
      });

      expect(request).toHaveBeenCalledTimes(2);
    });
  });

  describe('useImportMediaAsset', () => {
    it('stores imported metadata and refreshes active resource lists', async () => {
      let imported = false;

      const getRequest = vi
        .spyOn(apiClient, 'get')
        .mockImplementation(async () => ({
          data: imported ? [asset] : []
        }));

      const postRequest = vi
        .spyOn(apiClient, 'post')
        .mockImplementation(async () => {
          imported = true;

          return {
            data: asset
          };
        });

      queryClient.setQueryData(
        ['projects', 'list'],
        ['unchanged project data']
      );

      const { result } = renderHook(
        () => ({
          global: useMediaAssets(),
          filtered: useMediaAssets({
            mediaType: 'IMAGE'
          }),
          mutation: useImportMediaAsset()
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.global.isSuccess).toBe(true);

        expect(result.current.filtered.isSuccess).toBe(true);
      });

      await act(async () => {
        await result.current.mutation.mutateAsync({
          input: validInput,
          file: createUploadFile()
        });
      });

      await waitFor(() => {
        expect(result.current.mutation.isSuccess).toBe(true);

        expect(result.current.global.data).toEqual([asset]);

        expect(result.current.filtered.data).toEqual([asset]);
      });

      expect(queryClient.getQueryData(resourceKeys.detail(asset.id))).toEqual(
        asset
      );

      expect(queryClient.getQueryData(['projects', 'list'])).toEqual([
        'unchanged project data'
      ]);

      expect(postRequest).toHaveBeenCalledTimes(1);

      expect(getRequest).toHaveBeenCalledTimes(4);
    });

    it('refreshes lists after an uncertain import failure without retrying the upload', async () => {
      const error = new Error('Connection interrupted');

      const getRequest = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({
          data: []
        })
        .mockResolvedValue({
          data: [asset]
        });

      const postRequest = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      const { result } = renderHook(
        () => ({
          list: useMediaAssets(),
          mutation: useImportMediaAsset()
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.list.isSuccess).toBe(true);
      });

      await act(async () => {
        await expect(
          result.current.mutation.mutateAsync({
            input: validInput,
            file: createUploadFile()
          })
        ).rejects.toBe(error);
      });

      await waitFor(() => {
        expect(result.current.mutation.isError).toBe(true);

        expect(result.current.list.data).toEqual([asset]);
      });

      expect(postRequest).toHaveBeenCalledTimes(1);

      expect(getRequest).toHaveBeenCalledTimes(2);
    });
  });

  describe('useDeleteMediaAsset', () => {
    it('updates historical metadata and refreshes resource lists after deletion', async () => {
      let currentAsset = asset;

      vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
        if (url === `/assets/${asset.id}`) {
          return {
            data: currentAsset
          };
        }

        return {
          data:
            currentAsset.file.availability === 'AVAILABLE' ? [currentAsset] : []
        };
      });

      const request = vi
        .spyOn(apiClient, 'delete')
        .mockImplementation(async () => {
          currentAsset = deletedAsset;

          return {
            data: deletedAsset
          };
        });

      queryClient.setQueryData(
        resourceKeys.deletionImpact(asset.id),
        deletionImpact
      );

      const { result } = renderHook(
        () => ({
          list: useMediaAssets(),
          detail: useMediaAsset(asset.id),
          mutation: useDeleteMediaAsset()
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.list.isSuccess).toBe(true);

        expect(result.current.detail.isSuccess).toBe(true);
      });

      await act(async () => {
        await result.current.mutation.mutateAsync({
          id: asset.id,
          confirmation
        });
      });

      await waitFor(() => {
        expect(result.current.mutation.isSuccess).toBe(true);

        expect(result.current.list.data).toEqual([]);

        expect(result.current.detail.data).toEqual(deletedAsset);
      });

      expect(queryClient.getQueryData(resourceKeys.detail(asset.id))).toEqual(
        deletedAsset
      );

      expect(
        queryClient.getQueryState(resourceKeys.deletionImpact(asset.id))
          ?.isInvalidated
      ).toBe(true);

      expect(request).toHaveBeenCalledExactlyOnceWith(`/assets/${asset.id}`, {
        params: confirmation
      });
    });

    it('cancels a pending detail query before storing the deletion response', async () => {
      let requestSignal: AbortSignal | undefined;

      const request = vi
        .spyOn(apiClient, 'get')
        .mockImplementation((_url, config) => {
          requestSignal = config?.signal as AbortSignal | undefined;

          return new Promise<never>(() => {});
        });

      vi.spyOn(apiClient, 'delete').mockResolvedValue({
        data: deletedAsset
      });

      const { result } = renderHook(
        () => ({
          detail: useMediaAsset(asset.id),
          mutation: useDeleteMediaAsset()
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(request).toHaveBeenCalledTimes(1);

        expect(requestSignal).toBeDefined();
      });

      await act(async () => {
        await result.current.mutation.mutateAsync({
          id: asset.id,
          confirmation
        });
      });

      expect(requestSignal?.aborted).toBe(true);

      await waitFor(() => {
        expect(result.current.detail.data).toEqual(deletedAsset);

        expect(result.current.detail.isFetching).toBe(false);
      });
    });

    it('refreshes the persisted state after a failed physical deletion', async () => {
      let currentAsset = asset;

      const error = new Error('File is locked');

      vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
        if (url === `/assets/${asset.id}`) {
          return {
            data: currentAsset
          };
        }

        if (url === `/assets/${asset.id}/deletion-impact`) {
          return {
            data: deletionImpact
          };
        }

        return {
          data:
            currentAsset.file.availability === 'AVAILABLE' ? [currentAsset] : []
        };
      });

      const request = vi
        .spyOn(apiClient, 'delete')
        .mockImplementation(async () => {
          currentAsset = pendingAsset;

          throw error;
        });

      const { result } = renderHook(
        () => ({
          list: useMediaAssets(),
          detail: useMediaAsset(asset.id),
          impact: useMediaAssetDeletionImpact(asset.id),
          mutation: useDeleteMediaAsset()
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.list.isSuccess).toBe(true);

        expect(result.current.detail.isSuccess).toBe(true);

        expect(result.current.impact.isSuccess).toBe(true);
      });

      await act(async () => {
        await expect(
          result.current.mutation.mutateAsync({
            id: asset.id,
            confirmation
          })
        ).rejects.toBe(error);
      });

      await waitFor(() => {
        expect(result.current.mutation.isError).toBe(true);

        expect(result.current.detail.data).toEqual(pendingAsset);

        expect(result.current.list.data).toEqual([]);
      });

      expect(queryClient.getQueryData(resourceKeys.detail(asset.id))).toEqual(
        pendingAsset
      );

      expect(request).toHaveBeenCalledTimes(1);
    });
  });
});
