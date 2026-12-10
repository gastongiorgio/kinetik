import { useEffect, useRef, type ReactNode } from 'react';
import { Plus } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface WorkspaceCreationPanelProps {
  id: string;
  label: string;
  open: boolean;
  canCreate?: boolean;
  onToggle: () => void;
  onClose: () => void;
  children: ReactNode;
}

export function WorkspaceCreationPanel({
  id,
  label,
  open,
  canCreate = true,
  onToggle,
  onClose,
  children
}: WorkspaceCreationPanelProps) {
  const actionRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleOutsideClick(event: PointerEvent) {
      const action = actionRef.current;

      if (
        action &&
        event.target instanceof Node &&
        !action.contains(event.target)
      ) {
        onClose();
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) {
        return;
      }

      const restoreFocus = actionRef.current?.contains(document.activeElement);

      onClose();

      if (restoreFocus) {
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('pointerdown', handleOutsideClick, true);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('pointerdown', handleOutsideClick, true);

      document.removeEventListener('keydown', handleEscape);
    };
  }, [open, onClose]);

  return (
    <div
      ref={actionRef}
      className={
        open ? 'relative min-w-0 w-full desktop:w-auto' : 'relative min-w-0'
      }
    >
      <Button
        ref={triggerRef}
        type="button"
        size="sm"
        disabled={!open && !canCreate}
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
      >
        <Plus aria-hidden="true" />
        {label}
      </Button>

      <div
        id={id}
        hidden={!open}
        className="mt-2 w-full desktop:absolute desktop:top-full desktop:right-0 desktop:z-30 desktop:max-h-[calc(100dvh-8rem)] desktop:w-[22rem] desktop:overflow-y-auto desktop:rounded-xl desktop:shadow-xl"
      >
        {children}
      </div>
    </div>
  );
}
