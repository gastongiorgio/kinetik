import {
  evaluateCompositionFrame,
  type CompositionFrame,
  type CompositionTemporalElement,
  type EvaluatedCompositionSubtitle,
  type MediaAsset,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

import { CompositionElementContent } from './composition-element-content';
import { CompositionSubtitlePreview } from './composition-subtitle-preview';

import { getCompositionElementPosition } from './composition-visual-layout';

import {
  createCompositionVideoPlaybackTargets,
  type VideoPlaybackTarget
} from './composition-video-playback';

type CompositionVisualPreviewProps = {
  assets: readonly MediaAsset[];
  isPlaying?: boolean;
} & (
  | {
      composition: StaticCompositionDocument;
      pageId: string;
      timeMs?: never;
      frame?: never;
    }
  | ({
      composition: TemporalCompositionDocument;
      pageId?: never;
    } & (
      | { timeMs: number; frame?: never }
      | { frame: CompositionFrame | null; timeMs?: never }
    ))
);

interface PreviewContent {
  subtitles: readonly EvaluatedCompositionSubtitle[];
  elements: readonly CompositionTemporalElement[];
  videoPlaybackTargets: ReadonlyMap<string, VideoPlaybackTarget>;
}

function resolvePreviewContent(
  props: CompositionVisualPreviewProps
): PreviewContent | null {
  const { composition } = props;

  if (composition.mode === 'STATIC') {
    const page = composition.pages.find(
      (candidate) => candidate.id === props.pageId
    );

    if (!page) {
      return null;
    }

    return {
      elements: page.layers
        .map((layer) => layer.element)
        .filter((element) => element.visible),
      subtitles: [],
      videoPlaybackTargets: new Map<string, VideoPlaybackTarget>()
    };
  }

  const frame =
    props.frame !== undefined
      ? props.frame
      : props.timeMs !== undefined
        ? evaluateCompositionFrame(composition, props.timeMs)
        : null;

  if (frame === null) {
    return null;
  }

  return {
    elements: frame.layers.map((layer) => layer.element),
    subtitles: frame.subtitles,
    videoPlaybackTargets: createCompositionVideoPlaybackTargets(
      frame,
      props.isPlaying ?? false
    )
  };
}

/**
 * Representa una página estática o un instante temporal de una
 * composición sin incorporar controles ni ayudas de edición.
 */
export function CompositionVisualPreview(props: CompositionVisualPreviewProps) {
  const { composition, assets } = props;

  const content = resolvePreviewContent(props);

  if (content === null) {
    return null;
  }

  const { elements, subtitles, videoPlaybackTargets } = content;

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
            videoTarget={videoPlaybackTargets.get(element.id)}
          />
        </div>
      ))}

      <CompositionSubtitlePreview
        subtitles={subtitles}
        canvas={composition.canvas}
      />
    </div>
  );
}
