import type { CollectionMeta, GalleryItem, LayoutMode } from '@/src/types/gallery';
import { normalizeGalleryItem } from './collections';

const DB_NAME = 'atelier_folio_db';
const DB_VERSION = 1;
const STORE_NAME = 'items';
const SETTINGS_KEY = 'atelier_folio_settings_v2';
const COLLECTIONS_KEY = 'atelier_folio_collections_v1';
const INITIALIZED_KEY = 'atelier_folio_seeded_v1';
const LAST_VERIFIED_KEY = 'picollect_last_verified_v1';

export interface GallerySettings {
  theme: 'light' | 'dark';
  cardSize: number; // 160 to 420 px
  gridGap: number; // 8 to 40 px
  layoutMode: LayoutMode;
  showCheckerboard: boolean;
}

export interface SaveVerificationResult {
  ok: boolean;
  verifiedCount: number;
  persistedGrant: boolean;
  timestamp: number;
  error?: string;
}

const DEFAULT_SETTINGS: GallerySettings = {
  theme: 'light',
  cardSize: 270,
  gridGap: 24,
  layoutMode: 'grid',
  showCheckerboard: false,
};

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return true;
      return await navigator.storage.persist();
    }
  } catch {
    // Ignore unsupported browsers
  }
  return false;
}

export function loadLastVerifiedTimestamp(): number | null {
  try {
    const raw = localStorage.getItem(LAST_VERIFIED_KEY);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num > 0 ? num : null;
  } catch {
    return null;
  }
}

export function loadSettings(): GallerySettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GallerySettings>;
    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      cardSize:
        typeof parsed.cardSize === 'number'
          ? Math.min(420, Math.max(160, parsed.cardSize))
          : DEFAULT_SETTINGS.cardSize,
      gridGap:
        typeof parsed.gridGap === 'number'
          ? Math.min(40, Math.max(8, parsed.gridGap))
          : DEFAULT_SETTINGS.gridGap,
      layoutMode: parsed.layoutMode === 'rail' ? 'rail' : 'grid',
      showCheckerboard: Boolean(parsed.showCheckerboard),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GallerySettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors for preferences
  }
}

export function loadCollections(): CollectionMeta[] {
  try {
    const raw = localStorage.getItem(COLLECTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is CollectionMeta =>
        typeof c === 'object' && c !== null && typeof c.name === 'string' && typeof c.createdAt === 'number'
    );
  } catch {
    return [];
  }
}

export function saveCollections(collections: CollectionMeta[]): void {
  try {
    localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections));
  } catch {
    // Ignore storage quota errors
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadGalleryItems(starterItems: GalleryItem[]): Promise<GalleryItem[]> {
  void requestPersistentStorage();
  try {
    const db = await openDatabase();
    const existing = await new Promise<GalleryItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result as GalleryItem[]);
      req.onerror = () => reject(req.error);
    });

    const alreadySeeded = localStorage.getItem(INITIALIZED_KEY) === 'true';
    if (existing.length === 0 && !alreadySeeded) {
      const normalizedStarters = starterItems.map(normalizeGalleryItem);
      await upsertGalleryItems(normalizedStarters);
      localStorage.setItem(INITIALIZED_KEY, 'true');
      return [...normalizedStarters].sort((a, b) => b.createdAt - a.createdAt);
    }

    return existing.map(normalizeGalleryItem).sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    const fallback = localStorage.getItem('atelier_folio_fallback_items');
    if (fallback) {
      try {
        return (JSON.parse(fallback) as GalleryItem[]).map(normalizeGalleryItem);
      } catch {
        return starterItems.map(normalizeGalleryItem);
      }
    }
    return starterItems.map(normalizeGalleryItem);
  }
}

/**
 * Non-destructive incremental batch write: inserts/updates items without wiping existing records.
 */
export async function upsertGalleryItems(items: GalleryItem[]): Promise<boolean> {
  if (items.length === 0) return true;
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
    localStorage.setItem(INITIALIZED_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}

export async function saveAllGalleryItems(items: GalleryItem[]): Promise<boolean> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const existingKeysReq = store.getAllKeys();
      existingKeysReq.onsuccess = () => {
        const keepIds = new Set(items.map((item) => item.id));
        const existingKeys = existingKeysReq.result as IDBValidKey[];
        for (const key of existingKeys) {
          if (typeof key === 'string' && !keepIds.has(key)) {
            store.delete(key);
          }
        }
        for (const item of items) {
          store.put(item);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
    localStorage.setItem(INITIALIZED_KEY, 'true');
    return true;
  } catch {
    try {
      localStorage.setItem('atelier_folio_fallback_items', JSON.stringify(items));
      return true;
    } catch {
      return false;
    }
  }
}

export async function upsertGalleryItem(item: GalleryItem): Promise<boolean> {
  return upsertGalleryItems([item]);
}

export async function deleteGalleryItemById(id: string): Promise<boolean> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Flushes all items & collections atomically, requests persistent browser storage,
 * and reads back stored IDs to verify integrity on disk.
 */
export async function verifyAndConfirmSave(
  items: GalleryItem[],
  collections: CollectionMeta[]
): Promise<SaveVerificationResult> {
  const timestamp = Date.now();
  try {
    saveCollections(collections);
    const persistedGrant = await requestPersistentStorage();
    const ok = await saveAllGalleryItems(items);
    if (!ok) {
      return {
        ok: false,
        verifiedCount: 0,
        persistedGrant,
        timestamp,
        error: '本地存储空间不足或被浏览器限制',
      };
    }

    const db = await openDatabase();
    const verifiedKeys = await new Promise<Set<string>>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result as unknown[]).map(String)));
      req.onerror = () => reject(req.error);
    });

    const missing = items.filter((item) => !verifiedKeys.has(item.id));
    if (missing.length > 0) {
      return {
        ok: false,
        verifiedCount: verifiedKeys.size,
        persistedGrant,
        timestamp,
        error: `有 ${missing.length} 件藏品未成功写入本地库`,
      };
    }

    localStorage.setItem(LAST_VERIFIED_KEY, String(timestamp));
    return {
      ok: true,
      verifiedCount: verifiedKeys.size,
      persistedGrant,
      timestamp,
    };
  } catch (err) {
    return {
      ok: false,
      verifiedCount: 0,
      persistedGrant: false,
      timestamp,
      error: err instanceof Error ? err.message : '保存校验失败',
    };
  }
}
