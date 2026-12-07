import type { Project } from '@kinetik/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiClient } from '@/lib/api/client';

import { createProject, getProject, getProjects } from '@/lib/api/projects';

const project: Project = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  name: 'Proyecto de demostración',
  description: null,
  niche: 'Educación',
  status: 'ACTIVE',
  createdAt: '2026-12-07T12:00:00.000Z',
  updatedAt: '2026-12-07T12:00:00.000Z'
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Projects API', () => {
  it('retrieves and validates the project list', async () => {
    const signal = new AbortController().signal;

    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [project]
    });

    expect(await getProjects(signal)).toEqual([project]);

    expect(request).toHaveBeenCalledWith('/projects', { signal });
  });

  it('accepts an empty project list', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: []
    });

    expect(await getProjects()).toEqual([]);
  });

  it('rejects invalid project lists', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: [
        {
          ...project,
          status: 'INVALID'
        }
      ]
    });

    await expect(getProjects()).rejects.toThrow();
  });

  it('retrieves an individual project', async () => {
    const signal = new AbortController().signal;

    const request = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: project
    });

    expect(await getProject(project.id, signal)).toEqual(project);

    expect(request).toHaveBeenCalledWith(`/projects/${project.id}`, { signal });
  });

  it('rejects invalid identifiers before sending a request', async () => {
    const request = vi.spyOn(apiClient, 'get');

    await expect(getProject('invalid-id')).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('validates and normalizes project creation data', async () => {
    const request = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: project
    });

    const result = await createProject({
      name: ' Proyecto de demostración ',
      description: null,
      niche: ' Educación '
    });

    expect(result).toEqual(project);

    expect(request).toHaveBeenCalledWith('/projects', {
      name: 'Proyecto de demostración',
      description: null,
      niche: 'Educación'
    });
  });

  it('rejects invalid creation data before sending a request', async () => {
    const request = vi.spyOn(apiClient, 'post');

    await expect(
      createProject({
        name: '   '
      })
    ).rejects.toThrow();

    expect(request).not.toHaveBeenCalled();
  });

  it('rejects invalid project creation responses', async () => {
    vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        ...project,
        id: 'invalid-id'
      }
    });

    await expect(
      createProject({
        name: project.name
      })
    ).rejects.toThrow();
  });

  it('propagates communication failures', async () => {
    const error = new Error('Connection failed');

    vi.spyOn(apiClient, 'get').mockRejectedValue(error);

    await expect(getProjects()).rejects.toBe(error);
  });
});
