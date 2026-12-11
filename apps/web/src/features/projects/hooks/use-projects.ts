import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createProject, getProject, getProjects } from '@/lib/api/projects';

export const projectKeys = {
  all: ['projects'] as const,

  list: () => [...projectKeys.all, 'list'] as const,

  detail: (id: string) => [...projectKeys.all, 'detail', id] as const
};

export function useProjects() {
  return useQuery({
    queryKey: projectKeys.list(),
    queryFn: ({ signal }) => getProjects(signal),
    networkMode: 'always',
    retry: false
  });
}

export function useProject(id: string, enabled = true) {
  return useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: ({ signal }) => getProject(id, signal),
    enabled,
    networkMode: 'always',
    retry: false
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProject,
    networkMode: 'always',
    retry: false,

    onSuccess: async (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project);

      await queryClient.invalidateQueries({
        queryKey: projectKeys.list()
      });
    }
  });
}
