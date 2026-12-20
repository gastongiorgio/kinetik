import type {
  CompositionCanvas,
  EvaluatedCompositionSubtitle
} from '@kinetik/contracts';

import { CompositionTextContent } from './composition-element-content';
import { getCompositionElementPosition } from './composition-visual-layout';

interface CompositionSubtitlePreviewProps {
  subtitles: readonly EvaluatedCompositionSubtitle[];
  canvas: CompositionCanvas;
}

/**
 * Representa los bloques activos sobre el contenido audiovisual
 * utilizando sus propiedades originales y sin controles de edición.
 */
export function CompositionSubtitlePreview({
  subtitles,
  canvas
}: CompositionSubtitlePreviewProps) {
  return (
    <>
      {subtitles.map(({ trackId, block, style }) => (
        <div
          key={`${trackId}:${block.id}`}
          data-composition-subtitle-block-id={block.id}
          data-composition-subtitle-track-id={trackId}
          className="pointer-events-none absolute overflow-hidden"
          style={{
            ...getCompositionElementPosition(
              style.transform,
              canvas.width,
              canvas.height
            ),
            opacity: style.opacity
          }}
        >
          <CompositionTextContent
            properties={{
              ...style.textStyle,
              text: block.text
            }}
            canvasWidth={canvas.width}
          />
        </div>
      ))}
    </>
  );
}
