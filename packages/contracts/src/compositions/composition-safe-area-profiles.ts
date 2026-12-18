import type { ContentType } from '../productions/production.schema.js';

import type { CanvasDimensions } from './composition-safe-area-geometry.js';

import type {
  CompositionSafeArea,
  CompositionSafeAreaMargins
} from './composition-safe-area.schema.js';

export type SafeAreaProfileId =
  | 'REELS_ORGANIC'
  | 'STORIES_ORGANIC'
  | 'CAROUSEL_ORGANIC'
  | 'INSTAGRAM_VERTICAL_CONSERVATIVE'
  | 'DESIGN_5_PERCENT';

export interface SafeAreaProfile {
  id: SafeAreaProfileId;
  margins: CompositionSafeAreaMargins;
}

const VERTICAL_ASPECT_RATIO = 9 / 16;
const ASPECT_RATIO_TOLERANCE = 0.01;
const MARGIN_EPSILON = 0.000000001;

const marginSides = ['top', 'bottom', 'left', 'right'] as const;

function supportsVerticalProfile(
  contentType: ContentType,
  canvas: CanvasDimensions
): boolean {
  if (contentType !== 'REEL' && contentType !== 'STORY') {
    return false;
  }

  const aspectRatio = canvas.width / canvas.height;

  return (
    Math.abs(aspectRatio - VERTICAL_ASPECT_RATIO) <=
    VERTICAL_ASPECT_RATIO * ASPECT_RATIO_TOLERANCE
  );
}

export function listSafeAreaProfiles(
  contentType: ContentType,
  canvas: CanvasDimensions
): SafeAreaProfile[] {
  const profiles: SafeAreaProfile[] = [];

  if (supportsVerticalProfile(contentType, canvas)) {
    if (contentType === 'REEL') {
      // Kinetik's preferred organic Reels profile.
      // Reference margins for a 1080 x 1920 canvas.
      // User-defined recommendation, not a platform guarantee.
      profiles.push({
        id: 'REELS_ORGANIC',
        margins: {
          top: 80 / 1920,
          bottom: 400 / 1920,
          left: 60 / 1080,
          right: 160 / 1080
        }
      });
    }

    if (contentType === 'STORY') {
      // Practical organic Stories reference.
      // https://marketkithub.com/instagram-stories-safe-zone
      // Not an official Instagram publication requirement.
      profiles.push({
        id: 'STORIES_ORGANIC',
        margins: {
          top: 250 / 1920,
          bottom: 340 / 1920,
          left: 60 / 1080,
          right: 60 / 1080
        }
      });
    }

    // Conservative reference based on Meta Ads Guide
    // for Instagram Reels and Stories, reviewed 2026-12-18.
    // This is not a guarantee for organic content.
    //
    // https://www.facebook.com/business/ads-guide/update/video/instagram-reels
    // https://www.facebook.com/business/ads-guide/update/video/instagram-story
    profiles.push({
      id: 'INSTAGRAM_VERTICAL_CONSERVATIVE',
      margins: {
        top: 0.14,
        bottom: 0.35,
        left: 0.06,
        right: 0.06
      }
    });
  }

  if (contentType === 'CAROUSEL') {
    // Reference: 80 px on every edge of a 1080 x 1350 slide.
    // https://wavegrain.com/blog/instagram-carousel-size

    const gridVisibleWidth = Math.min(canvas.width, canvas.height * (3 / 4));

    const gridCrop = (canvas.width - gridVisibleWidth) / 2;

    const horizontalMargin = Math.max(
      80 / 1080,
      (gridCrop + gridVisibleWidth * (40 / 1080)) / canvas.width
    );

    profiles.push({
      id: 'CAROUSEL_ORGANIC',
      margins: {
        top: 80 / 1350,
        bottom: 80 / 1350,
        left: horizontalMargin,
        right: horizontalMargin
      }
    });
  }

  // Kinetik editorial design recommendation.
  // Not a platform-specific publication requirement.
  profiles.push({
    id: 'DESIGN_5_PERCENT',
    margins: {
      top: 0.05,
      bottom: 0.05,
      left: 0.05,
      right: 0.05
    }
  });

  return profiles;
}

export function matchSafeAreaProfile(
  contentType: ContentType,
  canvas: CanvasDimensions,
  margins: CompositionSafeAreaMargins
): SafeAreaProfileId | null {
  const profile = listSafeAreaProfiles(contentType, canvas).find((candidate) =>
    marginSides.every(
      (side) =>
        Math.abs(candidate.margins[side] - margins[side]) <= MARGIN_EPSILON
    )
  );

  return profile?.id ?? null;
}

export function applySafeAreaProfile(
  safeArea: CompositionSafeArea,
  contentType: ContentType,
  canvas: CanvasDimensions,
  profileId: SafeAreaProfileId
): CompositionSafeArea | null {
  const profile = listSafeAreaProfiles(contentType, canvas).find(
    (candidate) => candidate.id === profileId
  );

  if (!profile) {
    return null;
  }

  if (
    matchSafeAreaProfile(contentType, canvas, safeArea.margins) === profileId
  ) {
    return safeArea;
  }

  // Store the actual margins rather than a reference to
  // a profile that may change in a future release.
  return {
    ...safeArea,
    margins: {
      ...profile.margins
    }
  };
}
