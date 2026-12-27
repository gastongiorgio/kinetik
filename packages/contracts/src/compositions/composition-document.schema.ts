import { z } from 'zod';

import {
  staticCompositionFoundationSchema,
  temporalCompositionFoundationSchema
} from './composition-foundation.schema.js';

import {
  compositionResourcesSchema,
  type CompositionResourceMediaType,
  type CompositionResourceReference
} from './composition-resources.schema.js';

import { compositionSafeAreaSchema } from './composition-safe-area.schema.js';

import {
  compositionPagesSchema,
  compositionScenesSchema
} from './composition-structure.schema.js';

import { type CompositionTemporalElement } from './composition-temporal-elements.schema.js';

import { narrationInsertionsSchema } from '../narration/narration-insertion.schema.js';

import {
  compositionTracksSchema,
  type CompositionAudioClip
} from './composition-tracks.schema.js';

const compositionDocumentShape = {
  resources: compositionResourcesSchema,
  safeArea: compositionSafeAreaSchema
};

const staticDocumentStructureSchema = staticCompositionFoundationSchema.extend({
  ...compositionDocumentShape,
  pages: compositionPagesSchema
});

const temporalDocumentStructureSchema =
  temporalCompositionFoundationSchema.extend({
    ...compositionDocumentShape,
    scenes: compositionScenesSchema,
    tracks: compositionTracksSchema,
    narrationInsertions: narrationInsertionsSchema.optional()
  });

type CompositionDocumentStructure =
  | z.infer<typeof staticDocumentStructureSchema>
  | z.infer<typeof temporalDocumentStructureSchema>;

type ValidationPath = (string | number)[];

type ResourceTimeRange = {
  sourceStartMs: number;
  durationMs: number;
};

type ResourceValidator = (
  resourceId: string,
  expectedMediaType: CompositionResourceMediaType,
  path: ValidationPath,
  timeRange?: ResourceTimeRange
) => void;

function createResourceValidator(
  resources: readonly CompositionResourceReference[],
  ctx: z.RefinementCtx
): ResourceValidator {
  const resourceById = new Map(
    resources.map((resource) => [resource.id.toLowerCase(), resource])
  );

  return (resourceId, expectedMediaType, path, timeRange) => {
    const resource = resourceById.get(resourceId.toLowerCase());

    if (resource === undefined) {
      ctx.addIssue({
        code: 'custom',
        path,
        message:
          'Referenced resource does not exist in the composition catalog.'
      });

      return;
    }

    if (resource.mediaType !== expectedMediaType) {
      ctx.addIssue({
        code: 'custom',
        path,
        message: `Referenced resource must have media type ${expectedMediaType}.`
      });

      return;
    }

    if (
      timeRange !== undefined &&
      resource.mediaType !== 'IMAGE' &&
      resource.durationMs !== null &&
      (timeRange.sourceStartMs >= resource.durationMs ||
        timeRange.durationMs > resource.durationMs - timeRange.sourceStartMs)
    ) {
      ctx.addIssue({
        code: 'custom',
        path,
        message: 'Media source range exceeds the known resource duration.'
      });
    }
  };
}

function validateVisualResource(
  element: CompositionTemporalElement,
  path: ValidationPath,
  validateResource: ResourceValidator,
  durationMs?: number
): void {
  if (element.type === 'IMAGE') {
    validateResource(element.properties.resourceId, 'IMAGE', [
      ...path,
      'properties',
      'resourceId'
    ]);

    return;
  }

  if (element.type === 'VIDEO') {
    validateResource(
      element.properties.resourceId,
      'VIDEO',
      [...path, 'properties', 'resourceId'],
      durationMs === undefined
        ? undefined
        : {
            sourceStartMs: element.properties.sourceStartMs,
            durationMs
          }
    );
  }
}

function validateTrackTimeRange(
  startMs: number,
  durationMs: number,
  totalDurationMs: number,
  path: ValidationPath,
  ctx: z.RefinementCtx
): void {
  if (!Number.isSafeInteger(totalDurationMs)) {
    return;
  }

  if (startMs >= totalDurationMs) {
    ctx.addIssue({
      code: 'custom',
      path: [...path, 'startMs'],
      message: 'Track item must start before the end of the composition.'
    });

    return;
  }

  if (durationMs > totalDurationMs - startMs) {
    ctx.addIssue({
      code: 'custom',
      path: [...path, 'durationMs'],
      message: 'Track item must not extend beyond the composition duration.'
    });
  }
}

function validateDocument(
  document: CompositionDocumentStructure,
  ctx: z.RefinementCtx
): void {
  const validateResource = createResourceValidator(document.resources, ctx);

  if (document.mode === 'STATIC') {
    for (const [pageIndex, page] of document.pages.entries()) {
      for (const [layerIndex, layer] of page.layers.entries()) {
        validateVisualResource(
          layer.element,
          ['pages', pageIndex, 'layers', layerIndex, 'element'],
          validateResource
        );
      }
    }

    return;
  }

  const sceneIds = new Set<string>();

  let totalDurationMs = 0;

  for (const [sceneIndex, scene] of document.scenes.entries()) {
    sceneIds.add(scene.id.toLowerCase());

    totalDurationMs += scene.durationMs;

    for (const [layerIndex, layer] of scene.layers.entries()) {
      sceneIds.add(layer.element.id.toLowerCase());

      validateVisualResource(
        layer.element,
        ['scenes', sceneIndex, 'layers', layerIndex, 'element'],
        validateResource,
        layer.durationMs
      );
    }
  }

  function validateTrackId(id: string, path: ValidationPath): void {
    if (sceneIds.has(id.toLowerCase())) {
      ctx.addIssue({
        code: 'custom',
        path,
        message:
          'Track identifiers must not collide with scene or scene element identifiers.'
      });
    }
  }

  const audioClips = new Map<string, CompositionAudioClip>();
  for (const track of document.tracks) {
    if (track.type === 'AUDIO') {
      for (const clip of track.items)
        audioClips.set(clip.id.toLowerCase(), clip);
    }
  }
  const resources = new Map(
    document.resources.map((resource) => [resource.id.toLowerCase(), resource])
  );

  // A baseline describes the original montage and can reference clips since removed.
  // Live clips must continue to match the persisted source.
  const insertionResources = new Map<string, string>();
  for (const track of document.tracks) {
    if (track.type !== 'AUDIO' || track.purpose !== 'NARRATION') continue;
    for (const clip of track.items) {
      if (clip.narrationInsertionId)
        insertionResources.set(
          clip.narrationInsertionId.toLowerCase(),
          clip.resourceId.toLowerCase()
        );
    }
  }
  for (const [index, record] of (
    document.narrationInsertions ?? []
  ).entries()) {
    const resourceId = insertionResources.get(
      record.narrationInsertionId.toLowerCase()
    );
    const path = ['narrationInsertions', index];
    if (resourceId === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, 'narrationInsertionId'],
        message:
          'Narration insertion record must reference a live narration clip.'
      });
      continue;
    }
    const resource = resources.get(resourceId);
    if (
      resource?.mediaType !== 'AUDIO' ||
      resource.assetFileId?.toLowerCase() !==
        record.origin.assetFileId.toLowerCase() ||
      resource.checksum.toLowerCase() !== record.origin.checksum.toLowerCase()
    ) {
      ctx.addIssue({
        code: 'custom',
        path: [...path, 'origin'],
        message:
          'Narration insertion source must match the live audio resource.'
      });
    }
  }

  for (const [trackIndex, track] of document.tracks.entries()) {
    const trackPath = ['tracks', trackIndex];

    if (track.type === 'SUBTITLE' && track.narrationLink) {
      const link = track.narrationLink;
      const clip = audioClips.get(link.clipId.toLowerCase());
      const source = clip && resources.get(clip.resourceId.toLowerCase());
      if (
        !clip ||
        source?.mediaType !== 'AUDIO' ||
        source.assetFileId?.toLowerCase() !== link.assetFileId.toLowerCase() ||
        source.checksum.toLowerCase() !== link.checksum.toLowerCase() ||
        (source.durationMs !== null && source.durationMs !== link.durationMs) ||
        clip.durationMs > link.durationMs - clip.sourceStartMs
      ) {
        ctx.addIssue({
          code: 'custom',
          path: [...trackPath, 'narrationLink'],
          message:
            'Subtitle link must reference the original audio clip and file.'
        });
      }
    }

    validateTrackId(track.id, [...trackPath, 'id']);

    for (const [itemIndex, item] of track.items.entries()) {
      const itemPath = [...trackPath, 'items', itemIndex];

      validateTrackTimeRange(
        item.startMs,
        item.durationMs,
        totalDurationMs,
        itemPath,
        ctx
      );

      if ('element' in item) {
        validateTrackId(item.element.id, [...itemPath, 'element', 'id']);

        validateVisualResource(
          item.element,
          [...itemPath, 'element'],
          validateResource,
          item.durationMs
        );

        continue;
      }

      validateTrackId(item.id, [...itemPath, 'id']);

      if ('resourceId' in item) {
        validateResource(
          item.resourceId,
          'AUDIO',
          [...itemPath, 'resourceId'],
          {
            sourceStartMs: item.sourceStartMs,
            durationMs: item.durationMs
          }
        );
      }
    }
  }
}

export const staticCompositionDocumentSchema =
  staticDocumentStructureSchema.superRefine(validateDocument);

export const temporalCompositionDocumentSchema =
  temporalDocumentStructureSchema.superRefine(validateDocument);

export const compositionDocumentSchema = z.discriminatedUnion('mode', [
  staticCompositionDocumentSchema,
  temporalCompositionDocumentSchema
]);

export type StaticCompositionDocument = z.infer<
  typeof staticCompositionDocumentSchema
>;

export type TemporalCompositionDocument = z.infer<
  typeof temporalCompositionDocumentSchema
>;

export type CompositionDocument = z.infer<typeof compositionDocumentSchema>;
