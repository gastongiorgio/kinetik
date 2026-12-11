import type { Production } from '@kinetik/contracts';

export type ProductionTypeFilter = '' | Production['contentType'];

export const productionSortOptions = [
  { value: 'recent', label: 'Más recientes' },
  { value: 'oldest', label: 'Más antiguos' },
  { value: 'updated', label: 'Última modificación' },
  { value: 'name-asc', label: 'Nombre: A-Z' },
  { value: 'name-desc', label: 'Nombre: Z-A' }
] as const;

export type ProductionSort = (typeof productionSortOptions)[number]['value'];

export interface ProductionCatalogFilters {
  search: string;
  contentType: ProductionTypeFilter;
  sort: ProductionSort;
}

export const initialProductionCatalogFilters: ProductionCatalogFilters = {
  search: '',
  contentType: '',
  sort: 'recent'
};

const nameCollator = new Intl.Collator('es-AR', {
  sensitivity: 'base',
  numeric: true
});

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('es-AR')
    .trim();
}

export function hasProductionFilters(
  filters: ProductionCatalogFilters
): boolean {
  return filters.search !== '' || filters.contentType !== '';
}

export function filterAndSortProductions(
  productions: readonly Production[],
  filters: ProductionCatalogFilters
): Production[] {
  const search = normalizeSearch(filters.search);

  const results = productions.filter((production) => {
    const matchesName =
      !search || normalizeSearch(production.name).includes(search);

    const matchesType =
      !filters.contentType || production.contentType === filters.contentType;

    return matchesName && matchesType;
  });

  return results.sort((first, second) => {
    switch (filters.sort) {
      case 'oldest':
        return Date.parse(first.createdAt) - Date.parse(second.createdAt);

      case 'updated':
        return Date.parse(second.updatedAt) - Date.parse(first.updatedAt);

      case 'name-asc':
        return nameCollator.compare(first.name, second.name);

      case 'name-desc':
        return nameCollator.compare(second.name, first.name);

      case 'recent':
        return Date.parse(second.createdAt) - Date.parse(first.createdAt);
    }
  });
}
