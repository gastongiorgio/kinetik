import { EditorSubtitleStyle } from './editor-subtitle-style';
import {
  EditorNarrationReuse,
  type NarrationReuseSelection
} from './editor-narration-reuse';
import { defaultSubtitleStyle } from '../editor-track-management';
import type {
  TemporalCompositionDocument,
  CompositionSubtitleTrack
} from '@kinetik/contracts';
type Style = CompositionSubtitleTrack['style'];
import { useState, useEffect, useEffectEvent } from 'react';
import type {
  MediaAsset,
  NarrationOperationRequestInput,
  NarrationResult,
  VoiceUsePurpose
} from '@kinetik/contracts';
import { AudioLines, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { resourceFieldClassName } from '@/features/resources/resource-presentation';
import { getNarrationResult } from '@/lib/api/narration';
import { getMediaAsset } from '@/lib/api/resources';
import {
  useNarrationVoices,
  useStartNarrationOperation,
  useCancelNarrationOperation,
  useNarrationOperation
} from '../hooks/use-narration';

import { readQuietRanges, type QuietRange } from '../editor-narration-silence';
import {
  planNarrationPauses,
  type NarrationExtension
} from '../editor-audio-tracks';
type SubtitleResult = Extract<NarrationResult, { kind: 'SUBTITLE_GENERATION' }>;
type Placement = number | 'AUTO';
type Insertion = {
  subtitleStyle?: Style;
  pause?: number | 'AUTO';
  quiet?: QuietRange[];
  extension?: NarrationExtension;
  asset: MediaAsset;
  subtitles?: SubtitleResult;
  at: Placement;
};
export interface NarrationPanelProps {
  composition: TemporalCompositionDocument;
  onStyle: (id: string, style: Style) => string | null;
  productionId: string;
  canEdit: boolean;
  playheadMs: number;
  onInsert: (input: Insertion) => string | NarrationExtension | null;
}
type Job = {
  id: string;
  at: Placement;
  withSubtitles: boolean;
  asset?: MediaAsset;
  reuseResultId?: string;
  subtitleResultId?: string;
};

function seconds(ms: number) {
  return (
    (ms / 1000).toLocaleString('es-AR', { maximumFractionDigits: 3 }) + ' s'
  );
}
function Elapsed() {
  const [since] = useState(() => performance.now());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(
      () => setElapsed(Math.floor((performance.now() - since) / 1000)),
      1000
    );
    return () => window.clearInterval(timer);
  }, [since]);
  return (
    <span
      role="timer"
      aria-label="Tiempo transcurrido"
      className="tabular-nums text-muted-foreground"
    >
      {String(Math.floor(elapsed / 60)).padStart(2, '0')}:
      {String(elapsed % 60).padStart(2, '0')}
    </span>
  );
}
const labels = {
  PREPARING: 'Preparando',
  SYNTHESIZING: 'Generando voz',
  TRANSCRIBING: 'Transcribiendo',
  SEGMENTING: 'Agrupando subtítulos',
  FINALIZING: 'Guardando'
};
const field = resourceFieldClassName + ' mt-1.5 min-w-0 text-xs';
export function EditorNarrationPanel({
  productionId,
  composition,
  onStyle,
  canEdit,
  playheadMs,
  onInsert,
  onBusy,
  assets
}: NarrationPanelProps & {
  onBusy: (busy: boolean) => void;
  assets: readonly MediaAsset[];
}) {
  const [extension, setExtension] = useState<NarrationExtension | null>(null);
  const [text, setText] = useState('');
  const purpose: VoiceUsePurpose = 'PRIVATE_EVALUATION';
  const [selected, setSelected] = useState('');
  const [source, setSource] = useState('');
  const current = composition.tracks.find((t) => t.type === 'SUBTITLE');
  const [pending, setPending] = useState<Style>();
  const [styleError, setStyleError] = useState<string | null>(null);
  const style =
    current?.style ??
    pending ??
    defaultSubtitleStyle(composition.canvas, composition.safeArea);
  const [captions, setCaptions] = useState(true);
  const [pauseMode, setPauseMode] = useState('AUTO');
  const [custom, setCustom] = useState('0,5');
  const pause =
    pauseMode === 'AUTO'
      ? 'AUTO'
      : pauseMode === 'custom'
        ? Math.round(Number(custom.replace(',', '.')) * 1000)
        : Number(pauseMode);
  const invalidPause =
    pauseMode === 'custom' &&
    (!/^\d+(?:[.,]\d{1,3})?$/.test(custom) || !Number.isSafeInteger(pause));
  const [manual, setManual] = useState(false);
  const [job, setJob] = useState<Job | null>(null);
  const [message, setMessage] = useState('');
  const [retry, setRetry] = useState<Insertion | null>(null);
  const [deliveryError, setDeliveryError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const voices = useNarrationVoices(purpose);
  const start = useStartNarrationOperation();
  const cancel = useCancelNarrationOperation();
  const query = useNarrationOperation(productionId, job?.id ?? null);
  const op = query.data;
  const busy = !!job || start.isPending;
  const audios = assets.filter(
    (asset) =>
      asset.file.availability === 'AVAILABLE' &&
      asset.file.metadata.mediaType === 'AUDIO'
  );
  const existing = audios.find((asset) => asset.id === source);
  const choices = voices.data ?? [];
  const voice =
    choices.find((v) => v.id + '@' + v.version === selected) ?? choices[0];
  const showSubtitleSettings = captions || Boolean(source);
  const canGenerate =
    canEdit &&
    !busy &&
    !(showSubtitleSettings && invalidPause) &&
    (source ? Boolean(existing) : Boolean(voice && text.trim()));
  const placement = manual ? playheadMs : 'AUTO';
  useEffect(() => {
    onBusy(busy);
  }, [busy, onBusy]);

  function insert(input: Insertion) {
    const skipped = input.subtitles?.output
      ? planNarrationPauses(input.subtitles, pause, input.quiet).skipped
      : 0;
    const result = onInsert(
      input.subtitles
        ? {
            ...input,
            pause,
            ...(current
              ? { subtitleStyle: current.style }
              : pending
                ? {
                    subtitleStyle: {
                      ...pending,
                      transform: defaultSubtitleStyle(
                        composition.canvas,
                        composition.safeArea
                      ).transform
                    }
                  }
                : {})
          }
        : input
    );
    const plan = typeof result === 'object' ? result : null;
    setExtension(plan);
    const error = plan
      ? (input.subtitles && pause !== 0
          ? 'La voz con pausas dura '
          : 'La voz dura ') +
        seconds(plan.durationMs) +
        '. Para insertarla completa, podemos ampliar la última escena en ' +
        seconds(plan.extraMs) +
        '. El contenido pasaría de ' +
        seconds(plan.totalMs) +
        ' a ' +
        seconds(plan.totalMs + plan.extraMs) +
        '.'
      : typeof result === 'string'
        ? result
        : null;
    setRetry(
      error
        ? {
            asset: input.asset,
            subtitles: input.subtitles,
            quiet: input.quiet,
            at: input.at
          }
        : null
    );
    setMessage(
      error ??
        (input.subtitles
          ? skipped
            ? 'Voz y subtítulos añadidos. Se omitieron pausas donde no se detectó un silencio seguro.'
            : 'Voz y subtítulos añadidos al borrador.'
          : 'Voz añadida al borrador.')
    );
  }

  async function launch(
    request: NarrationOperationRequestInput,
    at: Placement,
    withSubtitles: boolean,
    asset?: MediaAsset,
    subtitleResultId?: string
  ) {
    setMessage('');
    setExtension(null);
    setRetry(null);
    setDeliveryError(false);
    cancel.reset();
    try {
      const operation = await start.mutateAsync(request);
      setJob({
        id: operation.id,
        at,
        withSubtitles,
        asset,
        reuseResultId: request.reuseResultId,
        subtitleResultId
      });
    } catch {
      setJob(null);
      if (asset) setRetry({ asset, at });
      setMessage(
        request.reuseResultId
          ? 'No se pudo iniciar la reutilización. Podés volver a intentarlo o generar un resultado nuevo.'
          : 'No se pudo iniciar. Revisá la conexión y si hay otra generación en curso.'
      );
    }
  }

  function transcribe(
    asset: MediaAsset,
    at: Placement,
    reuseResultId?: string
  ) {
    return launch(
      {
        productionId,
        kind: 'SUBTITLE_GENERATION',
        input: { audioAssetId: asset.id },
        ...(reuseResultId ? { reuseResultId } : {})
      },
      at,
      true,
      asset
    );
  }

  function generate(reuse?: NarrationReuseSelection) {
    if (!canGenerate) return;
    if (source) {
      if (existing) void transcribe(existing, placement, reuse?.resultId);
      return;
    }
    if (!voice || !text.trim()) return;
    void launch(
      {
        productionId,
        kind: 'SPEECH_SYNTHESIS',
        input: {
          text,
          purpose,
          voiceProfile: { id: voice.id, version: voice.version }
        },
        ...(reuse ? { reuseResultId: reuse.resultId } : {})
      },
      placement,
      captions,
      undefined,
      captions ? reuse?.subtitleResultId : undefined
    );
  }

  const apply = useEffectEvent((input: Insertion) => {
    insert(input);
    setJob(null);
  });
  const deliver = useEffectEvent(async (signal: AbortSignal) => {
    if (!job || !op || job.id !== op.id) return;
    if (op.status === 'FAILED' || op.status === 'CANCELLED') {
      setMessage(
        op.status === 'FAILED'
          ? job.reuseResultId
            ? `${op.error.message} Podés elegir otro resultado o generar uno nuevo.`
            : op.error.message
          : 'Generación cancelada.'
      );
      if (job.asset) setRetry({ asset: job.asset, at: job.at });
      setJob(null);
      return;
    }
    if (op.status !== 'SUCCEEDED') return;
    if (
      job.reuseResultId &&
      (!op.reused ||
        op.resultId.toLowerCase() !== job.reuseResultId.toLowerCase())
    ) {
      if (job.asset) setRetry({ asset: job.asset, at: job.at });
      setMessage(
        'No se pudo confirmar la reutilización del resultado solicitado.'
      );
      setJob(null);
      return;
    }
    try {
      const result = await getNarrationResult(
        productionId,
        op.resultId,
        signal
      );
      if (signal.aborted) return;
      if (result.kind !== op.kind) throw new Error('Unexpected result');
      if (result.kind === 'SPEECH_SYNTHESIS') {
        const asset = await getMediaAsset(result.audioAssetId, signal);
        if (signal.aborted) return;
        if (
          asset.id.toLowerCase() !== result.audioAssetId.toLowerCase() ||
          asset.file.id.toLowerCase() !== result.assetFileId.toLowerCase()
        )
          throw new Error('Unexpected audio');
        if (job.withSubtitles) {
          void transcribe(asset, job.at, job.subtitleResultId);
          return;
        }
        apply({ asset, at: job.at });
      } else {
        if (!job.asset) throw new Error('Missing audio');
        const quiet = result.output
          ? await readQuietRanges(
              job.asset.id,
              result.output.transcription.source.durationMs,
              signal
            )
          : [];
        if (signal.aborted) return;
        apply({ asset: job.asset, subtitles: result, at: job.at, quiet });
      }
    } catch {
      if (!signal.aborted) setDeliveryError(true);
    }
  });
  useEffect(() => {
    if (
      !op ||
      !job ||
      !['SUCCEEDED', 'CANCELLED', 'FAILED'].includes(op.status)
    )
      return;
    const controller = new AbortController();
    queueMicrotask(() => {
      if (!controller.signal.aborted) void deliver(controller.signal);
    });
    return () => controller.abort();
  }, [op, job, attempt]);

  const status =
    op?.status === 'RUNNING'
      ? job?.reuseResultId
        ? 'Verificando resultado guardado'
        : labels[op.stage]
      : op?.status === 'CANCELLING'
        ? 'Cancelando'
        : op?.status === 'SUCCEEDED'
          ? 'Recuperando resultado'
          : 'Preparando';
  return (
    <div className="space-y-3 px-3 pb-4 text-xs">
      <fieldset
        disabled={busy || !canEdit}
        className="min-w-0 space-y-3 disabled:opacity-75"
      >
        {audios.length > 0 || source ? (
          <label className="block font-medium">
            Origen
            <select
              className={field}
              value={source}
              onChange={(e) => setSource(e.target.value)}
            >
              <option value="">Escribir guion</option>
              {source && !existing && (
                <option value={source}>Audio no disponible</option>
              )}
              {audios.map((asset) => (
                <option key={asset.id} value={asset.id}>
                  {asset.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {!source && (
          <>
            <label className="block font-medium">
              <span className="flex justify-between">
                Guion
                <span
                  aria-hidden="true"
                  className="text-muted-foreground text-[11px]"
                >
                  {text.length} / 10.000
                </span>
              </span>
              <textarea
                className={
                  field + ' min-h-28 resize-y leading-relaxed font-normal'
                }
                rows={6}
                maxLength={10000}
                value={text}
                placeholder="Escribí o pegá tu guion…"
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {voices.isPending ? (
              <p role="status">Cargando voces…</p>
            ) : voices.isError ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void voices.refetch()}
              >
                Reintentar carga de voces
              </Button>
            ) : voice ? (
              <label className="block font-medium">
                Voz
                <select
                  className={field}
                  value={voice.id + '@' + voice.version}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {choices.map((v) => (
                    <option
                      key={v.id + '@' + v.version}
                      value={v.id + '@' + v.version}
                    >
                      {v.name} · {v.locale}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <p role="status">
                No hay voces disponibles para pruebas privadas. Podés importar
                un audio desde Recursos.
              </p>
            )}
            <label className="flex items-center gap-2 py-1">
              <input
                className="size-4 accent-primary"
                type="checkbox"
                checked={captions}
                onChange={(e) => setCaptions(e.target.checked)}
              />
              Incluir subtítulos
            </label>
          </>
        )}
        {showSubtitleSettings && (
          <>
            <EditorSubtitleStyle
              doc={composition}
              style={style}
              disabled={busy || !canEdit}
              sample={
                current?.items[0]?.text ??
                (text.trim().slice(0, 50) || 'Así se verán tus subtítulos')
              }
              onChange={(next) => {
                if (current) setStyleError(onStyle(current.id, next));
                else setPending(next);
              }}
            />
            {styleError && (
              <p role="alert" className="text-destructive">
                {styleError}
              </p>
            )}
            <details>
              <summary className="cursor-pointer py-1 text-sm font-medium">
                Pausas
              </summary>
              <select
                aria-label="Pausas"
                className={field}
                value={pauseMode}
                onChange={(e) => {
                  setPauseMode(e.target.value);
                  setExtension(null);
                }}
              >
                <option value="AUTO">Automáticas</option>
                <option value="0">Sin pausa adicional</option>
                <option value="200">0,2 s</option>
                <option value="500">0,5 s</option>
                <option value="800">0,8 s</option>
                <option value="1000">1 s</option>
                <option value="custom">Personalizadas</option>
              </select>
              {pauseMode === 'custom' && (
                <label className="block">
                  Segundos
                  <input
                    className={field}
                    inputMode="decimal"
                    value={custom}
                    onChange={(e) => {
                      setCustom(e.target.value);
                      setExtension(null);
                    }}
                  />
                </label>
              )}
              {invalidPause && (
                <p role="alert">Escribí segundos con hasta tres decimales.</p>
              )}
            </details>
            <details>
              <summary className="cursor-pointer py-1 text-sm font-medium">
                Inicio
              </summary>
              <select
                aria-label="Inicio"
                value={manual ? 'manual' : 'auto'}
                className={field}
                onChange={(e) => setManual(e.target.value === 'manual')}
              >
                <option value="auto">Primer espacio libre</option>
                <option value="manual">Desde el cabezal</option>
              </select>
            </details>
          </>
        )}
        {!busy && (
          <Button
            type="button"
            className="w-full px-1 text-xs"
            disabled={!canGenerate}
            onClick={() => generate()}
          >
            <AudioLines />
            {source
              ? 'Generar subtítulos'
              : captions
                ? 'Generar voz y subtítulos'
                : 'Generar voz'}
          </Button>
        )}
        <EditorNarrationReuse
          productionId={productionId}
          kind={source ? 'SUBTITLE_GENERATION' : 'SPEECH_SYNTHESIS'}
          sourceAsset={existing}
          assets={assets}
          captions={captions}
          canReuse={canGenerate}
          onReuse={generate}
        />
      </fieldset>
      {busy && (
        <div className="space-y-2">
          <Elapsed />
          {deliveryError || query.isError ? (
            <>
              {' '}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (query.isError) void query.refetch();
                  else {
                    setDeliveryError(false);
                    setAttempt((n) => n + 1);
                  }
                }}
              >
                Reintentar consulta
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setJob(null);
                  setDeliveryError(false);
                  setMessage(
                    'Seguimiento cerrado. La operación puede continuar en el servidor.'
                  );
                }}
              >
                Cerrar seguimiento
              </Button>
            </>
          ) : (
            <p className="flex gap-2 items-center" role="status">
              <LoaderCircle className="size-4 motion-safe:animate-spin" />
              {status}…
            </p>
          )}
          {job &&
            op &&
            (op.status === 'PENDING' ||
              (op.status === 'RUNNING' && op.stage !== 'FINALIZING')) && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={cancel.isPending}
                onClick={() =>
                  cancel.mutate({ productionId, operationId: job.id })
                }
              >
                Cancelar generación
              </Button>
            )}
          {cancel.isError && (
            <p role="alert">No se pudo cancelar. Consultá el estado.</p>
          )}
        </div>
      )}
      {message && (
        <p role="status" className="leading-relaxed">
          {message}
        </p>
      )}
      {retry && !busy && (
        <div className="grid gap-2">
          {extension && (
            <Button
              type="button"
              size="sm"
              disabled={!canEdit || Boolean(retry.subtitles && invalidPause)}
              onClick={() => insert({ ...retry, at: placement, extension })}
            >
              Ampliar e insertar
            </Button>
          )}
          <Button
            disabled={!canEdit || Boolean(retry.subtitles && invalidPause)}
            type="button"
            variant="outline"
            size="sm"
            onClick={() => insert({ ...retry, at: placement })}
          >
            {retry.subtitles ? 'Reintentar inserción' : 'Insertar solo voz'}
          </Button>
          {retry.at !== 'AUTO' && (
            <Button
              type="button"
              disabled={!canEdit || Boolean(retry.subtitles && invalidPause)}
              size="sm"
              variant="outline"
              onClick={() => insert({ ...retry, at: 'AUTO' })}
            >
              Buscar espacio libre
            </Button>
          )}
          {!retry.subtitles && (
            <Button
              disabled={!canEdit || Boolean(retry.subtitles && invalidPause)}
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void transcribe(retry.asset, placement)}
            >
              Generar subtítulos nuevos
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
