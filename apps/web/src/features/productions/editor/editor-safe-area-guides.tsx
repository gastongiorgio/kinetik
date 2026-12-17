import type { CompositionSafeAreaMargins } from '@kinetik/contracts';

interface EditorSafeAreaGuidesProps {
  margins: CompositionSafeAreaMargins;
}

const horizontalClassName =
  'absolute inset-x-0 border-t border-dashed border-selected-border';

const verticalClassName =
  'absolute inset-y-0 border-l border-dashed border-selected-border';

export function EditorSafeAreaGuides({ margins }: EditorSafeAreaGuidesProps) {
  return (
    <div
      data-testid="safe-area-guides"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-5"
    >
      <div
        data-testid="safe-area-guide-top"
        className={horizontalClassName}
        style={{ top: `${margins.top * 100}%` }}
      />

      <div
        data-testid="safe-area-guide-bottom"
        className={horizontalClassName}
        style={{ bottom: `${margins.bottom * 100}%` }}
      />

      <div
        data-testid="safe-area-guide-left"
        className={verticalClassName}
        style={{ left: `${margins.left * 100}%` }}
      />

      <div
        data-testid="safe-area-guide-right"
        className={verticalClassName}
        style={{ right: `${margins.right * 100}%` }}
      />
    </div>
  );
}
