import type { GalleryItem } from '@/src/types/gallery';

export function dedupeCollectionNames(names: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of names) {
    const trimmed = (raw || '').trim();
    if (!trimmed || trimmed === '全部' || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function getItemCollections(item: Pick<GalleryItem, 'collection' | 'collections'>): string[] {
  if (Array.isArray(item.collections)) {
    return dedupeCollectionNames(item.collections);
  }
  return dedupeCollectionNames([item.collection]);
}

export function withItemCollections(item: GalleryItem, nextCollections: string[]): GalleryItem {
  const clean = dedupeCollectionNames(nextCollections);
  return {
    ...item,
    collections: clean,
    collection: clean[0] || '',
  };
}

export function normalizeGalleryItem(item: GalleryItem): GalleryItem {
  return withItemCollections(item, getItemCollections(item));
}

export function addCollectionsToItem(item: GalleryItem, toAdd: string[]): GalleryItem {
  return withItemCollections(item, [...getItemCollections(item), ...toAdd]);
}

export function toggleCollectionOnItem(item: GalleryItem, targetCollection: string): GalleryItem {
  const trimmed = targetCollection.trim();
  if (!trimmed) return item;
  const current = getItemCollections(item);
  const next = current.includes(trimmed)
    ? current.filter((c) => c !== trimmed)
    : [...current, trimmed];
  return withItemCollections(item, next);
}

export function removeCollectionFromItem(item: GalleryItem, targetCollection: string): GalleryItem {
  const next = getItemCollections(item).filter((c) => c !== targetCollection);
  return withItemCollections(item, next);
}

export function renameCollectionOnItem(
  item: GalleryItem,
  oldName: string,
  newName: string
): GalleryItem {
  const current = getItemCollections(item);
  if (!current.includes(oldName)) return item;
  const next = current.map((c) => (c === oldName ? newName : c));
  return withItemCollections(item, next);
}

export function formatCollectionsLabel(item: Pick<GalleryItem, 'collection' | 'collections'>): string {
  const cols = getItemCollections(item);
  if (cols.length === 0) return '未归类';
  if (cols.length === 1) return cols[0];
  return `${cols[0]} +${cols.length - 1}`;
}
