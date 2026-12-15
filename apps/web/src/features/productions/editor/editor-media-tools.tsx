import type {
  CompositionImageElement,
  CompositionVideoElement
} from '@kinetik/contracts';

import { Check, ChevronDown } from 'lucide-react';

import { Popover } from 'radix-ui';

import { Button } from '@/components/ui/button';

import type { ElementUpdate } from '../editor-element-update';

interface EditorMediaToolsProps {
  element: CompositionImageElement | CompositionVideoElement;
  canEdit: boolean;
  onUpdate: (changes: ElementUpdate) => boolean;
}

const fitOptions = [
  {
    value: 'CONTAIN',
    label: 'Encajar',
    description: 'Muestra todo el contenido sin modificar sus proporciones.'
  },
  {
    value: 'COVER',
    label: 'Rellenar',
    description:
      'Ocupa todo el recuadro conservando las proporciones y recortando el excedente.'
  },
  {
    value: 'STRETCH',
    label: 'Estirar',
    description:
      'Ocupa todo el recuadro ajustando las proporciones del contenido.'
  }
] as const;

export function EditorMediaTools({
  element,
  canEdit,
  onUpdate
}: EditorMediaToolsProps) {
  const activeOption = fitOptions.find(
    (option) => option.value === element.properties.fit
  );

  return (
    <div
      role="group"
      aria-label="Ajuste del recurso multimedia"
      className="flex shrink-0 items-center"
    >
      <Popover.Root key={`${element.id}:${canEdit}`} modal={false}>
        <Popover.Trigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!canEdit}
            aria-label="Ajuste"
            title={`Ajuste actual: ${activeOption?.label ?? ''}`}
            className="h-7 gap-1 px-2 data-[state=open]:bg-muted"
          >
            Ajuste
            <ChevronDown aria-hidden="true" className="size-3" />
          </Button>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content
            aria-label="Opciones de ajuste multimedia"
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={12}
            className="z-50 w-40 max-w-[calc(100vw-24px)] rounded-lg border bg-card p-1 text-card-foreground shadow-xl outline-none"
          >
            {fitOptions.map((option) => {
              const active = element.properties.fit === option.value;

              return (
                <Popover.Close key={option.value} asChild>
                  <Button
                    type="button"
                    size="sm"
                    variant={active ? 'secondary' : 'ghost'}
                    disabled={!canEdit}
                    aria-pressed={active}
                    title={option.description}
                    className="h-8 w-full justify-start gap-2"
                    onClick={() => {
                      if (!canEdit || active) {
                        return;
                      }

                      onUpdate({
                        type: element.type,
                        properties: {
                          fit: option.value
                        }
                      });
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-4 shrink-0 items-center justify-center"
                    >
                      {active && <Check className="size-3.5 text-primary" />}
                    </span>

                    {option.label}
                  </Button>
                </Popover.Close>
              );
            })}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
