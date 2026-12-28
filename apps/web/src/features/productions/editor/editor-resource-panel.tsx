import { contextualMenuOverlayClassName } from '@/components/ui/contextual-menu-trigger';

import { useState, type ReactNode } from 'react';

import type { MediaAsset, MediaType } from '@kinetik/contracts';

import {
  Film,
  Image as ImageIcon,
  MoreHorizontal,
  Music,
  Plus,
  X
} from 'lucide-react';

import {
  EditorNarrationPanel,
  type NarrationPanelProps
} from './editor-narration-panel';
import { Tabs, Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import {
  mediaTypeLabels,
  resourceFieldClassName
} from '@/features/resources/resource-presentation';

import { getMediaAssetContentUrl } from '@/lib/api/resources';

import { EDITOR_MEDIA_DRAG_TYPE } from './editor-media-drag';

interface EditorResourcePanelProps {
  narration?: NarrationPanelProps;
  assets: readonly MediaAsset[];
  loading: boolean;
  failed: boolean;
  resourceActions: ReactNode;
  getInsertionBlockReason: (asset: MediaAsset) => string | null;
  onInsertAsset: (assetId: string) => void;
  canRemoveResources: boolean;
  onRemove: (asset: MediaAsset) => void;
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
  onEndDrag,
  canRemove,
  onRemove
}: {
  asset: MediaAsset;
  blockReason: string | null;
  onInsert: () => void;
  onStartDrag: () => void;
  onEndDrag: () => void;
  canRemove: boolean;
  onRemove: () => void;
}) {
  const [previewFailed, setPreviewFailed] = useState(false);

  const mediaType = asset.file.metadata.mediaType;
  const Icon = resourceIcons[mediaType];
  const available = asset.file.availability === 'AVAILABLE';
  const canInsert = blockReason === null;
  const insertionTemporarilyBlocked = blockReason === 'Edición no disponible';

  const isAudio = mediaType === 'AUDIO';

  const canDrag = canInsert && !isAudio;

  return (
    <li className="relative min-w-0 overflow-hidden rounded-lg border bg-field-surface">
      <button
        type="button"
        disabled={!canInsert}
        draggable={canDrag}
        onDragStart={(event) => {
          if (!canDrag) {
            event.preventDefault();
            return;
          }

          event.dataTransfer.effectAllowed = 'copy';
          event.dataTransfer.setData(EDITOR_MEDIA_DRAG_TYPE, asset.id);

          onStartDrag();
        }}
        onDragEnd={onEndDrag}
        aria-label={
          isAudio
            ? `Agregar a la línea de tiempo: ${asset.name}`
            : `Agregar al lienzo: ${asset.name}`
        }
        title={
          blockReason ??
          (isAudio
            ? `Agregar a la línea de tiempo: ${asset.name}`
            : `Hacé clic o arrastrá al lienzo: ${asset.name}`)
        }
        style={{
          cursor: canInsert ? (isAudio ? 'pointer' : 'grab') : undefined
        }}
        onClick={onInsert}
        className="peer flex h-full w-full min-w-0 flex-col items-stretch justify-start rounded-lg text-left transition-colors enabled:hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed"
      >
        <span className="relative flex aspect-4/3 w-full shrink-0 items-center justify-center overflow-hidden bg-canvas">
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

          {available && blockReason && !insertionTemporarilyBlocked && (
            <span className="block text-[10px] leading-tight text-muted-foreground">
              {blockReason}
            </span>
          )}
        </span>
      </button>

      {(canInsert || insertionTemporarilyBlocked) && (
        <span
          aria-hidden="true"
          data-resource-insertion-indicator=""
          className={`pointer-events-none absolute top-1.5 right-1.5 z-10 flex size-6 items-center justify-center rounded-md border bg-card shadow-sm transition-colors ${canInsert ? 'text-foreground peer-hover:bg-primary peer-hover:text-primary-foreground' : 'text-muted-foreground opacity-50'}`}
        >
          <Plus className="size-3.5" />
        </span>
      )}

      <Popover.Root modal={false}>
        <Popover.Trigger asChild>
          <button
            type="button"
            aria-label={`Acciones del recurso: ${asset.name}`}
            title="Acciones del recurso"
            className={`absolute top-1.5 left-1.5 z-10 flex size-6 items-center justify-center rounded-md border border-border/40 ${contextualMenuOverlayClassName}`}
          >
            <MoreHorizontal aria-hidden="true" className="size-3.5" />
          </button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label={`Opciones de ${asset.name}`}
            side="bottom"
            align="start"
            sideOffset={5}
            collisionPadding={12}
            className="z-50 w-44 rounded-lg border bg-card p-1 text-card-foreground shadow-xl outline-none"
          >
            <Popover.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={!canRemove}
                onClick={onRemove}
                className="w-full justify-start"
              >
                <X aria-hidden="true" className="size-4" />
                Eliminar del panel
              </Button>
            </Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </li>
  );
}

export function EditorResourcePanel({
  narration,
  assets,
  loading,
  failed,
  resourceActions,
  getInsertionBlockReason,
  onInsertAsset,
  onStartMediaDrag,
  onEndMediaDrag,
  canRemoveResources,
  onRemove
}: EditorResourcePanelProps) {
  const [tab, setTab] = useState('resources');
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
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

  const resources = (
    <>
      <div className="flex flex-wrap gap-1.5 px-3 pb-2">{resourceActions}</div>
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

        <div className="grid grid-cols-2 gap-1.5">
          {filters.map((item) => (
            <Button
              key={item.value}
              type="button"
              size="xs"
              variant={filter === item.value ? 'default' : 'outline'}
              aria-pressed={filter === item.value}
              className="w-full"
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </Button>
          ))}
        </div>

        {loading && assets.length === 0 ? (
          <p role="status" className="text-xs text-muted-foreground">
            Cargando recursos...
          </p>
        ) : filteredAssets.length === 0 ? (
          !failed && (
            <p className="text-xs text-muted-foreground">
              {assets.length === 0
                ? 'Todavía no agregaste recursos a este contenido.'
                : 'No hay recursos que coincidan con la búsqueda.'}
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
                canRemove={canRemoveResources}
                onRemove={() => onRemove(asset)}
              />
            ))}
          </ul>
        )}
      </div>
    </>
  );
  return (
    <section
      aria-label="Recursos del editor"
      className="min-w-0 overflow-hidden rounded-xl border bg-card desktop:flex desktop:h-full desktop:min-h-0 desktop:flex-col desktop:rounded-none desktop:border-0 desktop:border-r desktop:bg-transparent"
    >
      {!narration ? (
        <>
          <h2 className="px-3 py-2 text-[0.8125rem] font-semibold">Recursos</h2>
          {resources}
        </>
      ) : (
        <Tabs.Root
          className="flex min-h-0 flex-1 flex-col"
          value={tab}
          onValueChange={(value) => {
            setTab(value);
            if (value === 'narration') setOpened(true);
          }}
        >
          <Tabs.List
            aria-label="Contenido del editor"
            className="mx-2 my-2 grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-muted p-1"
          >
            {['resources', 'narration'].map((value) => (
              <Tabs.Trigger
                key={value}
                value={value}
                className="flex min-h-8 items-center justify-center gap-1 rounded-md text-xs font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
              >
                {value === 'resources' ? 'Recursos' : 'Narración'}
                {value === 'narration' && busy && (
                  <span
                    aria-label="Generación en curso"
                    role="status"
                    className="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"
                  />
                )}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content
            value="resources"
            className="flex min-h-0 flex-1 flex-col data-[state=inactive]:hidden"
          >
            {resources}
          </Tabs.Content>
          <Tabs.Content
            value="narration"
            forceMount
            className="kinetik-editor-scroll min-h-0 flex-1 overflow-y-auto data-[state=inactive]:hidden"
            hidden={tab !== 'narration'}
          >
            {opened && (
              <EditorNarrationPanel
                assets={assets}
                {...narration}
                onBusy={setBusy}
              />
            )}
          </Tabs.Content>
        </Tabs.Root>
      )}
    </section>
  );
}
