import type { GalleryItem } from '@/src/types/gallery';
import { addCollectionsToItem, getItemCollections, normalizeGalleryItem } from './collections';

function fallbackFnv1aHash(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i & 255);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `fnv-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function sha256Text(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(text);
      const buf = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback for restricted contexts (e.g. insecure file:// origin)
  }
  return fallbackFnv1aHash(text);
}

/**
 * Computes a 64-bit difference hash (dHash) over a 9x8 grayscale grid.
 * Catches the same photo across formats (PNG vs JPG vs WEBP) or re-compression.
 */
export async function computeVisualHash(src?: string): Promise<string | undefined> {
  if (!src) return undefined;
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    if (!src.startsWith('data:') && !src.startsWith('/')) {
      img.crossOrigin = 'anonymous';
    }

    const timer = window.setTimeout(() => resolve(undefined), 3500);
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const w = 9;
        const h = 8;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        const lum: number[] = [];
        let minL = 255;
        let maxL = 0;

        for (let i = 0; i < data.length; i += 4) {
          const alpha = data[i + 3] / 255;
          const r = data[i] * alpha + 255 * (1 - alpha);
          const g = data[i + 1] * alpha + 255 * (1 - alpha);
          const b = data[i + 2] * alpha + 255 * (1 - alpha);
          const y = 0.299 * r + 0.587 * g + 0.114 * b;
          lum.push(y);
          if (y < minL) minL = y;
          if (y > maxL) maxL = y;
        }

        // Skip flat/solid images so distinct monochrome blocks aren't falsely merged
        if (maxL - minL < 3) {
          resolve(undefined);
          return;
        }

        let hex = '';
        let nibble = 0;
        let bitCount = 0;
        for (let row = 0; row < h; row++) {
          for (let col = 0; col < h; col++) {
            const left = lum[row * w + col];
            const right = lum[row * w + col + 1];
            nibble = (nibble << 1) | (left > right ? 1 : 0);
            bitCount += 1;
            if (bitCount === 4) {
              hex += nibble.toString(16);
              nibble = 0;
              bitCount = 0;
            }
          }
        }
        resolve(hex);
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(undefined);
    };
    img.src = src;
  });
}

export async function computeContentHash(item: Pick<GalleryItem, 'kind' | 'svgCode' | 'src'>): Promise<string | undefined> {
  if (item.svgCode) {
    const normalizedSvg = item.svgCode.replace(/\s+/g, ' ').trim();
    return sha256Text(`svg:${normalizedSvg}`);
  }
  if (item.src) {
    return sha256Text(`src:${item.src.trim()}`);
  }
  return undefined;
}

export async function ensureItemFingerprints(item: GalleryItem): Promise<GalleryItem> {
  const normalized = normalizeGalleryItem(item);
  const contentHash = normalized.contentHash || (await computeContentHash(normalized));
  const visualHash =
    normalized.kind === 'image' && !normalized.visualHash
      ? await computeVisualHash(normalized.src)
      : normalized.visualHash;

  return {
    ...normalized,
    contentHash,
    visualHash,
  };
}

export function hammingDistanceHex(a: string, b: string): number {
  if (a.length !== b.length) return 64;
  let dist = 0;
  for (let i = 0; i < a.length; i++) {
    let xor = parseInt(a[i], 16) ^ parseInt(b[i], 16);
    while (xor > 0) {
      dist += xor & 1;
      xor >>= 1;
    }
  }
  return dist;
}

export function areItemsDuplicate(a: GalleryItem, b: GalleryItem): boolean {
  if (a.id === b.id) return true;
  if (a.contentHash && b.contentHash && a.contentHash === b.contentHash) {
    return true;
  }
  if (a.svgCode && b.svgCode) {
    if (a.svgCode.replace(/\s+/g, ' ').trim() === b.svgCode.replace(/\s+/g, ' ').trim()) {
      return true;
    }
  }
  if (a.src && b.src && a.src.trim() === b.src.trim()) {
    return true;
  }
  if (
    a.kind === 'image' &&
    b.kind === 'image' &&
    a.visualHash &&
    b.visualHash &&
    hammingDistanceHex(a.visualHash, b.visualHash) <= 4
  ) {
    return true;
  }
  return false;
}

export interface IngestDedupResult {
  nextItems: GalleryItem[];
  addedItems: GalleryItem[];
  updatedExistingItems: GalleryItem[];
  skippedCount: number;
  linkedExistingCount: number;
  firstMatchedName?: string;
}

/**
 * Merges incoming items into existing items without creating duplicate photos.
 * If an incoming photo already exists in the library, any new collections on the
 * incoming item are merged onto the existing photo instead of duplicating it.
 */
export async function ingestWithDeduplication(
  rawIncoming: GalleryItem[],
  existingItems: GalleryItem[]
): Promise<IngestDedupResult> {
  const enrichedExisting = await Promise.all(
    existingItems.map((item) => ensureItemFingerprints(item))
  );
  const enrichedIncoming = await Promise.all(
    rawIncoming.map((item) => ensureItemFingerprints(item))
  );

  const working = [...enrichedExisting];
  const addedItems: GalleryItem[] = [];
  const updatedMap = new Map<string, GalleryItem>();
  let skippedCount = 0;
  let linkedExistingCount = 0;
  let firstMatchedName: string | undefined;

  for (const candidate of enrichedIncoming) {
    const matchIndex = working.findIndex((item) => areItemsDuplicate(item, candidate));
    if (matchIndex >= 0) {
      const existing = working[matchIndex];
      if (!firstMatchedName) firstMatchedName = existing.name;
      const incomingCols = getItemCollections(candidate);
      const existingCols = getItemCollections(existing);
      const hasNewCols = incomingCols.some((c) => !existingCols.includes(c));

      if (hasNewCols) {
        const merged = addCollectionsToItem(existing, incomingCols);
        working[matchIndex] = merged;
        updatedMap.set(merged.id, merged);
        linkedExistingCount += 1;
      } else {
        skippedCount += 1;
      }
    } else {
      working.unshift(candidate);
      addedItems.push(candidate);
    }
  }

  return {
    nextItems: working,
    addedItems,
    updatedExistingItems: Array.from(updatedMap.values()),
    skippedCount,
    linkedExistingCount,
    firstMatchedName,
  };
}

export interface LibraryDedupResult {
  uniqueItems: GalleryItem[];
  mergedCount: number;
  removedIds: string[];
}

export async function deduplicateLibrary(existingItems: GalleryItem[]): Promise<LibraryDedupResult> {
  const enriched = await Promise.all(existingItems.map((item) => ensureItemFingerprints(item)));
  const uniqueItems: GalleryItem[] = [];
  const removedIds: string[] = [];
  let mergedCount = 0;

  for (const item of enriched) {
    const matchIdx = uniqueItems.findIndex((kept) => areItemsDuplicate(kept, item));
    if (matchIdx >= 0) {
      const kept = uniqueItems[matchIdx];
      const mergedCols = [...getItemCollections(kept), ...getItemCollections(item)];
      const updated = addCollectionsToItem(
        {
          ...kept,
          starred: kept.starred || item.starred,
          contentHash: kept.contentHash || item.contentHash,
          visualHash: kept.visualHash || item.visualHash,
        },
        mergedCols
      );
      uniqueItems[matchIdx] = updated;
      removedIds.push(item.id);
      mergedCount += 1;
    } else {
      uniqueItems.push(item);
    }
  }

  return {
    uniqueItems,
    mergedCount,
    removedIds,
  };
}
