import type { TemporalCompositionDocument } from './composition-document.schema.js';

import type { CompositionVideoElement } from './composition-temporal-elements.schema.js';

import type {
  CompositionAudioClip,
  CompositionAudioPurpose,
  CompositionSubtitleBlock,
  CompositionSubtitleStyle
} from './composition-tracks.schema.js';

import { getTimeRangeOffsetMs } from './composition-timeline.js';

import {
  evaluateCompositionVisualFrame,
  type CompositionVisualFrame,
  type EvaluatedCompositionVisualLayer
} from './composition-visual-frame.js';

export interface EvaluatedCompositionVideoLayer extends EvaluatedCompositionVisualLayer {
  readonly element: CompositionVideoElement;
  readonly sourceTimeMs: number;
}

export interface EvaluatedCompositionAudioClip {
  readonly trackId: string;
  readonly purpose: CompositionAudioPurpose;
  readonly clip: CompositionAudioClip;
  readonly offsetMs: number;
  readonly sourceTimeMs: number;
}

export interface EvaluatedCompositionSubtitle {
  readonly trackId: string;
  readonly block: CompositionSubtitleBlock;
  readonly style: CompositionSubtitleStyle;
  readonly offsetMs: number;
  readonly activeWordIndex: number | null;
}

export interface CompositionFrame extends CompositionVisualFrame {
  readonly videos: readonly EvaluatedCompositionVideoLayer[];
  readonly audioClips: readonly EvaluatedCompositionAudioClip[];
  readonly subtitles: readonly EvaluatedCompositionSubtitle[];
}

function getActiveSubtitleWordIndex(
  block: CompositionSubtitleBlock,
  offsetMs: number
): number | null {
  const index = block.words.findIndex(
    (word) =>
      getTimeRangeOffsetMs(word.startMs, word.durationMs, offsetMs) !== null
  );

  return index >= 0 ? index : null;
}

/**
 * Evalúa el estado audiovisual de una composición en un instante.
 *
 * No ejecuta motores multimedia, no accede a archivos y no modifica
 * el documento. Los recursos, estilos y propiedades se conservan.
 */
export function evaluateCompositionFrame(
  composition: TemporalCompositionDocument,
  timeMs: number
): CompositionFrame | null {
  const visualFrame = evaluateCompositionVisualFrame(composition, timeMs);

  if (visualFrame === null) {
    return null;
  }

  const videos: EvaluatedCompositionVideoLayer[] = [];
  const audioClips: EvaluatedCompositionAudioClip[] = [];
  const subtitles: EvaluatedCompositionSubtitle[] = [];

  for (const layer of visualFrame.layers) {
    const element = layer.element;

    if (element.type !== 'VIDEO') {
      continue;
    }

    videos.push({
      ...layer,
      element,
      sourceTimeMs: element.properties.sourceStartMs + layer.offsetMs
    });
  }

  for (const track of composition.tracks) {
    if (!track.enabled) {
      continue;
    }

    if (track.type === 'AUDIO') {
      for (const clip of track.items) {
        const offsetMs = getTimeRangeOffsetMs(
          clip.startMs,
          clip.durationMs,
          timeMs
        );

        if (offsetMs === null) {
          continue;
        }

        audioClips.push({
          trackId: track.id,
          purpose: track.purpose,
          clip,
          offsetMs,
          sourceTimeMs: clip.sourceStartMs + offsetMs
        });
      }

      continue;
    }

    if (track.type === 'SUBTITLE') {
      for (const block of track.items) {
        const offsetMs = getTimeRangeOffsetMs(
          block.startMs,
          block.durationMs,
          timeMs
        );

        if (offsetMs === null) {
          continue;
        }

        subtitles.push({
          trackId: track.id,
          block,
          style: track.style,
          offsetMs,
          activeWordIndex: getActiveSubtitleWordIndex(block, offsetMs)
        });
      }
    }
  }

  return {
    ...visualFrame,
    videos,
    audioClips,
    subtitles
  };
}
