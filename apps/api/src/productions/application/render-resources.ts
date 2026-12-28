import type { CompositionDocument } from '@kinetik/contracts';
export function renderResources(doc: CompositionDocument) {
  const ids = new Set<string>();
  const groups = doc.mode === 'STATIC' ? doc.pages : doc.scenes;
  for (const group of groups) {
    for (const { element } of group.layers) {
      if (element.visible && 'resourceId' in element.properties)
        ids.add(element.properties.resourceId.toLowerCase());
    }
  }
  if (doc.mode === 'TEMPORAL') {
    for (const track of doc.tracks) {
      if (!track.enabled) continue;
      for (const item of track.items) {
        if ('resourceId' in item) ids.add(item.resourceId.toLowerCase());
        if (
          'element' in item &&
          item.element.visible &&
          'resourceId' in item.element.properties
        )
          ids.add(item.element.properties.resourceId.toLowerCase());
      }
    }
  }
  return doc.resources.filter((resource) => ids.has(resource.id.toLowerCase()));
}
