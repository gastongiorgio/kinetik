import {
  compositionDocumentSchema,
  listSafeAreaProfiles,
  type CompositionDocument,
  type StaticCompositionDocument,
  type TemporalCompositionDocument
} from '@kinetik/contracts';

export type InitialCompositionProfile =
  | Pick<StaticCompositionDocument, 'contentType' | 'mode'>
  | Pick<TemporalCompositionDocument, 'contentType' | 'mode'>;

const DEFAULT_CANVAS_WIDTH = 1080;
const DEFAULT_VERTICAL_HEIGHT = 1920;
const DEFAULT_CAROUSEL_HEIGHT = 1350;
export const DEFAULT_SCENE_DURATION_MS = 5000;
const DEFAULT_FPS = 30;
const DEFAULT_BACKGROUND_COLOR = '#FFFFFF';

export function createInitialComposition(
  profile: InitialCompositionProfile,
  createId: () => string = () => crypto.randomUUID()
): CompositionDocument {
  const common = {
    schemaVersion: 1 as const,

    contentType: profile.contentType,

    mode: profile.mode,

    canvas: {
      width: DEFAULT_CANVAS_WIDTH,
      height:
        profile.contentType === 'CAROUSEL'
          ? DEFAULT_CAROUSEL_HEIGHT
          : DEFAULT_VERTICAL_HEIGHT,
      backgroundColor: DEFAULT_BACKGROUND_COLOR
    },

    safeArea: {
      enabled: false,
      margins: {
        top: 0,
        bottom: 0,
        left: 0,
        right: 0
      }
    },

    resources: []
  };

  if (profile.mode === 'STATIC') {
    return compositionDocumentSchema.parse({
      ...common,

      pages: [
        {
          id: createId(),
          name: 'Página 1',
          layers: []
        }
      ],

      output: {
        format: 'PNG'
      }
    });
  }

  return compositionDocumentSchema.parse({
    ...common,

    timing: {
      fps: DEFAULT_FPS
    },

    scenes: [
      {
        id: createId(),
        name: 'Escena 1',
        durationMs: DEFAULT_SCENE_DURATION_MS,
        layers: []
      }
    ],

    tracks: [],

    output: {
      format: 'MP4'
    }
  });
}

export function createEditorComposition(profile: InitialCompositionProfile) {
  const doc = createInitialComposition(profile);
  if (doc.contentType === 'REEL' || doc.contentType === 'STORY') {
    const preset = listSafeAreaProfiles(doc.contentType, doc.canvas).find(
      (p) =>
        p.id ===
        (doc.contentType === 'REEL' ? 'REELS_ORGANIC' : 'STORIES_ORGANIC')
    );
    if (preset)
      doc.safeArea = { enabled: true, margins: { ...preset.margins } };
  }
  return doc;
}
