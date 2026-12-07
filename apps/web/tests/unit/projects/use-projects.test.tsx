import type { Project } from '@kinetik/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { act, cleanup, renderHook, waitFor } from '@testing-library/react';

import type { PropsWithChildren } from 'react';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  projectKeys,
  useCreateProject,
  useProject,
  useProjects
} from '@/features/projects/hooks/use-projects';

import { apiClient } from '@/lib/api/client';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto de prueba',
  description: null,
  niche: 'Educación',
  status: 'ACTIVE',
  createdAt: '2026-12-07T12:00:00.000Z',
  updatedAt: '2026-12-07T12:00:00.000Z'
};

describe('Project queries and mutations', () => {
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

  it('loads projects and exposes their query state', async () => {
    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [project]
    });

    const { result } = renderHook(() => useProjects(), { wrapper: Wrapper });

    expect(result.current.isPending).toBe(true);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual([project]);

    expect(request).toHaveBeenCalledWith(
      '/projects',
      expect.objectContaining({
        signal: expect.anything()
      })
    );
  });

  it('exposes query errors when the API is unavailable', async () => {
    const error = new Error('Connection failed');

    vi.spyOn(apiClient, 'get').mockRejectedValue(error);

    const { result } = renderHook(() => useProjects(), { wrapper: Wrapper });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);
  });

  it('loads an individual project', async () => {
    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: project
    });

    const { result } = renderHook(() => useProject(project.id), {
      wrapper: Wrapper
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(result.current.data).toEqual(project);

    expect(request).toHaveBeenCalledWith(
      `/projects/${project.id}`,
      expect.objectContaining({
        signal: expect.anything()
      })
    );
  });

  it('creates a project and refreshes the project list', async () => {
    const getRequest = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValueOnce({
        data: []
      })
      .mockResolvedValue({
        data: [project]
      });

    const postRequest = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: project
    });

    const { result } = renderHook(
      () => ({
        projects: useProjects(),
        creation: useCreateProject()
      }),
      { wrapper: Wrapper }
    );

    await waitFor(() => {
      expect(result.current.projects.isSuccess).toBe(true);
    });

    expect(result.current.projects.data).toEqual([]);

    await act(async () => {
      await result.current.creation.mutateAsync({
        name: project.name,
        niche: project.niche
      });
    });

    await waitFor(() => {
      expect(result.current.creation.isSuccess).toBe(true);

      expect(result.current.projects.data).toEqual([project]);
    });

    expect(postRequest).toHaveBeenCalledTimes(1);
    expect(getRequest).toHaveBeenCalledTimes(2);

    expect(queryClient.getQueryData(projectKeys.list())).toEqual([project]);
  });

  it('does not invalidate queries after a failed creation', async () => {
    const error = new Error('Creation failed');

    const request = vi.spyOn(apiClient, 'post').mockRejectedValue(error);

    const invalidation = vi.spyOn(queryClient, 'invalidateQueries');

    const { result } = renderHook(() => useCreateProject(), {
      wrapper: Wrapper
    });

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          name: project.name
        })
      ).rejects.toBe(error);
    });

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBe(error);
    expect(request).toHaveBeenCalledTimes(1);
    expect(invalidation).not.toHaveBeenCalled();
  });
});
