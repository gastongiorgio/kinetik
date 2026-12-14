import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient
} from '@tanstack/react-query';

import type {
  Production,
  ProductionQuery,
  UpdateProductionInput
} from '@kinetik/contracts';

import {
  createProduction,
  getProduction,
  getProductions,
  renameProduction
} from '@/lib/api/productions';

export const productionKeys = {
  all: ['productions'] as const,

  lists: () => [...productionKeys.all, 'list'] as const,

  list: (query: ProductionQuery = {}) =>
    [...productionKeys.lists(), { projectId: query.projectId }] as const,

  detail: (id: string) => [...productionKeys.all, 'detail', id] as const
};

interface RenameProductionVariables {
  id: string;
  input: UpdateProductionInput;
}

async function synchronizeProductionCache(
  queryClient: QueryClient,
  production: Production
): Promise<void> {
  const detailKey = productionKeys.detail(production.id);

  await queryClient.cancelQueries({
    queryKey: detailKey,
    exact: true
  });

  queryClient.setQueryData(detailKey, production);

  await queryClient.invalidateQueries({
    queryKey: productionKeys.lists()
  });
}

export function useProductions(query: ProductionQuery = {}, enabled = true) {
  return useQuery({
    queryKey: productionKeys.list(query),
    queryFn: ({ signal }) => getProductions(query, signal),
    enabled,
    networkMode: 'always',
    retry: false
  });
}

export function useProduction(id: string) {
  return useQuery({
    queryKey: productionKeys.detail(id),
    queryFn: ({ signal }) => getProduction(id, signal),
    networkMode: 'always',
    retry: false
  });
}

export function useCreateProduction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProduction,
    networkMode: 'always',
    retry: false,

    onSuccess: async (production) => {
      await synchronizeProductionCache(queryClient, production);
    }
  });
}

export function useRenameProduction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, input }: RenameProductionVariables) =>
      renameProduction(id, input),

    networkMode: 'always',
    retry: false,

    onSuccess: async (production) => {
      await synchronizeProductionCache(queryClient, production);
    }
  });
}

export function useCheckExistingProductions() {
  const queryClient = useQueryClient();

  return async (projectId: string): Promise<Production[]> => {
    const query = { projectId };
    const queryKey = productionKeys.list(query);

    await queryClient.cancelQueries({
      queryKey,
      exact: true
    });

    const items = await getProductions(query);

    await queryClient.invalidateQueries({
      queryKey: productionKeys.lists(),
      refetchType: 'none'
    });

    queryClient.setQueryData(queryKey, items);

    return items;
  };
}
