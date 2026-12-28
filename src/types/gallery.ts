export type AssetKind = 'icon' | 'image';

export type AssetFormat = 'SVG' | 'PNG' | 'JPG' | 'WEBP' | 'URL';

export type FilterCategory = 'all' | 'icon' | 'image' | 'collections' | 'starred';

export type LayoutMode = 'grid' | 'rail';

export interface GalleryItem {
  id: string;
  name: string;
  kind: AssetKind;
  format: AssetFormat;
  src?: string;
  svgCode?: string;
  dimensions?: string;
  /** Primary/legacy single collection label kept in sync with collections[0] */
  collection: string;
  /** Full list of collections this asset belongs to (supports 1-to-many membership) */
  collections?: string[];
  /** Normalized content digest for exact duplicate detection */
  contentHash?: string;
  /** 64-bit perceptual difference hash (16 hex chars) for cross-format photo deduplication */
  visualHash?: string;
  starred: boolean;
  createdAt: number;
}

export interface CollectionMeta {
  name: string;
  createdAt: number;
}
