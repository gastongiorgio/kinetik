import {
  useQuery,
  useMutation,
  useQueryClient,
  type QueryClient
} from '@tanstack/react-query';
import type {
  NarrationOperation,
  NarrationOperationKind,
  NarrationOperationRequestInput,
  VoiceUsePurpose
} from '@kinetik/contracts';
import {
  getNarrationVoices,
  getNarrationResults,
  getNarrationResult,
  startNarrationOperation,
  getNarrationOperation,
  cancelNarrationOperation
} from '@/lib/api/narration';
import { resourceKeys } from '@/features/resources/hooks/use-resources';

const localOptions = { networkMode: 'always', retry: false } as const;
const normalize = (id: string | null) => id?.toLowerCase() ?? null;
export const narrationKeys = {
  voices: (purpose: VoiceUsePurpose) =>
    ['narration', 'voices', purpose] as const,
  history: (productionId: string | null) =>
    ['narration', normalize(productionId), 'history'] as const,
  results: (productionId: string | null, kind?: NarrationOperationKind) =>
    [...narrationKeys.history(productionId), kind ?? null] as const,
  result: (productionId: string | null, id: string | null) =>
    ['narration', normalize(productionId), 'result', normalize(id)] as const,
  operation: (productionId: string | null, id: string | null) =>
    ['narration', normalize(productionId), 'operation', normalize(id)] as const
};

function finished(state?: NarrationOperation) {
  return (
    state?.status === 'SUCCEEDED' ||
    state?.status === 'FAILED' ||
    state?.status === 'CANCELLED'
  );
}

function refreshResults(client: QueryClient, state: NarrationOperation) {
  if (state.status !== 'SUCCEEDED') return;
  void client.invalidateQueries({
    queryKey: narrationKeys.history(state.productionId)
  });
  if (state.kind === 'SPEECH_SYNTHESIS' && !state.reused) {
    void client.invalidateQueries({ queryKey: resourceKeys.lists() });
  }
}

async function recordOperation(client: QueryClient, state: NarrationOperation) {
  const key = narrationKeys.operation(state.productionId, state.id);
  // Evitar que una consulta anterior sobrescriba una cancelación o un resultado final.
  await client.cancelQueries({ queryKey: key, exact: true });
  const current = client.getQueryData<NarrationOperation>(key);
  if (finished(current)) return;
  client.setQueryData(key, state);
  refreshResults(client, state);
}

export function useNarrationVoices(purpose: VoiceUsePurpose) {
  return useQuery({
    ...localOptions,
    queryKey: narrationKeys.voices(purpose),
    queryFn: ({ signal }) => getNarrationVoices(purpose, signal)
  });
}

export function useNarrationResults(
  productionId: string | null,
  kind?: NarrationOperationKind
) {
  return useQuery({
    ...localOptions,
    queryKey: narrationKeys.results(productionId, kind),
    enabled: productionId !== null,
    queryFn: ({ signal }) => {
      if (productionId === null) throw new Error('Missing production');
      return getNarrationResults(productionId, kind, signal);
    }
  });
}

export function useNarrationResult(
  productionId: string | null,
  id: string | null
) {
  return useQuery({
    ...localOptions,
    queryKey: narrationKeys.result(productionId, id),
    enabled: productionId !== null && id !== null,
    queryFn: ({ signal }) => {
      if (productionId === null || id === null)
        throw new Error('Missing narration result');
      return getNarrationResult(productionId, id, signal);
    }
  });
}

export function useNarrationOperation(
  productionId: string | null,
  id: string | null
) {
  const client = useQueryClient();
  return useQuery<NarrationOperation>({
    ...localOptions,
    queryKey: narrationKeys.operation(productionId, id),
    enabled: (query) =>
      productionId !== null && id !== null && !finished(query.state.data),
    refetchInterval: (query) =>
      query.state.status === 'error' || finished(query.state.data)
        ? false
        : 1000,
    queryFn: async ({ signal }) => {
      if (productionId === null || id === null)
        throw new Error('Missing narration operation');
      const state = await getNarrationOperation(productionId, id, signal);
      if (!signal.aborted) refreshResults(client, state);
      return state;
    }
  });
}

export function useStartNarrationOperation() {
  const client = useQueryClient();
  return useMutation({
    ...localOptions,
    mutationFn: (request: NarrationOperationRequestInput) =>
      startNarrationOperation(request),
    onSuccess: (state) => recordOperation(client, state)
  });
}

export function useCancelNarrationOperation() {
  const client = useQueryClient();
  return useMutation({
    ...localOptions,
    mutationFn: ({
      productionId,
      operationId
    }: {
      productionId: string;
      operationId: string;
    }) => cancelNarrationOperation(productionId, operationId),
    onSuccess: (state) => recordOperation(client, state)
  });
}
