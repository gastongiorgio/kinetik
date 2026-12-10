import { useState } from 'react';

import type { MediaAsset, MediaType } from '@kinetik/contracts';

import { Film, Image as ImageIcon, Music } from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  mediaTypeLabels,
  resourceFieldClassName
} from '@/features/resources/resource-presentation';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

interface EditorResourcePanelProps {
  assets: readonly MediaAsset[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
}

type ResourceFilter = 'ALL' | MediaType;

const filters: {
  value: ResourceFilter;
  label: string;
}[] = [
  {
    value: 'ALL',
    label: 'Todos'
  },
  {
    value: 'IMAGE',
    label: 'Imágenes'
  },
  {
    value: 'VIDEO',
    label: 'Videos'
  },
  {
    value: 'AUDIO',
    label: 'Audios'
  }
];

const resourceIcons = {
  IMAGE: ImageIcon,
  VIDEO: Film,
  AUDIO: Music
};

const scopeLabels = {
  GLOBAL: 'Global',
  PROJECT: 'Proyecto',
  PRODUCTION: 'Producción'
};

function ResourceItem({ asset }: { asset: MediaAsset }) {
  const [previewFailed, setPreviewFailed] = useState(false);

  const mediaType = asset.file.metadata.mediaType;

  const Icon = resourceIcons[mediaType];

  const available = asset.file.availability === 'AVAILABLE';

  return (
    <li className="min-w-0 overflow-hidden rounded-lg border bg-field-surface">
      <div className="flex aspect-4/3 items-center justify-center overflow-hidden bg-canvas">
        {available && mediaType === 'IMAGE' && !previewFailed ? (
          <img
            src={getMediaAssetContentUrl(asset.id)}
            alt=""
            loading="lazy"
            onError={() => setPreviewFailed(true)}
            className="size-full object-contain"
          />
        ) : (
          <Icon aria-hidden="true" className="size-7 text-muted-foreground" />
        )}
      </div>

      <div className="space-y-1 p-2">
        <p title={asset.name} className="truncate text-xs font-medium">
          {asset.name}
        </p>

        <p className="text-[11px] text-muted-foreground">
          {mediaTypeLabels[mediaType]}
          {' · '}
          {scopeLabels[asset.scope.type]}
        </p>

        {!available && <p className="text-xs text-warning">No disponible</p>}
      </div>
    </li>
  );
}

export function EditorResourcePanel({
  assets,
  loading,
  failed,
  onRetry
}: EditorResourcePanelProps) {
  const [filter, setFilter] = useState<ResourceFilter>('ALL');

  const [search, setSearch] = useState('');

  const normalizedSearch = search.trim().toLowerCase();

  const filteredAssets = assets.filter((asset) => {
    const matchesType =
      filter === 'ALL' || asset.file.metadata.mediaType === filter;

    const matchesSearch =
      asset.name.toLowerCase().includes(normalizedSearch) ||
      asset.file.originalFileName.toLowerCase().includes(normalizedSearch);

    return matchesType && matchesSearch;
  });

  return (
    <section
      aria-label="Recursos del editor"
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-r desktop:bg-transparent"
    >
      <header className="shrink-0 px-3 py-2">
        <h2 className="text-[0.8125rem] font-semibold">Recursos</h2>
      </header>

      <div className="space-y-3 p-3 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:overscroll-contain desktop:px-2.5 desktop:pt-1 desktop:pb-2.5">
        <label className="block space-y-1">
          <span className="text-xs text-muted-foreground">Buscar recursos</span>

          <input
            type="search"
            value={search}
            maxLength={120}
            placeholder="Nombre o archivo"
            className={resourceFieldClassName}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <div className="flex flex-wrap gap-1">
          {filters.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="xs"
              variant={filter === item.value ? 'default' : 'outline'}
              aria-pressed={filter === item.value}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {failed ? (
          <div className="space-y-2">
            <p role="alert" className="text-xs text-destructive">
              No se pudieron actualizar los recursos.
            </p>

            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={onRetry}
            >
              Reintentar recursos
            </Button>
          </div>
        ) : null}

        {loading && assets.length === 0 ? (
          <p role="status" className="text-xs text-muted-foreground">
            Cargando recursos...
          </p>
        ) : filteredAssets.length === 0 ? (
          !failed && (
            <p className="text-xs text-muted-foreground">
              No hay recursos para mostrar.
            </p>
          )
        ) : (
          <ul
            aria-label="Recursos disponibles"
            className="grid max-h-112 grid-cols-2 gap-2 overflow-y-auto desktop:max-h-none desktop:overflow-visible"
          >
            {filteredAssets.map((asset) => (
              <ResourceItem key={asset.id} asset={asset} />
            ))}
          </ul>
        )}

        <p className="border-t pt-3 text-xs leading-relaxed text-muted-foreground">
          Recursos globales, del proyecto y exclusivos de esta producción.
        </p>
      </div>
    </section>
  );
}
