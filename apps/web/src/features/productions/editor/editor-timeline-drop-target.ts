export const VERTICAL_DRAG_THRESHOLD_PX = 5;

const TRACK_INSERTION_EDGE_PX = 5;
const TRACK_INSERTION_MARGIN_PX = 18;

export type TimelineTrackDestination =
  | {
      kind: 'existing';
      trackId: string;
    }
  | {
      kind: 'new';
      trackId: string;
      referenceTrackId: string;
      placement: 'above' | 'below';
    };

interface TimelineDropSession {
  ownerId: string;
  originY: number;
  originScrollTop: number;
  viewport: HTMLElement;
  sourceRow: HTMLElement;
  rowCenterOffset: number;
  newTrackId: string | null;
}

interface TimelineDropTarget {
  destination: TimelineTrackDestination | null;
  offsetY: number;
  valid: boolean;
}

export function resolveTimelineTrackTarget(
  session: TimelineDropSession,
  clientY: number,
  trackType: 'OVERLAY' | 'AUDIO',
  sourceItemCount: number
): TimelineDropTarget {
  const unchanged: TimelineDropTarget = {
    destination: null,
    offsetY: 0,
    valid: true
  };

  if (!session.newTrackId) {
    return unchanged;
  }

  const deltaY =
    clientY -
    session.originY +
    session.viewport.scrollTop -
    session.originScrollTop;

  if (Math.abs(deltaY) < VERTICAL_DRAG_THRESHOLD_PX) {
    return unchanged;
  }

  const group = session.sourceRow.parentElement;

  if (!group) {
    return {
      destination: null,
      offsetY: deltaY,
      valid: false
    };
  }

  const rows = Array.from(
    group.querySelectorAll<HTMLElement>(
      `[data-timeline-track-id][data-timeline-track-type="${trackType}"]`
    )
  )
    .map((row) => ({
      rect: row.getBoundingClientRect(),
      trackId: row.dataset.timelineTrackId
    }))
    .filter((candidate) => candidate.trackId && candidate.rect.height > 0);

  const sourceRect = session.sourceRow.getBoundingClientRect();

  const targetY = clientY + session.rowCenterOffset;

  const first = rows[0];
  const last = rows[rows.length - 1];

  if (
    !first ||
    !last ||
    targetY < first.rect.top - TRACK_INSERTION_MARGIN_PX ||
    targetY > last.rect.bottom + TRACK_INSERTION_MARGIN_PX
  ) {
    return {
      destination: null,
      offsetY: deltaY,
      valid: false
    };
  }

  const candidate = rows.find((entry) => targetY <= entry.rect.bottom) ?? last;

  if (!candidate.trackId) {
    return unchanged;
  }

  const above = targetY <= candidate.rect.top + TRACK_INSERTION_EDGE_PX;

  const below = targetY >= candidate.rect.bottom - TRACK_INSERTION_EDGE_PX;

  if (above || below) {
    if (candidate.trackId === session.ownerId && sourceItemCount === 1) {
      return unchanged;
    }

    const targetTop = above
      ? candidate.rect.top - sourceRect.height / 2
      : candidate.rect.bottom - sourceRect.height / 2;

    return {
      destination: {
        kind: 'new',
        trackId: session.newTrackId,
        referenceTrackId: candidate.trackId,
        placement: above ? 'above' : 'below'
      },
      offsetY: targetTop - sourceRect.top,
      valid: true
    };
  }

  if (candidate.trackId === session.ownerId) {
    return unchanged;
  }

  return {
    destination: {
      kind: 'existing',
      trackId: candidate.trackId
    },
    offsetY: candidate.rect.top - sourceRect.top,
    valid: true
  };
}
