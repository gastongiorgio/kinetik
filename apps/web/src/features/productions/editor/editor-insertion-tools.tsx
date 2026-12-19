import { Circle, Shapes, Square, Type } from 'lucide-react';
import { Popover } from 'radix-ui';
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import type { InitialElementKind } from '@/features/productions/create-initial-element';

interface EditorInsertionToolsProps {
  canEdit: boolean;
  onAddElement: (kind: InitialElementKind) => void;
}

const insertionTools = [
  {
    label: 'Textos',
    panelLabel: 'Insertar textos',
    icon: Type,
    options: [
      {
        kind: 'TEXT',
        label: 'Agregar texto',
        icon: Type
      }
    ]
  },
  {
    label: 'Formas',
    panelLabel: 'Insertar formas',
    icon: Shapes,
    options: [
      {
        kind: 'RECTANGLE',
        label: 'Agregar rectángulo',
        icon: Square
      },
      {
        kind: 'ELLIPSE',
        label: 'Agregar elipse',
        icon: Circle
      }
    ]
  }
] as const;

export function EditorInsertionTools({
  canEdit,
  onAddElement
}: EditorInsertionToolsProps) {
  const [openTool, setOpenTool] = useState<
    (typeof insertionTools)[number]['label'] | null
  >(null);

  if (!canEdit && openTool !== null) {
    setOpenTool(null);
  }

  return (
    <div
      role="group"
      aria-label="Herramientas de inserción"
      className="flex shrink-0 gap-1 border-b bg-card p-1 sm:flex-col sm:border-r sm:border-b-0"
    >
      {insertionTools.map((tool) => {
        const Icon = tool.icon;

        return (
          <Popover.Root
            key={tool.label}
            modal={false}
            open={canEdit && openTool === tool.label}
            onOpenChange={(open) => {
              if (open && canEdit) {
                setOpenTool(tool.label);
              } else {
                setOpenTool((current) =>
                  current === tool.label ? null : current
                );
              }
            }}
          >
            <Popover.Trigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={!canEdit}
                aria-label={tool.label}
                title={tool.label}
                className="text-muted-foreground hover:text-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground"
              >
                <Icon aria-hidden="true" className="size-4" />
              </Button>
            </Popover.Trigger>

            <Popover.Portal>
              <Popover.Content
                aria-label={tool.panelLabel}
                side="right"
                align="start"
                sideOffset={8}
                collisionPadding={12}
                className="z-50 w-48 max-w-[calc(100vw-24px)] max-h-[var(--radix-popover-content-available-height)] space-y-2 overflow-y-auto overscroll-contain rounded-lg border bg-card p-2 text-card-foreground shadow-xl outline-none"
              >
                <h3 className="px-1 text-xs font-semibold">{tool.label}</h3>

                <div className="flex flex-col gap-1">
                  {tool.options.map((option) => {
                    const OptionIcon = option.icon;

                    return (
                      <Popover.Close key={option.kind} asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!canEdit}
                          className="w-full justify-start"
                          onClick={() => onAddElement(option.kind)}
                        >
                          <OptionIcon aria-hidden="true" />

                          {option.label}
                        </Button>
                      </Popover.Close>
                    );
                  })}
                </div>
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        );
      })}
    </div>
  );
}
