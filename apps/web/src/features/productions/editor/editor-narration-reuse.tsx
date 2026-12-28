import { useState } from 'react';
import type { MediaAsset, NarrationOperationKind } from '@kinetik/contracts';
import { Button } from '@/components/ui/button';
import { resourceFieldClassName } from '@/features/resources/resource-presentation';
import type { NarrationResultSummary } from '@/lib/api/narration';
import { useNarrationResults } from '../hooks/use-narration';

export type NarrationReuseSelection = {
  resultId: string;
  subtitleResultId?: string;
};

type AudioIdentity = Pick<
  NarrationResultSummary,
  'audioAssetId' | 'assetFileId'
>;

function sameAudio(a: AudioIdentity, b: AudioIdentity) {
  return (
    a.audioAssetId.toLowerCase() === b.audioAssetId.toLowerCase() &&
    a.assetFileId.toLowerCase() === b.assetFileId.toLowerCase()
  );
}

interface Props {
  productionId: string;
  kind: NarrationOperationKind;
  sourceAsset?: MediaAsset;
  assets: readonly MediaAsset[];
  captions: boolean;
  canReuse: boolean;
  onReuse: (selection: NarrationReuseSelection) => void;
}

const field = resourceFieldClassName + ' mt-1.5 min-w-0 text-xs';

export function EditorNarrationReuse({
  productionId,
  kind,
  sourceAsset,
  assets,
  captions,
  canReuse,
  onReuse
}: Props) {
  const [open, setOpen] = useState(false);
  const [resultId, setResultId] = useState('');
  const [subtitleResultId, setSubtitleResultId] = useState('');
  const history = useNarrationResults(open ? productionId : null);
  const rows = history.data ?? [];
  const candidates = rows.filter(
    (row) =>
      row.kind === kind &&
      (kind === 'SPEECH_SYNTHESIS' ||
        (sourceAsset !== undefined &&
          sameAudio(row, {
            audioAssetId: sourceAsset.id,
            assetFileId: sourceAsset.file.id
          })))
  );
  const selected = candidates.find((row) => row.id === resultId);
  const subtitleCandidates =
    kind === 'SPEECH_SYNTHESIS' && captions && selected
      ? rows.filter(
          (row) =>
            row.kind === 'SUBTITLE_GENERATION' && sameAudio(row, selected)
        )
      : [];
  const selectedSubtitle = subtitleCandidates.find(
    (row) => row.id === subtitleResultId
  );

  function label(row: NarrationResultSummary) {
    const asset = assets.find(
      (item) => item.id.toLowerCase() === row.audioAssetId.toLowerCase()
    );
    const name = asset?.name ?? `Audio ${row.audioAssetId.slice(-8)}`;
    return `${name} · ${new Date(row.createdAt).toLocaleString('es-AR')}`;
  }

  const action =
    kind === 'SUBTITLE_GENERATION'
      ? 'Reutilizar subtítulos'
      : !captions
        ? 'Reutilizar voz'
        : selectedSubtitle
          ? 'Reutilizar voz y subtítulos'
          : 'Reutilizar voz y generar subtítulos';

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-full"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        Resultados guardados
      </Button>
      {open &&
        (history.isPending ? (
          <p role="status">Cargando resultados guardados…</p>
        ) : history.isError ? (
          <div className="space-y-2">
            <p role="alert">
              No se pudieron consultar los resultados guardados.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void history.refetch()}
            >
              Reintentar consulta de resultados
            </Button>
          </div>
        ) : candidates.length === 0 ? (
          <p role="status" className="text-muted-foreground">
            No hay resultados guardados para este origen.
          </p>
        ) : (
          <>
            <label className="block font-medium">
              Resultado guardado
              <select
                className={field}
                value={selected?.id ?? ''}
                onChange={(event) => {
                  setResultId(event.target.value);
                  setSubtitleResultId('');
                }}
              >
                <option value="">Elegir un resultado</option>
                {candidates.map((row) => (
                  <option key={row.id} value={row.id}>
                    {label(row)}
                  </option>
                ))}
              </select>
            </label>
            {kind === 'SPEECH_SYNTHESIS' && selected && (
              <p className="text-muted-foreground">
                Se comprobará con el guion y la voz actuales.
              </p>
            )}
            {subtitleCandidates.length > 0 && (
              <label className="block font-medium">
                Subtítulos guardados
                <select
                  className={field}
                  value={selectedSubtitle?.id ?? ''}
                  onChange={(event) => setSubtitleResultId(event.target.value)}
                >
                  <option value="">Generar subtítulos nuevos</option>
                  {subtitleCandidates.map((row) => (
                    <option key={row.id} value={row.id}>
                      {label(row)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full px-1 text-xs"
              disabled={!canReuse || !selected || history.isFetching}
              onClick={() => {
                if (!canReuse || !selected || history.isFetching) return;
                onReuse({
                  resultId: selected.id,
                  ...(selectedSubtitle
                    ? { subtitleResultId: selectedSubtitle.id }
                    : {})
                });
              }}
            >
              {action}
            </Button>
          </>
        ))}
    </div>
  );
}
