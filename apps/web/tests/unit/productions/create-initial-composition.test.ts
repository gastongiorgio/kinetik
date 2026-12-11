import {
  compositionDocumentSchema,
  createProductionDraftSchema
} from '@kinetik/contracts';

import { describe, expect, it, vi } from 'vitest';

import {
  createInitialComposition,
  type InitialCompositionProfile
} from '@/features/productions/create-initial-composition';

const containerId = '550e8400-e29b-41d4-a716-446655440001';

interface ProfileCase {
  name: string;
  profile: InitialCompositionProfile;
  height: number;
}

const profiles: ProfileCase[] = [
  {
    name: 'reel',
    profile: {
      contentType: 'REEL',
      mode: 'TEMPORAL'
    },
    height: 1920
  },
  {
    name: 'static story',
    profile: {
      contentType: 'STORY',
      mode: 'STATIC'
    },
    height: 1920
  },
  {
    name: 'animated story',
    profile: {
      contentType: 'STORY',
      mode: 'TEMPORAL'
    },
    height: 1920
  },
  {
    name: 'carousel',
    profile: {
      contentType: 'CAROUSEL',
      mode: 'STATIC'
    },
    height: 1350
  }
];

describe('createInitialComposition', () => {
  it.each(profiles)(
    'creates the expected initial document for $name',
    ({ profile, height }) => {
      const createId = vi.fn(() => containerId);

      const composition = createInitialComposition(profile, createId);

      const common = {
        schemaVersion: 1,
        contentType: profile.contentType,
        mode: profile.mode,
        canvas: {
          width: 1080,
          height,
          backgroundColor: '#FFFFFF'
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
        expect(composition).toEqual({
          ...common,
          pages: [
            {
              id: containerId,
              name: 'Página 1',
              layers: []
            }
          ],
          output: {
            format: 'PNG'
          }
        });
      } else {
        expect(composition).toEqual({
          ...common,
          timing: {
            fps: 30
          },
          scenes: [
            {
              id: containerId,
              name: 'Escena 1',
              durationMs: 5000,
              layers: []
            }
          ],
          tracks: [],
          output: {
            format: 'MP4'
          }
        });
      }

      expect(createId).toHaveBeenCalledTimes(1);
    }
  );

  it.each(profiles)(
    'produces a valid serializable draft for $name',
    ({ profile }) => {
      const composition = createInitialComposition(profile, () => containerId);

      const restored: unknown = JSON.parse(JSON.stringify(composition));

      expect(compositionDocumentSchema.parse(restored)).toEqual(composition);

      expect(
        createProductionDraftSchema.parse({
          composition: restored
        })
      ).toEqual({
        composition
      });
    }
  );

  it.each(profiles)(
    'generates independent identifiers and documents for $name',
    ({ profile, height }) => {
      const first = createInitialComposition(profile);

      const second = createInitialComposition(profile);

      expect(first).not.toBe(second);

      expect(first.canvas).not.toBe(second.canvas);

      expect(first.safeArea).not.toBe(second.safeArea);

      expect(first.safeArea.margins).not.toBe(second.safeArea.margins);

      expect(first.resources).not.toBe(second.resources);

      expect(first.output).not.toBe(second.output);

      first.canvas.width = 720;

      first.canvas.height = 1280;

      first.canvas.backgroundColor = '#000000';

      first.safeArea.enabled = true;

      first.safeArea.margins.top = 0.1;

      expect(second.canvas).toEqual({
        width: 1080,
        height,
        backgroundColor: '#FFFFFF'
      });

      expect(second.safeArea).toEqual({
        enabled: false,
        margins: {
          top: 0,
          bottom: 0,
          left: 0,
          right: 0
        }
      });

      if (first.mode === 'STATIC' && second.mode === 'STATIC') {
        expect(first.pages).not.toBe(second.pages);

        expect(first.pages[0].id).not.toBe(second.pages[0].id);

        expect(first.pages[0].layers).not.toBe(second.pages[0].layers);

        first.pages[0].name = 'Página modificada';

        expect(second.pages[0].name).toBe('Página 1');

        return;
      }

      if (first.mode === 'TEMPORAL' && second.mode === 'TEMPORAL') {
        expect(first.scenes).not.toBe(second.scenes);

        expect(first.scenes[0].id).not.toBe(second.scenes[0].id);

        expect(first.scenes[0].layers).not.toBe(second.scenes[0].layers);

        expect(first.tracks).not.toBe(second.tracks);

        expect(first.timing).not.toBe(second.timing);

        first.scenes[0].name = 'Escena modificada';

        first.scenes[0].durationMs = 10000;

        first.timing.fps = 60;

        expect(second.scenes[0].name).toBe('Escena 1');

        expect(second.scenes[0].durationMs).toBe(5000);

        expect(second.timing.fps).toBe(30);

        return;
      }

      throw new Error('Unexpected composition modes');
    }
  );

  it.each([
    {
      contentType: 'REEL',
      mode: 'STATIC'
    },
    {
      contentType: 'CAROUSEL',
      mode: 'TEMPORAL'
    },
    {
      contentType: 'STORY',
      mode: 'UNKNOWN'
    },
    {
      contentType: 'VIDEO',
      mode: 'TEMPORAL'
    }
  ])('rejects an invalid runtime profile %#', (profile) => {
    expect(() =>
      createInitialComposition(
        profile as unknown as InitialCompositionProfile,
        () => containerId
      )
    ).toThrow();
  });

  it.each(['STATIC', 'TEMPORAL'] as const)(
    'rejects invalid generated identifiers in %s mode',
    (mode) => {
      expect(() =>
        createInitialComposition(
          {
            contentType: 'STORY',
            mode
          },
          () => 'invalid-uuid'
        )
      ).toThrow();
    }
  );
});
