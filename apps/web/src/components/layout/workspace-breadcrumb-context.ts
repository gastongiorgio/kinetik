import {
  createContext,
  useContext,
  useEffect,
  type Dispatch,
  type SetStateAction
} from 'react';

export interface WorkspaceBreadcrumbState {
  module: 'projects' | 'productions';
  projectId: string;
  projectName: string;
  creating: boolean;
}

export const WorkspaceBreadcrumbContext = createContext<Dispatch<
  SetStateAction<WorkspaceBreadcrumbState | null>
> | null>(null);

export function useWorkspaceBreadcrumb(
  module: WorkspaceBreadcrumbState['module'],
  projectId: string | undefined,
  projectName: string | undefined,
  creating = false
): void {
  const setBreadcrumb = useContext(WorkspaceBreadcrumbContext);

  useEffect(() => {
    if (!setBreadcrumb || !projectId || !projectName) {
      return;
    }

    const breadcrumb: WorkspaceBreadcrumbState = {
      module,
      projectId,
      projectName,
      creating
    };

    setBreadcrumb(breadcrumb);

    return () => {
      setBreadcrumb((current) => (current === breadcrumb ? null : current));
    };
  }, [setBreadcrumb, module, projectId, projectName, creating]);
}
