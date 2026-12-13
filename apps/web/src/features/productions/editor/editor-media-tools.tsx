import type {
  CompositionImageElement,
  CompositionVideoElement
} from '@kinetik/contracts';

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
  return (
    <div
      role="group"
      aria-label="Ajuste del recurso multimedia"
      className="flex min-w-0 flex-wrap items-center gap-0.5"
    >
      {fitOptions.map((option) => {
        const active = element.properties.fit === option.value;

        return (
          <Button
            key={option.value}
            type="button"
            size="sm"
            variant={active ? 'default' : 'ghost'}
            disabled={!canEdit}
            aria-pressed={active}
            title={option.description}
            className="h-7 px-2"
            onClick={() => {
              if (!canEdit || active) {
                return;
              }

              if (element.type === 'IMAGE') {
                onUpdate({
                  type: 'IMAGE',
                  properties: {
                    fit: option.value
                  }
                });

                return;
              }

              onUpdate({
                type: 'VIDEO',
                properties: {
                  fit: option.value
                }
              });
            }}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}
