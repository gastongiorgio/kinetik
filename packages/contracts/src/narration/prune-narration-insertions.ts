import type { TemporalCompositionDocument } from '../compositions/composition-document.schema.js';

/** Remove records of deleted insertions. Preserve the original montage of surviving insertions. */
export function pruneNarrationInsertions(
  document: TemporalCompositionDocument
): TemporalCompositionDocument {
  const records = document.narrationInsertions;
  if (!records?.length) return document;
  const live = new Set<string>();
  for (const track of document.tracks) {
    if (track.type !== 'AUDIO' || track.purpose !== 'NARRATION') continue;
    for (const clip of track.items) {
      if (clip.narrationInsertionId)
        live.add(clip.narrationInsertionId.toLowerCase());
    }
  }
  const remaining = records.filter((record) =>
    live.has(record.narrationInsertionId.toLowerCase())
  );
  return remaining.length === records.length
    ? document
    : { ...document, narrationInsertions: remaining };
}
