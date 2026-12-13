import { useState } from 'react';

import type { MediaAsset, MediaType } from '@kinetik/contracts';

import { Film, Image as ImageIcon, Music, Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

import {
  mediaTypeLabels,
  resourceFieldClassName
} from '@/features/resources/resource-presentation';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

import { EDITOR_MEDIA_DRAG_TYPE } from './editor-media-drag';

interface EditorResourcePanelProps {
  assets: readonly MediaAsset[];
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  getInsertionBlockReason: (asset: MediaAsset) => string | null;
  onInsertAsset: (assetId: string) => void;
  onStartMediaDrag: (assetId: string) => void;
  onEndMediaDrag: () => void;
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

function ResourceItem({
  asset,
  blockReason,
  onInsert,
  onStartDrag,
  onEndDrag
}: {
  asset: MediaAsset;
  blockReason: string | null;
  onInsert: () => void;
  onStartDrag: () => void;
  onEndDrag: () => void;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);

  const mediaType = asset.file.metadata.mediaType;
  const Icon = resourceIcons[mediaType];
  const available = asset.file.availability === 'AVAILABLE';
  const canInsert = blockReason === null;

  return (
    <li className="min-w-0 overflow-hidden rounded-lg border bg-field-surface">
      <button
        type="button"
        disabled={!canInsert}
        draggable={canInsert}
        onDragStart={(event) => {
          if (!canInsert) {
            event.preventDefault();
            return;
          }

          event.dataTransfer.effectAllowed = 'copy';
          event.dataTransfer.setData(EDITOR_MEDIA_DRAG_TYPE, asset.id);

          onStartDrag();
        }}
        onDragEnd={onEndDrag}
        aria-label={`Agregar al lienzo: ${asset.name}`}
        title={blockReason ?? `Hacé clic o arrastrá al lienzo: ${asset.name}`}
        onClick={onInsert}
        className="group block h-full w-full min-w-0 rounded-lg text-left transition-colors enabled:cursor-grab enabled:active:cursor-grabbing enabled:hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed"
      >
        <span className="relative flex aspect-4/3 items-center justify-center overflow-hidden bg-canvas">
          {available && mediaType === 'IMAGE' && !previewFailed ? (
            <img
              src={getMediaAssetContentUrl(asset.id)}
              alt=""
              loading="lazy"
              draggable={false}
              onError={() => setPreviewFailed(true)}
              className="pointer-events-none size-full object-contain"
            />
          ) : (
            <Icon aria-hidden="true" className="size-7 text-muted-foreground" />
          )}

          {canInsert && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-md border bg-card text-foreground shadow-sm transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
            >
              <Plus className="size-3.5" />
            </span>
          )}
        </span>

        <span className="block space-y-1 p-2">
          <span
            title={asset.name}
            className="block truncate text-xs font-medium"
          >
            {asset.name}
          </span>

          <span className="block text-[11px] text-muted-foreground">
            {mediaTypeLabels[mediaType]}
            {' · '}
            {scopeLabels[asset.scope.type]}
          </span>

          {!available && (
            <span className="block text-xs text-warning">No disponible</span>
          )}

          {available && blockReason && (
            <span className="block text-[10px] leading-tight text-muted-foreground">
              {blockReason}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function EditorResourcePanel({
  assets,
  loading,
  failed,
  onRetry,
  getInsertionBlockReason,
  onInsertAsset,
  onStartMediaDrag,
  onEndMediaDrag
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

      <div className="kinetik-editor-scroll space-y-3 p-3 desktop:min-h-0 desktop:flex-1 desktop:overflow-y-auto desktop:overscroll-contain desktop:px-2.5 desktop:pt-1 desktop:pb-2.5">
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
            className="kinetik-editor-scroll grid max-h-112 grid-cols-2 gap-2 overflow-y-auto desktop:max-h-none desktop:overflow-visible"
          >
            {filteredAssets.map((asset) => (
              <ResourceItem
                key={asset.id}
                asset={asset}
                blockReason={getInsertionBlockReason(asset)}
                onInsert={() => onInsertAsset(asset.id)}
                onStartDrag={() => onStartMediaDrag(asset.id)}
                onEndDrag={onEndMediaDrag}
              />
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
