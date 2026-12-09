import type {
  CreateProductionDraftInput,
  ProductionDraft,
  TemporalCompositionDocument,
  UpdateProductionDraftInput
} from '@kinetik/contracts';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

import type { PropsWithChildren } from 'react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  productionDraftKeys,
  useCreateProductionDraft,
  useProductionDraft,
  useUpdateProductionDraft
} from '@/features/productions/hooks/use-production-drafts';

import { apiClient } from '@/lib/api/client';

const productionId = '550e8400-e29b-41d4-a716-446655440001';

const anotherProductionId = '550e8400-e29b-41d4-a716-446655440002';

const sceneId = '550e8400-e29b-41d4-a716-446655440003';

const endpoint = `/productions/${productionId}/draft`;

const composition: TemporalCompositionDocument = {
  schemaVersion: 1,
  contentType: 'REEL',
  mode: 'TEMPORAL',
  canvas: {
    width: 1080,
    height: 1920,
    backgroundColor: '#FFFFFF'
  },
  safeArea: {
    enabled: false,
    margins: {
      top: 0,
      bottom: 0,
      left: 0,
      right: 0
    }
  },
  timing: {
    fps: 30
  },
  resources: [],
  scenes: [
    {
      id: sceneId,
      name: 'Escena inicial',
      durationMs: 5000,
      layers: []
    }
  ],
  tracks: [],
  output: {
    format: 'MP4'
  }
};

const draft: ProductionDraft = {
  productionId,
  composition,
  revision: 1,
  createdAt: '2026-12-09T12:00:00.000Z',
  updatedAt: '2026-12-09T12:00:00.000Z'
};

const anotherDraft: ProductionDraft = {
  ...draft,
  productionId: anotherProductionId
};

const updatedComposition: TemporalCompositionDocument = {
  ...composition,
  canvas: {
    ...composition.canvas,
    backgroundColor: '#000000'
  }
};

const updatedDraft: ProductionDraft = {
  ...draft,
  composition: updatedComposition,
  revision: 2,
  updatedAt: '2026-12-09T12:05:00.000Z'
};

const newerDraft: ProductionDraft = {
  ...updatedDraft,
  revision: 3,
  updatedAt: '2026-12-09T12:10:00.000Z'
};

const createInput: CreateProductionDraftInput = {
  composition
};

const updateInput: UpdateProductionDraftInput = {
  composition: updatedComposition,
  expectedRevision: 1
};

describe('Production draft queries and mutations', () => {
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

  describe('productionDraftKeys', () => {
    it('uses independent keys for different productions', () => {
      expect(productionDraftKeys.detail(productionId)).toEqual([
        'production-drafts',
        'detail',
        productionId
      ]);

      expect(productionDraftKeys.detail(productionId)).not.toEqual(
        productionDraftKeys.detail(anotherProductionId)
      );
    });

    it('normalizes equivalent production identifiers', () => {
      expect(productionDraftKeys.detail(productionId.toUpperCase())).toEqual(
        productionDraftKeys.detail(productionId)
      );
    });

    it('distinguishes the absence of a selected production', () => {
      expect(productionDraftKeys.detail(null)).toEqual([
        'production-drafts',
        'detail',
        null
      ]);

      expect(productionDraftKeys.detail(null)).not.toEqual(
        productionDraftKeys.detail(productionId)
      );
    });
  });

  describe('useProductionDraft', () => {
    it('loads a persisted draft and exposes its query state', async () => {
      const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
        data: draft
      });

      const { result } = renderHook(() => useProductionDraft(productionId), {
        wrapper: Wrapper
      });

      expect(result.current.isPending).toBe(true);

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(draft);

      expect(request).toHaveBeenCalledExactlyOnceWith(
        endpoint,
        expect.objectContaining({
          signal: expect.anything()
        })
      );

      expect(
        queryClient.getQueryData(productionDraftKeys.detail(productionId))
      ).toEqual(draft);
    });

    it('does not request a draft without a selected production', () => {
      const request = vi.spyOn(apiClient, 'get');

      const { result } = renderHook(() => useProductionDraft(null), {
        wrapper: Wrapper
      });

      expect(result.current.fetchStatus).toBe('idle');
      expect(result.current.data).toBeUndefined();
      expect(request).not.toHaveBeenCalled();
    });

    it('maintains independent caches for different productions', async () => {
      vi.spyOn(apiClient, 'get').mockImplementation(async (url) => ({
        data: url === endpoint ? draft : anotherDraft
      }));

      const { result } = renderHook(
        () => ({
          first: useProductionDraft(productionId),
          second: useProductionDraft(anotherProductionId)
        }),
        {
          wrapper: Wrapper
        }
      );

      await waitFor(() => {
        expect(result.current.first.isSuccess).toBe(true);
        expect(result.current.second.isSuccess).toBe(true);
      });

      expect(result.current.first.data).toEqual(draft);

      expect(result.current.second.data).toEqual(anotherDraft);

      expect(
        queryClient.getQueryData(productionDraftKeys.detail(productionId))
      ).toEqual(draft);

      expect(
        queryClient.getQueryData(
          productionDraftKeys.detail(anotherProductionId)
        )
      ).toEqual(anotherDraft);
    });

    it.each([404, 500])(
      'preserves HTTP %s errors without automatic retries',
      async (status) => {
        const error = {
          response: {
            status
          }
        };

        const request = vi.spyOn(apiClient, 'get').mockRejectedValue(error);

        const { result } = renderHook(() => useProductionDraft(productionId), {
          wrapper: Wrapper
        });

        await waitFor(() => {
          expect(result.current.isError).toBe(true);
        });

        expect(result.current.error).toBe(error);
        expect(result.current.data).toBeUndefined();
        expect(request).toHaveBeenCalledTimes(1);
      }
    );

    it('allows explicit recovery after a failed request', async () => {
      const request = vi
        .spyOn(apiClient, 'get')
        .mockRejectedValueOnce(new Error('Connection failed'))
        .mockResolvedValue({
          data: draft
        });

      const { result } = renderHook(() => useProductionDraft(productionId), {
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

      expect(result.current.data).toEqual(draft);
      expect(request).toHaveBeenCalledTimes(2);
    });

    it('cancels a pending request when the observer is removed', async () => {
      let requestSignal: AbortSignal | undefined;

      const request = vi
        .spyOn(apiClient, 'get')
        .mockImplementation((_url, config) => {
          requestSignal = config?.signal as AbortSignal | undefined;

          return new Promise<never>(() => {});
        });

      const { unmount } = renderHook(() => useProductionDraft(productionId), {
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

  describe('useCreateProductionDraft', () => {
    it('stores the confirmed draft in the correct cache', async () => {
      const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: draft
      });

      queryClient.setQueryData(
        productionDraftKeys.detail(anotherProductionId),
        anotherDraft
      );

      const { result } = renderHook(() => useCreateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync({
          productionId,
          input: createInput
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(result.current.data).toEqual(draft);

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, createInput);

      expect(
        queryClient.getQueryData(productionDraftKeys.detail(productionId))
      ).toEqual(draft);

      expect(
        queryClient.getQueryData(
          productionDraftKeys.detail(anotherProductionId)
        )
      ).toEqual(anotherDraft);
    });

    it('preserves a newer cached revision after a delayed creation response', async () => {
      queryClient.setQueryData(
        productionDraftKeys.detail(productionId),
        updatedDraft
      );

      vi.spyOn(apiClient, 'post').mockResolvedValue({
        data: draft
      });

      const { result } = renderHook(() => useCreateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync({
          productionId,
          input: createInput
        });
      });

      expect(
        queryClient.getQueryData(productionDraftKeys.detail(productionId))
      ).toEqual(updatedDraft);
    });

    it('preserves creation conflicts and invalidates the affected cache', async () => {
      const error = {
        response: {
          status: 409,
          data: {
            code: 'DRAFT_ALREADY_EXISTS'
          }
        }
      };

      const detailKey = productionDraftKeys.detail(productionId);

      queryClient.setQueryData(detailKey, draft);

      const request = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

      const { result } = renderHook(() => useCreateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            productionId,
            input: createInput
          })
        ).rejects.toBe(error);
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);
      expect(request).toHaveBeenCalledTimes(1);

      expect(queryClient.getQueryData(detailKey)).toEqual(draft);

      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    });
  });

  describe('useUpdateProductionDraft', () => {
    it('stores the confirmed revision after updating the draft', async () => {
      const detailKey = productionDraftKeys.detail(productionId);

      queryClient.setQueryData(detailKey, draft);

      queryClient.setQueryData(
        productionDraftKeys.detail(anotherProductionId),
        anotherDraft
      );

      const request = vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: updatedDraft
      });

      const { result } = renderHook(() => useUpdateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync({
          productionId,
          input: updateInput
        });
      });

      await waitFor(() => {
        expect(result.current.isSuccess).toBe(true);
      });

      expect(request).toHaveBeenCalledExactlyOnceWith(endpoint, updateInput);

      expect(result.current.data).toEqual(updatedDraft);

      expect(queryClient.getQueryData(detailKey)).toEqual(updatedDraft);

      expect(
        queryClient.getQueryData(
          productionDraftKeys.detail(anotherProductionId)
        )
      ).toEqual(anotherDraft);
    });

    it('does not replace a newer cached revision with an older response', async () => {
      const detailKey = productionDraftKeys.detail(productionId);

      queryClient.setQueryData(detailKey, newerDraft);

      vi.spyOn(apiClient, 'put').mockResolvedValue({
        data: updatedDraft
      });

      const { result } = renderHook(() => useUpdateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await result.current.mutateAsync({
          productionId,
          input: updateInput
        });
      });

      expect(queryClient.getQueryData(detailKey)).toEqual(newerDraft);
    });

    it.each([
      'DRAFT_REVISION_CONFLICT',
      'DRAFT_REVISION_EXHAUSTED',
      'PROJECT_ARCHIVED'
    ])(
      'preserves %s without replacing the cached draft or immediately refetching',
      async (code) => {
        const detailKey = productionDraftKeys.detail(productionId);

        const error = {
          response: {
            status: 409,
            data: {
              code
            }
          }
        };

        const getRequest = vi.spyOn(apiClient, 'get').mockResolvedValue({
          data: draft
        });

        const putRequest = vi.spyOn(apiClient, 'put').mockRejectedValue(error);

        const { result } = renderHook(
          () => ({
            query: useProductionDraft(productionId),
            update: useUpdateProductionDraft()
          }),
          {
            wrapper: Wrapper
          }
        );

        await waitFor(() => {
          expect(result.current.query.isSuccess).toBe(true);
        });

        await act(async () => {
          await expect(
            result.current.update.mutateAsync({
              productionId,
              input: updateInput
            })
          ).rejects.toBe(error);
        });

        await waitFor(() => {
          expect(result.current.update.isError).toBe(true);
        });

        expect(result.current.update.error).toBe(error);

        expect(queryClient.getQueryData(detailKey)).toEqual(draft);

        expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);

        expect(getRequest).toHaveBeenCalledTimes(1);
        expect(putRequest).toHaveBeenCalledTimes(1);
      }
    );

    it('does not automatically retry failed writes', async () => {
      const error = new Error('Connection failed');

      const detailKey = productionDraftKeys.detail(productionId);

      queryClient.setQueryData(detailKey, draft);

      const request = vi.spyOn(apiClient, 'put').mockRejectedValue(error);

      const { result } = renderHook(() => useUpdateProductionDraft(), {
        wrapper: Wrapper
      });

      await act(async () => {
        await expect(
          result.current.mutateAsync({
            productionId,
            input: updateInput
          })
        ).rejects.toBe(error);
      });

      await waitFor(() => {
        expect(result.current.isError).toBe(true);
      });

      expect(result.current.error).toBe(error);
      expect(request).toHaveBeenCalledTimes(1);

      expect(queryClient.getQueryData(detailKey)).toEqual(draft);

      expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(true);
    });
  });
});
