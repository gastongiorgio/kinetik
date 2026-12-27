import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { createElement, type PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@/lib/api/client';
import { resourceKeys } from '@/features/resources/hooks/use-resources';
import {
  narrationKeys,
  useNarrationVoices,
  useNarrationResults,
  useNarrationResult,
  useNarrationOperation,
  useStartNarrationOperation,
  useCancelNarrationOperation
} from '@/features/productions/hooks/use-narration';

const productionId = 'abcde000-e29b-41d4-a716-446655440001';
const other = 'abcde000-e29b-41d4-a716-446655440002';
const operationId = 'abcde000-e29b-41d4-a716-446655440003';
const resultId = 'abcde000-e29b-41d4-a716-446655440004';
const createdAt = '2026-12-24T12:00:00.000Z';
const pending = {
  id: operationId,
  productionId,
  createdAt,
  kind: 'SPEECH_SYNTHESIS',
  status: 'PENDING'
};
const started = { ...pending, startedAt: createdAt };
const running = { ...started, status: 'RUNNING', stage: 'SYNTHESIZING' };
const cancelling = { ...started, status: 'CANCELLING' };
const done = {
  ...started,
  finishedAt: createdAt,
  status: 'SUCCEEDED',
  resultId,
  reused: false
};
const cancelled = { ...started, finishedAt: createdAt, status: 'CANCELLED' };
const failed = {
  ...cancelled,
  status: 'FAILED',
  error: { code: 'TIMEOUT', message: 'Tiempo agotado', retryable: true }
};
const operationKey = narrationKeys.operation(productionId, operationId);
const voice = {
  id: 'sample',
  version: 1,
  locale: 'es-419',
  name: 'Sample',
  gender: 'FEMALE'
};
const input = {
  productionId,
  kind: 'SPEECH_SYNTHESIS' as const,
  input: {
    text: 'Hola',
    purpose: 'PRIVATE_EVALUATION' as const,
    voiceProfile: { id: voice.id, version: 1 }
  }
};
const variables = { productionId, operationId };
describe('Narration hooks', () => {
  let client: QueryClient;
  function wrapper({ children }: PropsWithChildren) {
    return createElement(QueryClientProvider, { client }, children);
  }
  beforeEach(() => {
    client = new QueryClient({
      defaultOptions: {
        queries: { gcTime: Infinity },
        mutations: { gcTime: Infinity }
      }
    });
  });
  afterEach(() => {
    cleanup();
    client.clear();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it('normalizes identifiers and isolates productions, purposes and filters', () => {
    expect(operationKey).toEqual(
      narrationKeys.operation(
        productionId.toUpperCase(),
        operationId.toUpperCase()
      )
    );
    expect(operationKey).not.toEqual(
      narrationKeys.operation(other, operationId)
    );
    expect(narrationKeys.result(productionId, resultId)).not.toEqual(
      narrationKeys.result(other, resultId)
    );
    expect(narrationKeys.results(productionId)).not.toEqual(
      narrationKeys.results(productionId, 'SUBTITLE_GENERATION')
    );
    expect(narrationKeys.voices('COMMERCIAL')).not.toEqual(
      narrationKeys.voices('PRIVATE_EVALUATION')
    );
  });
  it('does not request data without a selection', () => {
    const get = vi.spyOn(apiClient, 'get');
    renderHook(
      () => {
        useNarrationResults(null);
        useNarrationOperation(productionId, null);
        useNarrationResult(null, resultId);
        useNarrationResult(productionId, null);
      },
      { wrapper }
    );
    expect(get).not.toHaveBeenCalled();
  });
  it('never displays private voices as commercial options', async () => {
    vi.spyOn(apiClient, 'get')
      .mockResolvedValueOnce({ data: [voice] })
      .mockResolvedValueOnce({ data: [] });
    const { result, rerender } = renderHook(
      (commercial: boolean) =>
        useNarrationVoices(commercial ? 'COMMERCIAL' : 'PRIVATE_EVALUATION'),
      { wrapper, initialProps: false }
    );
    await waitFor(() => expect(result.current.data).toEqual([voice]));
    rerender(true);
    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data).toEqual([]));
  });
  it('fetches filtered history and forwards the abort signal', async () => {
    const get = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: [] });
    const { result } = renderHook(
      () => useNarrationResults(productionId, 'SPEECH_SYNTHESIS'),
      { wrapper }
    );
    await waitFor(() => expect(result.current.data).toEqual([]));
    expect(get).toHaveBeenCalledExactlyOnceWith(
      '/productions/' + productionId + '/narration/results',
      { params: { kind: 'SPEECH_SYNTHESIS' }, signal: expect.anything() }
    );
  });
  it('does not store incomplete result details', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { id: resultId, productionId }
    });
    const { result } = renderHook(
      () => useNarrationResult(productionId, resultId),
      { wrapper }
    );
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(
      client.getQueryData(narrationKeys.result(productionId, resultId))
    ).toBeUndefined();
  });
  it('seeds the status cache on start', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: pending });
    const { result } = renderHook(() => useStartNarrationOperation(), {
      wrapper
    });
    await act(async () => {
      await result.current.mutateAsync(input);
    });
    expect(client.getQueryData(operationKey)).toEqual(pending);
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('forwards an explicit reuse request and records its operation', async () => {
    const post = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: pending });

    const { result } = renderHook(() => useStartNarrationOperation(), {
      wrapper
    });

    await act(async () => {
      await result.current.mutateAsync({
        ...input,
        reuseResultId: resultId
      });
    });

    expect(post).toHaveBeenCalledExactlyOnceWith(
      '/productions/' + productionId + '/narration/operations',
      {
        kind: input.kind,
        input: input.input,
        reuseResultId: resultId
      }
    );
    expect(client.getQueryData(operationKey)).toEqual(pending);
  });

  it('does not invalidate resource lists after successful speech reuse', async () => {
    const history = narrationKeys.results(productionId);
    const resources = resourceKeys.list();
    client.setQueryData(history, []);
    client.setQueryData(resources, []);

    const reused = { ...done, reused: true };

    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: reused });

    const { result } = renderHook(
      () => useNarrationOperation(productionId, operationId),
      { wrapper }
    );

    await waitFor(() => expect(result.current.data).toEqual(reused));

    expect(client.getQueryState(history)?.isInvalidated).toBe(true);
    expect(client.getQueryState(resources)?.isInvalidated).toBe(false);
  });

  it('does not retry a busy operation', async () => {
    const error = new Error('NARRATION_BUSY');
    const post = vi.spyOn(apiClient, 'post').mockRejectedValue(error);
    const { result } = renderHook(() => useStartNarrationOperation(), {
      wrapper
    });
    await act(async () => {
      await expect(result.current.mutateAsync(input)).rejects.toBe(error);
    });
    expect(post).toHaveBeenCalledTimes(1);
  });
  it.each([done, cancelled, failed])(
    'polls active states until $status and stops',
    async (terminal) => {
      vi.useFakeTimers();
      const get = vi
        .spyOn(apiClient, 'get')
        .mockResolvedValueOnce({ data: pending })
        .mockResolvedValueOnce({ data: running })
        .mockResolvedValueOnce({ data: cancelling })
        .mockResolvedValue({ data: terminal });
      renderHook(() => useNarrationOperation(productionId, operationId), {
        wrapper
      });
      for (const expected of [pending, running, cancelling, terminal]) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(expected === pending ? 10 : 1000);
        });
        expect(client.getQueryData(operationKey)).toEqual(expected);
      }
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
      expect(get).toHaveBeenCalledTimes(4);
    }
  );
  it.each(['SPEECH_SYNTHESIS', 'SUBTITLE_GENERATION'] as const)(
    'refreshes the appropriate lists after %s',
    async (kind) => {
      const history = narrationKeys.results(productionId, kind);
      const all = narrationKeys.results(productionId);
      const unrelated = narrationKeys.results(other);
      const resources = resourceKeys.list();
      for (const key of [history, all, unrelated, resources])
        client.setQueryData(key, []);
      vi.spyOn(apiClient, 'get').mockResolvedValue({ data: { ...done, kind } });
      const { result } = renderHook(
        () => useNarrationOperation(productionId, operationId),
        { wrapper }
      );
      await waitFor(() =>
        expect(result.current.data?.status).toBe('SUCCEEDED')
      );
      expect(client.getQueryState(history)?.isInvalidated).toBe(true);
      expect(client.getQueryState(all)?.isInvalidated).toBe(true);
      expect(client.getQueryState(unrelated)?.isInvalidated).toBe(false);
      expect(client.getQueryState(resources)?.isInvalidated).toBe(
        kind === 'SPEECH_SYNTHESIS'
      );
    }
  );
  it('keeps a completed operation when a cancellation response is late', async () => {
    client.setQueryData(operationKey, done);
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data: cancelling });
    const { result } = renderHook(() => useCancelNarrationOperation(), {
      wrapper
    });
    await act(async () => {
      await result.current.mutateAsync(variables);
    });
    expect(client.getQueryData(operationKey)).toEqual(done);
  });
  it('aborts an older poll when cancellation is requested', async () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockImplementation(() => new Promise(() => {}));
    vi.spyOn(apiClient, 'post').mockResolvedValue({ data: cancelling });
    const { result } = renderHook(
      () => {
        useNarrationOperation(productionId, operationId);
        return useCancelNarrationOperation();
      },
      { wrapper }
    );
    await act(async () => {
      await result.current.mutateAsync(variables);
    });
    expect(get.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(client.getQueryData(operationKey)).toEqual(cancelling);
  });
  it('unsubscribes without requesting cancellation', () => {
    const get = vi
      .spyOn(apiClient, 'get')
      .mockImplementation(() => new Promise(() => {}));
    const post = vi.spyOn(apiClient, 'post');
    const { unmount } = renderHook(
      () => useNarrationOperation(productionId, operationId),
      { wrapper }
    );
    unmount();
    expect(get.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(post).not.toHaveBeenCalled();
  });
});
