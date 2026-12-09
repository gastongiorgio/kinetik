import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from '@tanstack/react-query';

import type {
  CreateProductionDraftInput,
  ProductionDraft,
  UpdateProductionDraftInput
} from '@kinetik/contracts';

import {
  createProductionDraft,
  getProductionDraft,
  updateProductionDraft
} from '@/lib/api/production-drafts';

export const productionDraftKeys = {
  all: ['production-drafts'] as const,

  detail: (productionId: string | null) =>
    [
      ...productionDraftKeys.all,
      'detail',
      productionId?.toLowerCase() ?? null
    ] as const
};

export interface CreateProductionDraftVariables {
  productionId: string;
  input: CreateProductionDraftInput;
}

export interface UpdateProductionDraftVariables {
  productionId: string;
  input: UpdateProductionDraftInput;
}

async function synchronizeDraftCache(
  queryClient: QueryClient,
  draft: ProductionDraft
): Promise<void> {
  const detailKey = productionDraftKeys.detail(draft.productionId);

  await queryClient.cancelQueries({
    queryKey: detailKey,
    exact: true
  });

  queryClient.setQueryData<ProductionDraft>(detailKey, (current) => {
    if (current && current.revision > draft.revision) {
      return current;
    }

    return draft;
  });
}

async function invalidateDraftAfterFailure(
  queryClient: QueryClient,
  productionId: string
): Promise<void> {
  await queryClient.invalidateQueries({
    queryKey: productionDraftKeys.detail(productionId),
    exact: true,
    refetchType: 'none'
  });
}

export function useProductionDraft(productionId: string | null) {
  return useQuery({
    queryKey: productionDraftKeys.detail(productionId),

    queryFn: ({ signal }) => {
      if (productionId === null) {
        throw new Error('No production has been selected');
      }

      return getProductionDraft(productionId, signal);
    },

    enabled: productionId !== null,
    staleTime: 0,
    refetchOnMount: 'always',
    networkMode: 'always',
    retry: false
  });
}

export function useCreateProductionDraft() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productionId, input }: CreateProductionDraftVariables) =>
      createProductionDraft(productionId, input),

    networkMode: 'always',
    retry: false,

    onSuccess: async (draft) => {
      await synchronizeDraftCache(queryClient, draft);
    },

    onError: async (_error, variables) => {
      await invalidateDraftAfterFailure(queryClient, variables.productionId);
    }
  });
}

export function useUpdateProductionDraft() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ productionId, input }: UpdateProductionDraftVariables) =>
      updateProductionDraft(productionId, input),

    networkMode: 'always',
    retry: false,

    onSuccess: async (draft) => {
      await synchronizeDraftCache(queryClient, draft);
    },

    onError: async (_error, variables) => {
      await invalidateDraftAfterFailure(queryClient, variables.productionId);
    }
  });
}
