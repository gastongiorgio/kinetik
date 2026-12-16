import { contextualMenuTriggerClassName } from '@/components/ui/contextual-menu-trigger';

import { useState } from 'react';
import type { MediaAsset } from '@kinetik/contracts';

import { Copy, Ellipsis } from 'lucide-react';
import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

interface TechnicalField {
  label: string;
  value: string;
  copyable?: boolean;
}

function getTechnicalFields(asset: MediaAsset): TechnicalField[] {
  const { file } = asset;
  const { metadata } = file;

  const fields: TechnicalField[] = [
    {
      label: 'Archivo original',
      value: file.originalFileName
    }
  ];

  if (metadata.mediaType === 'IMAGE') {
    fields.push({
      label: 'Canal alfa',
      value: metadata.hasAlpha ? 'Sí' : 'No'
    });
  }

  if (metadata.mediaType !== 'IMAGE') {
    fields.push({
      label: 'Códec de audio',
      value: metadata.audioCodec ?? 'Sin audio'
    });
  }

  if (metadata.mediaType === 'VIDEO') {
    fields.push({
      label: 'Códec de video',
      value: metadata.videoCodec
    });
  }

  if (metadata.mediaType === 'AUDIO') {
    fields.push(
      {
        label: 'Frecuencia de muestreo',
        value: `${metadata.sampleRate} Hz`
      },
      {
        label: 'Canales',
        value: String(metadata.channels)
      }
    );
  }

  fields.push(
    {
      label: 'Identificador del recurso',
      value: asset.id,
      copyable: true
    },
    {
      label: 'Identificador del archivo',
      value: file.id,
      copyable: true
    },
    {
      label: 'Huella digital (SHA-256)',
      value: file.checksum,
      copyable: true
    }
  );

  return fields;
}

export function ResourceTechnicalInfo({ asset }: { asset: MediaAsset }) {
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);

      setFeedback({
        success: true,
        message: 'Copiado al portapapeles.'
      });
    } catch {
      setFeedback({
        success: false,
        message:
          'No pudimos copiar el dato. Podés seleccionarlo y copiarlo manualmente.'
      });
    }
  }

  return (
    <Popover.Root onOpenChange={() => setFeedback(null)}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Opciones del archivo"
          title="Opciones del archivo"
          className={contextualMenuTriggerClassName}
        >
          <Ellipsis aria-hidden="true" />
        </Button>
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content
          aria-label="Información técnica"
          align="end"
          side="bottom"
          sideOffset={6}
          collisionPadding={12}
          className="workspace-panel z-50 max-h-[min(24rem,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-2rem)] space-y-3 overflow-y-auto rounded-xl border bg-card p-3 text-card-foreground shadow-xl outline-none"
        >
          <h4 className="border-b pb-2 text-sm font-semibold">
            Información técnica
          </h4>

          <dl className="space-y-3 text-xs">
            {getTechnicalFields(asset).map((field) => (
              <div key={field.label} className="space-y-1">
                <dt className="text-muted-foreground">{field.label}</dt>

                <dd className="flex items-start gap-2">
                  <span className="min-w-0 flex-1 wrap-break-word select-text">
                    {field.value}
                  </span>

                  {field.copyable && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Copiar ${field.label.toLowerCase()}`}
                      title="Copiar"
                      onClick={() => void copyValue(field.value)}
                    >
                      <Copy aria-hidden="true" />
                    </Button>
                  )}
                </dd>
              </div>
            ))}
          </dl>

          {feedback && (
            <p
              role={feedback.success ? 'status' : 'alert'}
              className={
                feedback.success
                  ? 'text-xs text-success'
                  : 'text-xs text-destructive'
              }
            >
              {feedback.message}
            </p>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
