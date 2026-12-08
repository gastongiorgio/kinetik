import { projectSchema } from '@kinetik/contracts';

const SELECTED_PROJECT_STORAGE_KEY = 'kinetik.selectedProjectId';

export function readSelectedProjectId(): string | null {
  try {
    const storedId = localStorage.getItem(SELECTED_PROJECT_STORAGE_KEY);

    const result = projectSchema.shape.id.safeParse(storedId);

    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function persistSelectedProjectId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(SELECTED_PROJECT_STORAGE_KEY, id);
    } else {
      localStorage.removeItem(SELECTED_PROJECT_STORAGE_KEY);
    }
  } catch {
    // La selección puede mantenerse en memoria.
  }
}
