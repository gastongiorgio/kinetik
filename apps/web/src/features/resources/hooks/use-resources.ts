import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from '@tanstack/react-query';

import type {
  ImportMediaAssetInput,
  MediaAsset,
  MediaAssetQuery,
  MediaAssetDeletionConfirmation,
  AddProductionResourcesInput,
  ProductionResourceSelection
} from '@kinetik/contracts';

import {
  getMediaImportCapabilities,
  getMediaAssets,
  getMediaAsset,
  importMediaAsset,
  getMediaAssetDeletionImpact,
  deleteMediaAsset,
  getProductionResources,
  addProductionResources,
  removeProductionResource,
  type ImportMediaAssetOptions
} from '@/lib/api/resources';

export const resourceKeys = {
  all: ['resources'] as const,

  capabilities: () => [...resourceKeys.all, 'capabilities'] as const,

  workspaceSelections: () =>
    [...resourceKeys.all, 'workspace-selection'] as const,

  workspaceSelection: (productionId: string) =>
    [
      ...resourceKeys.workspaceSelections(),
      productionId.toLowerCase()
    ] as const,

  lists: () => [...resourceKeys.all, 'list'] as const,

  deletionMutation: () => [...resourceKeys.all, 'delete'] as const,

  list: (query: MediaAssetQuery = {}) =>
    [
      ...resourceKeys.lists(),
      {
        projectId: query.projectId,
        productionId: query.productionId,
        mediaType: query.mediaType,
        search: query.search
      }
    ] as const,

  detail: (id: string | null) =>
    [...resourceKeys.all, 'detail', id?.toLowerCase() ?? null] as const,

  deletionImpact: (id: string | null) =>
    [...resourceKeys.all, 'deletion-impact', id?.toLowerCase() ?? null] as const
};

export interface ImportMediaAssetVariables {
  input: ImportMediaAssetInput;
  file: File;
  options?: ImportMediaAssetOptions;
}

export interface DeleteMediaAssetVariables {
  id: string;
  confirmation: MediaAssetDeletionConfirmation;
}

async function synchronizeResourceCache(
  queryClient: QueryClient,
  asset: MediaAsset
): Promise<void> {
  const detailKey = resourceKeys.detail(asset.id);

  const impactKey = resourceKeys.deletionImpact(asset.id);

  await Promise.all([
    queryClient.cancelQueries({
      queryKey: detailKey,
      exact: true
    }),

    queryClient.cancelQueries({
      queryKey: impactKey,
      exact: true
    })
  ]);

  queryClient.setQueryData(detailKey, asset);

  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: resourceKeys.lists()
    }),

    queryClient.invalidateQueries({
      queryKey: impactKey,
      exact: true,
      refetchType: 'none'
    })
  ]);
}

async function refreshAfterFailedDeletion(
  queryClient: QueryClient,
  id: string
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: resourceKeys.detail(id),
      exact: true
    }),

    queryClient.invalidateQueries({
      queryKey: resourceKeys.lists()
    }),

    queryClient.invalidateQueries({
      queryKey: resourceKeys.deletionImpact(id),
      exact: true
    })
  ]);
}

export function useMediaImportCapabilities() {
  return useQuery({
    queryKey: resourceKeys.capabilities(),
    queryFn: ({ signal }) => getMediaImportCapabilities(signal),
    staleTime: 0,
    refetchOnMount: 'always',
    networkMode: 'always',
    retry: false
  });
}

export function useMediaAssets(query: MediaAssetQuery = {}) {
  return useQuery({
    queryKey: resourceKeys.list(query),

    queryFn: ({ signal }) => getMediaAssets(query, signal),

    networkMode: 'always',
    retry: false
  });
}

export function useMediaAsset(id: string | null) {
  return useQuery({
    queryKey: resourceKeys.detail(id),

    queryFn: ({ signal }) => {
      if (id === null) {
        throw new Error('No media asset has been selected');
      }

      return getMediaAsset(id, signal);
    },

    enabled: id !== null,
    networkMode: 'always',
    retry: false
  });
}

export function useMediaAssetDeletionImpact(id: string | null) {
  return useQuery({
    queryKey: resourceKeys.deletionImpact(id),

    queryFn: ({ signal }) => {
      if (id === null) {
        throw new Error('No media asset has been selected');
      }

      return getMediaAssetDeletionImpact(id, signal);
    },

    enabled: id !== null,
    staleTime: 0,
    refetchOnMount: 'always',
    networkMode: 'always',
    retry: false
  });
}

export function useImportMediaAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ input, file, options }: ImportMediaAssetVariables) =>
      importMediaAsset(input, file, options),

    networkMode: 'always',
    retry: false,

    onSuccess: async (asset) => {
      await synchronizeResourceCache(queryClient, asset);
    },

    onError: async () => {
      await queryClient.invalidateQueries({
        queryKey: resourceKeys.lists()
      });
    }
  });
}

export function useDeleteMediaAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: resourceKeys.deletionMutation(),

    mutationFn: ({ id, confirmation }: DeleteMediaAssetVariables) =>
      deleteMediaAsset(id, confirmation),

    networkMode: 'always',
    retry: false,

    onSuccess: async (asset) => {
      await Promise.all([
        synchronizeResourceCache(queryClient, asset),
        queryClient.invalidateQueries({
          queryKey: resourceKeys.workspaceSelections()
        })
      ]);
    },

    onError: async (_error, variables) => {
      await Promise.all([
        refreshAfterFailedDeletion(queryClient, variables.id),
        queryClient.invalidateQueries({
          queryKey: resourceKeys.workspaceSelections()
        })
      ]);
    }
  });
}

export function useProductionResources(productionId: string) {
  return useQuery({
    queryKey: resourceKeys.workspaceSelection(productionId),

    queryFn: ({ signal }) => getProductionResources(productionId, signal),

    networkMode: 'always',
    retry: false
  });
}

async function synchronizeWorkspaceSelection(
  queryClient: QueryClient,
  productionId: string,
  selection: ProductionResourceSelection
): Promise<void> {
  const key = resourceKeys.workspaceSelection(productionId);

  await queryClient.cancelQueries({
    queryKey: key,
    exact: true
  });

  queryClient.setQueryData(key, selection);
}

export function useAddProductionResources(productionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: AddProductionResourcesInput) =>
      addProductionResources(productionId, input),

    networkMode: 'always',
    retry: false,

    onSuccess: (selection) =>
      synchronizeWorkspaceSelection(queryClient, productionId, selection),

    onError: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: resourceKeys.workspaceSelection(productionId),
          exact: true
        }),
        queryClient.invalidateQueries({
          queryKey: resourceKeys.lists()
        })
      ]);
    }
  });
}

export function useRemoveProductionResource(productionId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (assetId: string) =>
      removeProductionResource(productionId, assetId),

    networkMode: 'always',
    retry: false,

    onSuccess: (selection) =>
      synchronizeWorkspaceSelection(queryClient, productionId, selection),

    onError: () =>
      queryClient.invalidateQueries({
        queryKey: resourceKeys.workspaceSelection(productionId),
        exact: true
      })
  });
}
