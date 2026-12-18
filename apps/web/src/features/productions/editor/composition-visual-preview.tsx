import {
  evaluateCompositionVisualFrame,
  type CompositionTemporalElement,
  type MediaAsset,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { CompositionElementContent } from './composition-element-content';

import { getCompositionElementPosition } from './composition-visual-layout';

type CompositionVisualPreviewProps = {
  assets: readonly MediaAsset[];
} & (
  | {
      composition: StaticCompositionDocument;
      pageId: string;
      timeMs?: never;
    }
  | {
      composition: TemporalCompositionDocument;
      timeMs: number;
      pageId?: never;
    }
);

function resolvePreviewElements(
  props: CompositionVisualPreviewProps
): readonly CompositionTemporalElement[] | null {
  const { composition } = props;

  if (composition.mode === 'STATIC') {
    const page = composition.pages.find(
      (candidate) => candidate.id === props.pageId
    );

    if (!page) {
      return null;
    }

    return page.layers
      .map((layer) => layer.element)
      .filter((element) => element.visible);
  }

  if (props.timeMs === undefined) {
    return null;
  }

  const frame = evaluateCompositionVisualFrame(composition, props.timeMs);

  return frame?.layers.map((layer) => layer.element) ?? null;
}

/**
 * Representa una página estática o un instante temporal de una
 * composición sin incorporar controles ni ayudas de edición.
 */
export function CompositionVisualPreview(props: CompositionVisualPreviewProps) {
  const { composition, assets } = props;

  const elements = resolvePreviewElements(props);

  if (elements === null) {
    return null;
  }

  const { width, height, backgroundColor } = composition.canvas;

  return (
    <div
      role="region"
      aria-label="Previsualización de la composición"
      className="relative isolate w-full overflow-hidden"
      style={{
        aspectRatio: `${width} / ${height}`,
        containerType: 'inline-size',
        backgroundColor
      }}
    >
      {elements.map((element) => (
        <div
          key={element.id}
          data-composition-preview-element={element.id}
          className="pointer-events-none absolute overflow-hidden"
          style={{
            ...getCompositionElementPosition(element.transform, width, height),
            opacity: element.opacity
          }}
        >
          <CompositionElementContent
            element={element}
            composition={composition}
            assets={assets}
          />
        </div>
      ))}
    </div>
  );
}
