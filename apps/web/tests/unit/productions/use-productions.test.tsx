import {
  productionQuerySchema,
  type CreateProductionInput,
  type Production
} from '@kinetik/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  productionKeys,
  useCreateProduction,
  useProduction,
  useProductions,
  useRenameProduction
} from '@/features/productions/hooks/use-productions';
import { apiClient } from '@/lib/api/client';

const projectId = '550e8400-e29b-41d4-a716-446655440000';

const anotherProjectId = '550e8400-e29b-41d4-a716-446655440002';

const production: Production = {
  id: '550e8400-e29b-41d4-a716-446655440001',
  projectId,
  name: 'Producción de prueba',
  contentType: 'REEL',
  createdAt: '2026-12-08T10:00:00.000Z',
  updatedAt: '2026-12-08T10:00:00.000Z'
};

const anotherProduction: Production = {
  ...production,
  id: '550e8400-e29b-41d4-a716-446655440003',
  projectId: anotherProjectId,
  name: 'Otra producción',
  contentType: 'STORY'
};

const renamedProduction: Production = {
  ...production,
  name: 'Producción actualizada',
  updatedAt: '2026-12-08T10:15:00.000Z'
};

const validInput: CreateProductionInput = {
  projectId,
  name: production.name,
  contentType: production.contentType
};

describe('Production queries and mutations', () => {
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
  });

  describe('productionKeys', () => {
    it('uses a common prefix for all production lists', () => {
      expect(productionKeys.lists()).toEqual(['productions', 'list']);

      expect(productionKeys.list().slice(0, 2)).toEqual(productionKeys.lists());

      expect(productionKeys.list({ projectId }).slice(0, 2)).toEqual(
        productionKeys.lists()
      );
    });

    it('distinguishes unfiltered and filtered production lists', () => {
      expect(productionKeys.list()).not.toEqual(
        productionKeys.list({ projectId })
      );
    });

    it('distinguishes lists belonging to different projects', () => {
      expect(productionKeys.list({ projectId })).not.toEqual(
        productionKeys.list({
          projectId: anotherProjectId
        })
      );
    });

    it('keeps detail keys separate from list keys', () => {
      expect(productionKeys.detail(production.id)).toEqual([
        'productions',
        'detail',
        production.id
      ]);

      expect(productionKeys.detail(production.id).slice(0, 2)).not.toEqual(
        productionKeys.lists()
      );
    });
  });

  describe('useProductions', () => {
    it('loads productions and exposes their query state', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [production]
      });

      const { result } = renderHook(() => useProductions(), {
        wrapper: Wrapper
      });

      expect(result.current.isPending).toBe(true);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([production]);

      expect(request).toHaveBeenCalledWith(
        '/productions',
        expect.objectContaining({
          params: {},
          signal: expect.anything()
        })
      );
    });

    it('loads productions filtered by project', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: [production]
      });

      const { result } = renderHook(() => useProductions({ projectId }), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([production]);

      expect(request).toHaveBeenCalledWith(
        '/productions',
        expect.objectContaining({
          params: { projectId },
          signal: expect.anything()
        })
      );
    });

    it('maintains independent caches for different filters', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (_url, config) => {
        const { projectId: requestedProjectId } = productionQuerySchema.parse(
          config?.params ?? {}
        );

        if (requestedProjectId === projectId) {
          return { data: [production] };
        }

        if (requestedProjectId === anotherProjectId) {
          return { data: [anotherProduction] };
        }

        return {
          data: [production, anotherProduction]
        };
      });

      const { result } = renderHook(
        () => ({
          all: useProductions(),
          firstProject: useProductions({ projectId }),
          secondProject: useProductions({
            projectId: anotherProjectId
          })
        }),
        { wrapper: Wrapper }
      );

      await waitFor(() => {
        expect(result.current.all.isSuccess).toBe(true);
        expect(result.current.firstProject.isSuccess).toBe(true);
        expect(result.current.secondProject.isSuccess).toBe(true);
      });

      expect(result.current.all.data).toEqual([production, anotherProduction]);

      expect(result.current.firstProject.data).toEqual([production]);

      expect(result.current.secondProject.data).toEqual([anotherProduction]);

      expect(queryClient.getQueryData(productionKeys.list())).toEqual([
        production,
        anotherProduction
      ]);

      expect(
        queryClient.getQueryData(productionKeys.list({ projectId }))
      ).toEqual([production]);

      expect(
        queryClient.getQueryData(
          productionKeys.list({
            projectId: anotherProjectId
          })
        )
      ).toEqual([anotherProduction]);
    });

    it('exposes query errors without retrying automatically', async () => {
      const error = new Error('Connection failed');

      const request = vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      const { result } = renderHook(() => useProductions(), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);
      expect(request).toHaveBeenCalledTimes(1);
    });

    it('allows recovering from a failed request', async () => {
      const request = vi
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce(new Error('Connection failed'))
        .mockResolvedValue({
          data: [production]
        });

      const { result } = renderHook(() => useProductions(), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      await act(async () => {
        await result.current.refetch();
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual([production]);
      expect(request).toHaveBeenCalledTimes(2);
    });

    it('cancels a pending query when its observer is removed', async () => {
      let requestSignal: AbortSignal | undefined;

      const request = vi
        .spyOn(apiClient, 'get')
        .mockImplementation((_url, config) => {
          requestSignal = config?.signal as AbortSignal | undefined;

          return new Promise<never>(() => {});
        });

      const { unmount } = renderHook(() => useProductions(), {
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

  describe('useProduction', () => {
    it('loads an individual production', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: production
      });

      const { result } = renderHook(() => useProduction(production.id), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(production);

      expect(request).toHaveBeenCalledWith(
        `/productions/${production.id}`,
        expect.objectContaining({
          signal: expect.anything()
        })
      );

      expect(
        queryClient.getQueryData(productionKeys.detail(production.id))
      ).toEqual(production);
    });

    it('exposes individual production request errors', async () => {
      const error = new Error('Production request failed');

      vi.spyOn(apiClient, 'get').mockRejectedValue(error);

      const { result } = renderHook(() => useProduction(production.id), {
        wrapper: Wrapper
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);
    });
  });

  describe('useCreateProduction', () => {
    it('creates a production and refreshes active lists', async () => {
      let created = false;

      const getRequest = vi
        .spyOn(apiClient, 'get')
        .mockImplementation(async (_url, config) => {
          const { projectId: requestedProjectId } = productionQuerySchema.parse(
            config?.params ?? {}
          );

          if (requestedProjectId === anotherProjectId) {
            return {
              data: [anotherProduction]
            };
          }

          return {
            data: created ? [production] : []
          };
        });

      const postRequest = vi
        .spyOn(apiClient, 'post')
        .mockImplementation(async () => {
          created = true;

          return {
            data: production
          };
        });

      const { result } = renderHook(
        () => ({
          all: useProductions(),
          filtered: useProductions({ projectId }),
          unrelated: useProductions({
            projectId: anotherProjectId
          }),
          creation: useCreateProduction()
        }),
        { wrapper: Wrapper }
      );

      await waitFor(() => {
        expect(result.current.all.isSuccess).toBe(true);
        expect(result.current.filtered.isSuccess).toBe(true);
        expect(result.current.unrelated.isSuccess).toBe(true);
      });

      expect(result.current.all.data).toEqual([]);
      expect(result.current.filtered.data).toEqual([]);

      await act(async () => {
        await result.current.creation.mutateAsync(validInput);
      });

      await waitFor(() => {
        expect(result.current.creation.isSuccess).toBe(true);

        expect(result.current.all.data).toEqual([production]);

        expect(result.current.filtered.data).toEqual([production]);

        expect(result.current.unrelated.data).toEqual([anotherProduction]);
      });

      expect(postRequest).toHaveBeenCalledTimes(1);
      expect(getRequest).toHaveBeenCalledTimes(6);
    });

    it('stores the confirmed production in the detail cache', async () => {
      queryClient.setQueryDefaults(productionKeys.detail(production.id), {
        gcTime: Infinity
      });

      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: production
      });

      const { result } = renderHook(() => useCreateProduction(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync(validInput);
      });

      expect(
        queryClient.getQueryData(productionKeys.detail(production.id))
      ).toEqual(production);
    });

    it('does not invalidate queries after a failed creation', async () => {
      const error = new Error('Creation failed');

      const request = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      const invalidation = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCreateProduction(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await expect(result.current.mutateAsync(validInput)).rejects.toBe(
          error
        );
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);
      expect(request).toHaveBeenCalledTimes(1);
      expect(invalidation).not.toHaveBeenCalled();

      expect(
        queryClient.getQueryData(productionKeys.detail(production.id))
      ).toBeUndefined();
    });

    it('does not invalidate the Projects cache', async () => {
      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: production
      });

      const invalidation = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(() => useCreateProduction(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync(validInput);
      });

      expect(invalidation).toHaveBeenCalledExactlyOnceWith({
        queryKey: productionKeys.lists()
      });
    });
  });

  describe('useRenameProduction', () => {
    it('updates the detail cache and refreshes active lists', async () => {
      let currentProduction = production;

      const getRequest = vi
        .spyOn(apiClient, 'get')
        .mockImplementation(async (url) => {
          if (url === `/productions/${production.id}`) {
            return {
              data: currentProduction
            };
          }

          return {
            data: [currentProduction]
          };
        });

      const patchRequest = vi
        .spyOn(apiClient, 'patch')
        .mockImplementation(async () => {
          currentProduction = renamedProduction;

          return {
            data: renamedProduction
          };
        });

      const { result } = renderHook(
        () => ({
          all: useProductions(),
          filtered: useProductions({ projectId }),
          detail: useProduction(production.id),
          rename: useRenameProduction()
        }),
        { wrapper: Wrapper }
      );

      await waitFor(() => {
        expect(result.current.all.isSuccess).toBe(true);
        expect(result.current.filtered.isSuccess).toBe(true);
        expect(result.current.detail.isSuccess).toBe(true);
      });

      await act(async () => {
        await result.current.rename.mutateAsync({
          id: production.id,
          input: {
            name: renamedProduction.name
          }
        });
      });

      await waitFor(() => {
        expect(result.current.rename.isSuccess).toBe(true);

        expect(result.current.detail.data).toEqual(renamedProduction);

        expect(result.current.all.data).toEqual([renamedProduction]);

        expect(result.current.filtered.data).toEqual([renamedProduction]);
      });

      expect(patchRequest).toHaveBeenCalledExactlyOnceWith(
        `/productions/${production.id}`,
        {
          name: renamedProduction.name
        }
      );

      expect(getRequest).toHaveBeenCalledTimes(5);

      expect(
        queryClient.getQueryData(productionKeys.detail(production.id))
      ).toEqual(renamedProduction);
    });

    it('cancels a pending detail query before updating its cache', async () => {
      let requestSignal: AbortSignal | undefined;

      const request = vi
        .spyOn(apiClient, 'get')
        .mockImplementation((_url, config) => {
          requestSignal = config?.signal as AbortSignal | undefined;

          return new Promise<never>(() => {});
        });

      vi.spyOn(apiClient, 'patch').mockResolvedValue({
        data: renamedProduction
      });

      const { result } = renderHook(
        () => ({
          detail: useProduction(production.id),
          rename: useRenameProduction()
        }),
        { wrapper: Wrapper }
      );

      await waitFor(() => {
        expect(request).toHaveBeenCalledTimes(1);
        expect(requestSignal).toBeDefined();
      });

      expect(requestSignal?.aborted).toBe(false);

      await act(async () => {
        await result.current.rename.mutateAsync({
          id: production.id,
          input: {
            name: renamedProduction.name
          }
        });
      });

      expect(requestSignal?.aborted).toBe(true);

      await waitFor(() => {
        expect(result.current.detail.data).toEqual(renamedProduction);

        expect(result.current.detail.isFetching).toBe(false);
      });
    });

    it('preserves cached data after a failed rename', async () => {
      const error = new Error('Update failed');

      vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: production
      });

      const request = vi.spyOn(apiClient, 'patch').mockRejectedValue(error);

      const invalidation = vi.spyOn(queryClient, 'invalidateQueries');

      const { result } = renderHook(
        () => ({
          detail: useProduction(production.id),
          rename: useRenameProduction()
        }),
        { wrapper: Wrapper }
      );

      await waitFor(() => {
        expect(result.current.detail.isSuccess).toBe(true);
      });

      await act(async () => {
        await expect(
          result.current.rename.mutateAsync({
            id: production.id,
            input: {
              name: renamedProduction.name
            }
          })
        ).rejects.toBe(error);
      });

      await waitFor(() => {
        expect(result.current.rename.isError).toBe(true);
      });

      expect(result.current.rename.error).toBe(error);
      expect(request).toHaveBeenCalledTimes(1);
      expect(invalidation).not.toHaveBeenCalled();

      expect(result.current.detail.data).toEqual(production);

      expect(
        queryClient.getQueryData(productionKeys.detail(production.id))
      ).toEqual(production);
    });
  });
});
