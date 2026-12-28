import {
  ArrowLeft,
  Check,
  CheckSquare,
  ClipboardPaste,
  CopyCheck,
  Download,
  FolderPlus,
  FolderUp,
  GalleryHorizontalEnd,
  Grid,
  LayoutGrid,
  Maximize2,
  Moon,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AddAssetModal } from '@/src/components/AddAssetModal';
import { CollectionGallery, type CollectionSummary } from '@/src/components/CollectionGallery';
import { CreateCollectionModal } from '@/src/components/CreateCollectionModal';
import { DeleteCollectionModal } from '@/src/components/DeleteCollectionModal';
import { HorizontalRail } from '@/src/components/HorizontalRail';
import { LightboxModal } from '@/src/components/LightboxModal';
import { OfflineIndicator, PWAInstallButton } from '@/src/components/PWAInstallButton';
import { SpecimenCard } from '@/src/components/SpecimenCard';
import { TopBar } from '@/src/components/TopBar';
import { STARTER_ITEMS } from '@/src/data/starterItems';
import type { CollectionMeta, FilterCategory, GalleryItem, LayoutMode } from '@/src/types/gallery';
import {
  addCollectionsToItem,
  getItemCollections,
  normalizeGalleryItem,
  renameCollectionOnItem,
  removeCollectionFromItem,
  withItemCollections,
} from '@/src/utils/collections';
import { deduplicateLibrary, ingestWithDeduplication } from '@/src/utils/dedup';
import {
  parseClipboardDataToItems,
  parseFileToGalleryItem,
  readNavigatorClipboardItems,
} from '@/src/utils/fileImport';
import { exportStandaloneHtmlApp } from '@/src/utils/standaloneExport';
import {
  deleteGalleryItemById,
  loadCollections,
  loadGalleryItems,
  loadLastVerifiedTimestamp,
  loadSettings,
  saveAllGalleryItems,
  saveCollections,
  saveSettings,
  upsertGalleryItem,
  upsertGalleryItems,
  verifyAndConfirmSave,
} from '@/src/utils/storage';

const CATEGORY_LABELS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'icon', label: '图标' },
  { id: 'image', label: '图片' },
  { id: 'collections', label: '合集' },
  { id: 'starred', label: '收藏' },
];

export default function App() {
  const initialSettings = useMemo(() => loadSettings(), []);
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [customCollections, setCustomCollections] = useState<CollectionMeta[]>(() => loadCollections());
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>('all');
  const [activeCollectionDetail, setActiveCollectionDetail] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCollection, setSelectedCollection] = useState<string>('全部');
  const [cardSize, setCardSize] = useState<number>(initialSettings.cardSize);
  const [gridGap, setGridGap] = useState<number>(initialSettings.gridGap);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(initialSettings.layoutMode);
  const [theme, setTheme] = useState<'light' | 'dark'>(initialSettings.theme);
  const [showCheckerboard, setShowCheckerboard] = useState<boolean>(initialSettings.showCheckerboard);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isPageDragging, setIsPageDragging] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pendingSaveCount, setPendingSaveCount] = useState(0);
  const [isVerifyingSave, setIsVerifyingSave] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [lastVerifiedAt, setLastVerifiedAt] = useState<number | null>(() => loadLastVerifiedTimestamp());
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const [isCreateCollectionOpen, setIsCreateCollectionOpen] = useState(false);
  const [collectionModalPresetTarget, setCollectionModalPresetTarget] = useState<string | null>(null);
  const [deletingCollectionName, setDeletingCollectionName] = useState<string | null>(null);
  const [batchTargetCollection, setBatchTargetCollection] = useState<string>('__new__');
  const [batchNewCollectionName, setBatchNewCollectionName] = useState('');

  const toastTimerRef = useRef<number | null>(null);
  const dragCounterRef = useRef(0);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<GalleryItem[]>([]);
  const [isDeduplicating, setIsDeduplicating] = useState(false);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveSettings({ theme, cardSize, gridGap, layoutMode, showCheckerboard });
  }, [theme, cardSize, gridGap, layoutMode, showCheckerboard]);

  useEffect(() => {
    saveCollections(customCollections);
  }, [customCollections]);

  useEffect(() => {
    if (!isVerifyingSave && !saveError) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isVerifyingSave, saveError]);

  useEffect(() => {
    let active = true;
    loadGalleryItems(STARTER_ITEMS)
      .then((loaded) => {
        if (active) {
          setItems(loaded);
          setIsLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setItems(STARTER_ITEMS);
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCategoryChange = useCallback((category: FilterCategory) => {
    setActiveCategory(category);
    if (category !== 'collections') {
      setActiveCollectionDetail(null);
    }
  }, []);

  // All collection names derived from items + manually created collections
  const allCollectionNames = useMemo(() => {
    const map = new Set<string>();
    for (const item of items) {
      for (const col of getItemCollections(item)) {
        map.add(col);
      }
    }
    for (const col of customCollections) {
      if (col.name) map.add(col.name);
    }
    return Array.from(map);
  }, [items, customCollections]);

  useEffect(() => {
    if (
      batchTargetCollection !== '__new__' &&
      !allCollectionNames.includes(batchTargetCollection)
    ) {
      setBatchTargetCollection(allCollectionNames[0] || '__new__');
    }
  }, [allCollectionNames, batchTargetCollection]);

  const selectedItemIdSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);

  const filterCollections = useMemo(() => ['全部', ...allCollectionNames], [allCollectionNames]);

  const collectionSummaries = useMemo<CollectionSummary[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    return allCollectionNames
      .filter((name) => !query || name.toLowerCase().includes(query))
      .map((name) => {
        const groupItems = items.filter((item) => getItemCollections(item).includes(name));
        return {
          name,
          items: groupItems,
          iconCount: groupItems.filter((i) => i.kind === 'icon').length,
          imageCount: groupItems.filter((i) => i.kind === 'image').length,
        };
      });
  }, [allCollectionNames, items, searchQuery]);

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const itemCols = getItemCollections(item);
      if (activeCategory === 'collections') {
        if (activeCollectionDetail && !itemCols.includes(activeCollectionDetail)) return false;
      } else {
        if (activeCategory === 'icon' && item.kind !== 'icon') return false;
        if (activeCategory === 'image' && item.kind !== 'image') return false;
        if (activeCategory === 'starred' && !item.starred) return false;
        if (selectedCollection !== '全部' && !itemCols.includes(selectedCollection)) return false;
      }
      if (query) {
        const hay = `${item.name} ${itemCols.join(' ')} ${item.format}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [items, activeCategory, activeCollectionDetail, selectedCollection, searchQuery]);

  const selectedIndex = useMemo(
    () => (selectedId ? filteredItems.findIndex((item) => item.id === selectedId) : -1),
    [filteredItems, selectedId]
  );

  const selectedItem = selectedIndex >= 0 ? filteredItems[selectedIndex] : null;

  const ensureCollectionRegistered = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setCustomCollections((prev) => {
      if (prev.some((c) => c.name === trimmed)) return prev;
      return [{ name: trimmed, createdAt: Date.now() }, ...prev];
    });
  }, []);

  const handleAddItems = useCallback(
    async (newItems: GalleryItem[]) => {
      if (newItems.length === 0) return;
      const result = await ingestWithDeduplication(newItems, itemsRef.current);

      for (const item of [...result.addedItems, ...result.updatedExistingItems]) {
        for (const col of getItemCollections(item)) {
          ensureCollectionRegistered(col);
        }
      }

      const toPersist = [...result.addedItems, ...result.updatedExistingItems];
      if (toPersist.length > 0) {
        itemsRef.current = result.nextItems;
        setItems(result.nextItems);
        setPendingSaveCount((c) => c + toPersist.length);
        void upsertGalleryItems(toPersist).then((ok) => {
          if (!ok) {
            setSaveError('写入本地数据库失败，请导出 JSON 备份以免丢失');
            notify('本地存储空间异常，建议立即导出备份');
          } else {
            setSaveError(null);
          }
        });
      }

      if (result.addedItems.length > 0 && result.linkedExistingCount === 0 && result.skippedCount === 0) {
        const cols = getItemCollections(result.addedItems[0]);
        if (result.addedItems.length === 1 && cols.length > 0) {
          notify(`已收录「${result.addedItems[0].name}」至 ${cols.join('、')}`);
        } else {
          notify(`已收录 ${result.addedItems.length} 件藏品`);
        }
      } else {
        const parts: string[] = [];
        if (result.addedItems.length > 0) {
          parts.push(`新增 ${result.addedItems.length} 件`);
        }
        if (result.linkedExistingCount > 0) {
          parts.push(
            result.linkedExistingCount === 1 && result.firstMatchedName
              ? `已有相同照片「${result.firstMatchedName}」已自动关联至对应合集`
              : `${result.linkedExistingCount} 张重复照片已自动合并至对应合集`
          );
        }
        if (result.skippedCount > 0) {
          parts.push(`已跳过 ${result.skippedCount} 张重复照片`);
        }
        notify(parts.join('，'));
      }
    },
    [ensureCollectionRegistered, notify]
  );

  const handleDeduplicateExisting = useCallback(async () => {
    if (isDeduplicating || itemsRef.current.length < 2) {
      notify('当前图库暂无可合并的重复照片');
      return;
    }
    setIsDeduplicating(true);
    try {
      const result = await deduplicateLibrary(itemsRef.current);
      if (result.mergedCount === 0) {
        notify('检测完成，当前图库没有重复照片');
        return;
      }
      const removedSet = new Set(result.removedIds);
      itemsRef.current = result.uniqueItems;
      setItems(result.uniqueItems);
      setSelectedItemIds((prev) => prev.filter((id) => !removedSet.has(id)));
      setPendingSaveCount((c) => c + result.mergedCount);
      void saveAllGalleryItems(result.uniqueItems);
      notify(`已自动合并 ${result.mergedCount} 张重复照片，所有合集归属已保留`);
    } finally {
      setIsDeduplicating(false);
    }
  }, [isDeduplicating, notify]);

  const handleRename = useCallback((id: string, nextName: string) => {
    setPendingSaveCount((c) => c + 1);
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, name: nextName };
        void upsertGalleryItem(updated);
        return updated;
      })
    );
  }, []);

  const handleUpdateCollections = useCallback(
    (id: string, nextCollections: string[]) => {
      for (const col of nextCollections) {
        ensureCollectionRegistered(col);
      }
      setPendingSaveCount((c) => c + 1);
      setItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = withItemCollections(item, nextCollections);
          void upsertGalleryItem(updated);
          return updated;
        })
      );
    },
    [ensureCollectionRegistered]
  );

  const handleCreateCollection = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      if (allCollectionNames.includes(trimmed)) {
        notify(`合集「${trimmed}」已存在`);
        return;
      }
      setCustomCollections((prev) => [{ name: trimmed, createdAt: Date.now() }, ...prev]);
      setPendingSaveCount((c) => c + 1);
      notify(`已创建合集「${trimmed}」`);
    },
    [allCollectionNames, notify]
  );

  const handleToggleSelectItem = useCallback((id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedItemIds([]);
    setIsSelectionMode(false);
    setBatchNewCollectionName('');
  }, []);

  const allFilteredSelected = useMemo(
    () => filteredItems.length > 0 && filteredItems.every((item) => selectedItemIdSet.has(item.id)),
    [filteredItems, selectedItemIdSet]
  );

  const handleToggleSelectAllFiltered = useCallback(() => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredItems.map((i) => i.id));
      setSelectedItemIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setSelectedItemIds((prev) => {
        const next = new Set(prev);
        for (const item of filteredItems) next.add(item.id);
        return Array.from(next);
      });
    }
  }, [allFilteredSelected, filteredItems]);

  const handleBatchAssignToCollection = useCallback(
    (targetName: string, idsToMove: string[]) => {
      const trimmed = targetName.trim();
      if (!trimmed || idsToMove.length === 0) return;
      ensureCollectionRegistered(trimmed);
      const idSet = new Set(idsToMove);
      const changed: GalleryItem[] = [];
      const next = itemsRef.current.map((item) => {
        if (!idSet.has(item.id)) return item;
        if (getItemCollections(item).includes(trimmed)) return item;
        const updated = addCollectionsToItem(item, [trimmed]);
        changed.push(updated);
        return updated;
      });
      if (changed.length > 0) {
        itemsRef.current = next;
        setItems(next);
        setPendingSaveCount((c) => c + changed.length);
        void upsertGalleryItems(changed).then((ok) => {
          if (!ok) {
            setSaveError('写入本地数据库失败，请导出 JSON 备份以免丢失');
            notify('本地存储异常，请点击保存确认或导出备份');
          } else {
            setSaveError(null);
          }
        });
      }
      setBatchTargetCollection(trimmed);
      setBatchNewCollectionName('');
      setSelectedItemIds([]);
      setIsSelectionMode(false);
      notify(`已将 ${idsToMove.length} 件藏品同时存入合集「${trimmed}」`);
    },
    [ensureCollectionRegistered, notify]
  );

  const handleConfirmCreateCollectionModal = useCallback(
    (collectionName: string, pickedIds: string[]) => {
      const trimmed = collectionName.trim();
      if (!trimmed) return;
      const existed = allCollectionNames.includes(trimmed);
      ensureCollectionRegistered(trimmed);
      if (pickedIds.length > 0) {
        handleBatchAssignToCollection(trimmed, pickedIds);
      } else if (!existed) {
        setPendingSaveCount((c) => c + 1);
        setBatchTargetCollection(trimmed);
        notify(`已创建空合集「${trimmed}」`);
      } else {
        notify(`已切换到合集「${trimmed}」`);
      }
    },
    [allCollectionNames, ensureCollectionRegistered, handleBatchAssignToCollection, notify]
  );

  const handleRenameCollection = useCallback(
    (oldName: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed || trimmed === oldName) return;
      setCustomCollections((prev) => {
        const filtered = prev.filter((c) => c.name !== oldName && c.name !== trimmed);
        return [{ name: trimmed, createdAt: Date.now() }, ...filtered];
      });
      const next = itemsRef.current.map((item) => renameCollectionOnItem(item, oldName, trimmed));
      itemsRef.current = next;
      setItems(next);
      void saveAllGalleryItems(next);
      setPendingSaveCount((c) => c + 1);
      if (selectedCollection === oldName) setSelectedCollection(trimmed);
      if (activeCollectionDetail === oldName) setActiveCollectionDetail(trimmed);
      notify(`合集已重命名为「${trimmed}」`);
    },
    [activeCollectionDetail, notify, selectedCollection]
  );

  const handleDeleteCollection = useCallback(
    (name: string, deleteItems = false) => {
      setCustomCollections((prev) => prev.filter((c) => c.name !== name));
      if (deleteItems) {
        const removedIds = new Set(
          itemsRef.current
            .filter((item) => getItemCollections(item).includes(name))
            .map((item) => item.id)
        );
        if (removedIds.size > 0) {
          setSelectedItemIds((prev) => prev.filter((id) => !removedIds.has(id)));
          const next = itemsRef.current.filter((item) => !getItemCollections(item).includes(name));
          itemsRef.current = next;
          setItems(next);
          void saveAllGalleryItems(next);
        }
        notify(`已删除合集「${name}」及其中的 ${removedIds.size} 件藏品`);
      } else {
        const changed: GalleryItem[] = [];
        const next = itemsRef.current.map((item) => {
          if (!getItemCollections(item).includes(name)) return item;
          const updated = removeCollectionFromItem(item, name);
          changed.push(updated);
          return updated;
        });
        if (changed.length > 0) {
          itemsRef.current = next;
          setItems(next);
          void upsertGalleryItems(changed);
        }
        notify(
          changed.length > 0
            ? `已删除合集「${name}」，${changed.length} 件藏品已保留在图库中`
            : `已删除空合集「${name}」`
        );
      }
      setPendingSaveCount((c) => c + 1);
      if (selectedCollection === name) setSelectedCollection('全部');
      if (activeCollectionDetail === name) setActiveCollectionDetail(null);
    },
    [activeCollectionDetail, notify, selectedCollection]
  );

  const deletingCollectionItemCount = useMemo(() => {
    if (!deletingCollectionName) return 0;
    return items.filter((item) => getItemCollections(item).includes(deletingCollectionName)).length;
  }, [deletingCollectionName, items]);

  const handleToggleStar = useCallback((id: string) => {
    setPendingSaveCount((c) => c + 1);
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const updated = { ...item, starred: !item.starred };
        void upsertGalleryItem(updated);
        return updated;
      })
    );
  }, []);

  const handleDelete = useCallback(
    (id: string) => {
      setPendingSaveCount((c) => c + 1);
      setSelectedItemIds((prev) => prev.filter((itemId) => itemId !== id));
      setItems((prev) => {
        const target = prev.find((i) => i.id === id);
        if (target) {
          notify(`已移除「${target.name}」`);
        }
        return prev.filter((item) => item.id !== id);
      });
      void deleteGalleryItemById(id);
    },
    [notify]
  );

  const handleRestoreStarter = useCallback(() => {
    setItems(STARTER_ITEMS);
    setCustomCollections([]);
    setActiveCategory('all');
    setActiveCollectionDetail(null);
    setSelectedCollection('全部');
    setSearchQuery('');
    setPendingSaveCount((c) => c + 1);
    void saveAllGalleryItems(STARTER_ITEMS);
    notify('已恢复精选示例画廊');
  }, [notify]);

  const handleConfirmSave = useCallback(async () => {
    setIsVerifyingSave(true);
    try {
      const result = await verifyAndConfirmSave(items, customCollections);
      if (result.ok) {
        setPendingSaveCount(0);
        setSaveError(null);
        setLastVerifiedAt(result.timestamp);
        notify(`已保存并核验 ${result.verifiedCount} 件藏品到本地存储`);
      } else {
        setSaveError(result.error || '保存校验未通过');
        notify(result.error || '保存校验失败，建议导出 JSON 备份');
      }
    } finally {
      setIsVerifyingSave(false);
    }
  }, [customCollections, items, notify]);

  const handleExportJson = useCallback(() => {
    const payload = JSON.stringify({ items, collections: customCollections }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `picollect-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('已导出完整图集备份 JSON');
  }, [customCollections, items, notify]);

  const handleImportBackupJson = useCallback(
    async (file: File | null) => {
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as
          | GalleryItem[]
          | { items?: GalleryItem[]; collections?: CollectionMeta[] };
        const incomingItems = Array.isArray(parsed) ? parsed : parsed.items;
        const incomingCols = Array.isArray(parsed) ? [] : parsed.collections || [];
        if (!Array.isArray(incomingItems)) {
          notify('备份文件格式无效');
          return;
        }
        const validIncoming = incomingItems
          .filter(
            (item): item is GalleryItem =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.id === 'string' &&
              typeof item.name === 'string'
          )
          .map((item) => normalizeGalleryItem(item));

        if (validIncoming.length === 0) {
          notify('备份文件内没有可恢复的藏品');
          return;
        }

        for (const col of incomingCols) {
          if (col?.name) ensureCollectionRegistered(col.name);
        }

        const dedupResult = await ingestWithDeduplication(validIncoming, itemsRef.current);
        for (const item of [...dedupResult.addedItems, ...dedupResult.updatedExistingItems]) {
          for (const col of getItemCollections(item)) {
            ensureCollectionRegistered(col);
          }
        }

        if (dedupResult.addedItems.length === 0 && dedupResult.updatedExistingItems.length === 0) {
          notify('备份中的藏品均已存在于当前图库（已自动去重）');
          return;
        }

        itemsRef.current = dedupResult.nextItems;
        setItems(dedupResult.nextItems);
        const result = await verifyAndConfirmSave(dedupResult.nextItems, customCollections);
        const summary = `新增 ${dedupResult.addedItems.length} 件，合并 ${dedupResult.linkedExistingCount} 件合集关系`;
        if (result.ok) {
          setPendingSaveCount(0);
          setLastVerifiedAt(result.timestamp);
          notify(`备份恢复完成（${summary}）并已核验保存`);
        } else {
          notify(`已恢复藏品（${summary}），请点击保存确认`);
        }
      } catch {
        notify('无法解析备份 JSON 文件');
      }
    },
    [customCollections, ensureCollectionRegistered, notify]
  );

  // Global drag-and-drop file ingestion
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        dragCounterRef.current += 1;
        setIsPageDragging(true);
      }
    };
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
          setIsPageDragging(false);
        }
      }
    };
    const onDrop = async (e: DragEvent) => {
      if (!e.dataTransfer?.files || e.dataTransfer.files.length === 0) return;
      if (isAddOpen) return;
      e.preventDefault();
      dragCounterRef.current = 0;
      setIsPageDragging(false);

      const targetCollection =
        activeCategory === 'collections' && activeCollectionDetail
          ? activeCollectionDetail
          : selectedCollection !== '全部'
          ? selectedCollection
          : undefined;

      const files = Array.from(e.dataTransfer.files);
      const parsed = await Promise.all(files.map((f) => parseFileToGalleryItem(f, targetCollection)));
      const valid = parsed.filter((item): item is GalleryItem => item !== null);
      if (valid.length > 0) {
        await handleAddItems(valid);
      } else {
        notify('仅支持拖入图片或 SVG 文件');
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [activeCategory, activeCollectionDetail, handleAddItems, isAddOpen, notify, selectedCollection]);

  // Global Ctrl/Cmd+V paste ingestion for copied web images, screenshots, URLs, and SVGs
  useEffect(() => {
    const onGlobalPaste = async (e: ClipboardEvent) => {
      if (isAddOpen) return;
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }
      if (!e.clipboardData) return;

      const targetCollection =
        activeCategory === 'collections' && activeCollectionDetail
          ? activeCollectionDetail
          : selectedCollection !== '全部'
          ? selectedCollection
          : undefined;

      const parsed = await parseClipboardDataToItems(e.clipboardData, targetCollection);
      if (parsed.length > 0) {
        e.preventDefault();
        await handleAddItems(parsed);
      }
    };

    window.addEventListener('paste', onGlobalPaste);
    return () => window.removeEventListener('paste', onGlobalPaste);
  }, [activeCategory, activeCollectionDetail, handleAddItems, isAddOpen, selectedCollection]);

  const handleQuickClipboardPaste = useCallback(async () => {
    const targetCollection =
      activeCategory === 'collections' && activeCollectionDetail
        ? activeCollectionDetail
        : selectedCollection !== '全部'
        ? selectedCollection
        : undefined;

    try {
      const parsed = await readNavigatorClipboardItems(targetCollection);
      if (parsed.length > 0) {
        await handleAddItems(parsed);
      } else {
        notify('未检测到可导入的图片，可在网页右键“复制图片”后按 Ctrl/Cmd+V');
      }
    } catch {
      notify('请先在页面直接按 Ctrl / Cmd + V 粘贴导入');
    }
  }, [activeCategory, activeCollectionDetail, handleAddItems, notify, selectedCollection]);

  const iconCount = useMemo(() => items.filter((i) => i.kind === 'icon').length, [items]);
  const imageCount = useMemo(() => items.filter((i) => i.kind === 'image').length, [items]);

  const showCollectionOverview = activeCategory === 'collections' && !activeCollectionDetail;

  const activeDefaultCollection =
    activeCategory === 'collections' && activeCollectionDetail
      ? activeCollectionDetail
      : selectedCollection !== '全部'
      ? selectedCollection
      : undefined;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#111827] transition-colors duration-200 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]">
      <TopBar
        activeCategory={activeCategory}
        onCategoryChange={handleCategoryChange}
        onOpenAddModal={() => setIsAddOpen(true)}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8 md:px-10 md:py-10">
        {/* Editorial Header Band */}
        <section className="flex flex-col gap-6 border-b border-slate-900/[0.08] pb-7 lg:flex-row lg:items-end lg:justify-between dark:border-white/[0.08]">
          <div className="max-w-2xl">
            <h1 className="font-display text-3xl font-semibold tracking-tight text-[#111827] sm:text-4xl [text-wrap:balance] dark:text-[#F4F5F7]">
              图库
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              <span className="font-mono-tabular">共 {items.length} 件藏品</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{iconCount} 个矢量图标</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{imageCount} 张视觉图片</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{allCollectionNames.length} 个合集</span>
            </div>
          </div>

          {/* Search & Utility Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 sm:flex-none">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索名称或合集..."
                aria-label="搜索藏品"
                className="w-full rounded-xl border border-slate-900/[0.08] bg-white py-2 pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#2563EB] dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7]"
              />
            </div>

            {/* Layout Mode Toggle: Grid vs Horizontal Slide Rail */}
            {!showCollectionOverview && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    if (isSelectionMode || selectedItemIds.length > 0) {
                      handleClearSelection();
                    } else {
                      setIsSelectionMode(true);
                    }
                  }}
                  aria-pressed={isSelectionMode || selectedItemIds.length > 0}
                  title="在总览页勾选藏品批量导入合集"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isSelectionMode || selectedItemIds.length > 0
                      ? 'border-[#2563EB]/45 bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/45 dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]'
                      : 'border-slate-900/[0.08] bg-white text-[#111827] hover:bg-[#F3F4F6] dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                  <span>
                    {selectedItemIds.length > 0
                      ? `已选 ${selectedItemIds.length} 项`
                      : isSelectionMode
                      ? '退出勾选'
                      : '勾选入合集'}
                  </span>
                </button>

                <div
                  role="group"
                  aria-label="排布模式"
                  className="flex items-center gap-1 rounded-xl border border-slate-900/[0.08] bg-white p-1 dark:border-white/[0.08] dark:bg-[#14161A]"
                >
                  <button
                    type="button"
                    onClick={() => setLayoutMode('grid')}
                    title="网格排布"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      layoutMode === 'grid'
                        ? 'bg-[#111827] text-white dark:bg-[#F4F5F7] dark:text-[#0B0C0E]'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                    <span>网格</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayoutMode('rail')}
                    title="横向滑轨"
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      layoutMode === 'rail'
                        ? 'bg-[#111827] text-white dark:bg-[#F4F5F7] dark:text-[#0B0C0E]'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    <GalleryHorizontalEnd className="h-3.5 w-3.5" />
                    <span>滑轨</span>
                  </button>
                </div>
              </>
            )}

            {/* Deduplicate Library */}
            <button
              type="button"
              onClick={() => void handleDeduplicateExisting()}
              disabled={isDeduplicating}
              title="扫描并合并图库中重复的照片，自动保留全部所属合集"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.08] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
            >
              <CopyCheck className={`h-3.5 w-3.5 ${isDeduplicating ? 'animate-pulse' : ''}`} />
              <span>{isDeduplicating ? '查重中...' : '查重合并'}</span>
            </button>

            {/* Quick Clipboard Paste */}
            <button
              type="button"
              onClick={handleQuickClipboardPaste}
              title="从剪贴板粘贴图片或链接 (Ctrl/Cmd+V)"
              aria-label="从剪贴板粘贴导入"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer dark:border-white/[0.08] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <ClipboardPaste className="h-4 w-4" />
            </button>

            {/* Icon Transparent Grid Toggle */}
            <button
              type="button"
              onClick={() => setShowCheckerboard((v) => !v)}
              title="切换图标透明棋盘底纹"
              aria-pressed={showCheckerboard}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                showCheckerboard
                  ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#2563EB] dark:border-[#3B82F6]/40 dark:bg-[#1E3A8A]/30 dark:text-[#60A5FA]'
                  : 'border-slate-900/[0.08] bg-white text-[#6B7280] hover:text-[#111827] dark:border-white/[0.08] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:text-white'
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>

            {/* Save Confirmation & Integrity Verification */}
            <button
              type="button"
              onClick={handleConfirmSave}
              disabled={isVerifyingSave}
              title={
                lastVerifiedAt
                  ? `上次核验保存时间：${new Date(lastVerifiedAt).toLocaleTimeString('zh-CN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}，点击重新核验并持久化`
                  : '点击核验并确认保存所有藏品到本地'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                saveError
                  ? 'border-[#DC2626]/40 bg-[#FEF2F2] text-[#DC2626] dark:bg-[#7F1D1D]/25 dark:text-[#FCA5A5]'
                  : pendingSaveCount > 0
                  ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE] dark:border-[#3B82F6]/40 dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]'
                  : 'border-slate-900/[0.08] bg-white text-[#111827] hover:bg-[#F3F4F6] dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]'
              }`}
            >
              {isVerifyingSave ? (
                <Save className="h-3.5 w-3.5 animate-pulse" />
              ) : pendingSaveCount > 0 ? (
                <Save className="h-3.5 w-3.5" />
              ) : lastVerifiedAt ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#4ADE80]" />
              ) : (
                <Check className="h-3.5 w-3.5" />
              )}
              <span>
                {isVerifyingSave
                  ? '核验保存中...'
                  : pendingSaveCount > 0
                  ? `保存确认 (${pendingSaveCount})`
                  : lastVerifiedAt
                  ? `已确认 · ${new Date(lastVerifiedAt).toLocaleTimeString('zh-CN', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : '保存确认'}
              </span>
            </button>

            {/* Export & Import JSON Backup */}
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                void handleImportBackupJson(file);
                e.target.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              title="导入 JSON 备份恢复藏品"
              aria-label="导入 JSON 备份"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer dark:border-white/[0.08] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <FolderUp className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              title="导出图集备份 JSON"
              aria-label="导出图集备份"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer dark:border-white/[0.08] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              <Download className="h-4 w-4" />
            </button>

            {/* Light / Dark Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              title={theme === 'light' ? '切换深色展厅' : '切换浅色展厅'}
              aria-label="切换明暗主题"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer dark:border-white/[0.08] dark:bg-[#14161A] dark:text-[#9CA3AF] dark:hover:text-white"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>

            {/* Desktop App Install & Offline Single-File Download */}
            <PWAInstallButton
              onDownloadStandalone={() => exportStandaloneHtmlApp(items, customCollections, theme)}
              onNotify={notify}
            />
          </div>
        </section>

        {/* Sub-Toolbar: Filters / Collection Breadcrumb + Interactive Size & Density Sliders */}
        <div className="mt-5 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          {/* Left: Mobile Category Tabs + Collection Breadcrumb or Filter Strip */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Mobile primary filter tabs */}
            <div className="flex md:hidden items-center gap-1 rounded-xl bg-white p-1 border border-slate-900/[0.07] dark:bg-[#14161A] dark:border-white/[0.08]">
              {CATEGORY_LABELS.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                    activeCategory === cat.id
                      ? 'bg-[#111827] text-white dark:bg-[#F4F5F7] dark:text-[#0B0C0E]'
                      : 'text-[#6B7280] dark:text-[#9CA3AF]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {activeCategory === 'collections' ? (
              activeCollectionDetail ? (
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveCollectionDetail(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.08] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>返回合集</span>
                  </button>
                  <span className="text-sm font-medium text-[#111827] dark:text-[#F4F5F7]">
                    {activeCollectionDetail}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    · {filteredItems.length} 件
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCollectionModalPresetTarget(activeCollectionDetail);
                      setIsCreateCollectionOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap cursor-pointer dark:border-white/10 dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>从总览勾选导入</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingCollectionName(activeCollectionDetail)}
                    title={`删除合集「${activeCollectionDetail}」`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DC2626]/25 bg-white px-3 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap cursor-pointer dark:border-[#F87171]/25 dark:bg-[#14161A] dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>删除合集</span>
                  </button>
                </div>
              ) : (
                <div className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  合集总览 · 共 {collectionSummaries.length} 个合集
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {filterCollections.map((col) => {
                  const active = selectedCollection === col;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setSelectedCollection(col)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111827] text-white dark:bg-[#F4F5F7] dark:text-[#0B0C0E]'
                          : 'text-[#6B7280] hover:bg-slate-900/[0.05] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:bg-white/[0.06] dark:hover:text-white'
                      }`}
                    >
                      {col}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setCollectionModalPresetTarget(null);
                    setIsCreateCollectionOpen(true);
                  }}
                  title="自定义新建合集并勾选总览藏品导入"
                  className="inline-flex items-center gap-1 rounded-lg border border-dashed border-slate-900/20 px-2.5 py-1.5 text-xs font-medium text-[#4B5563] transition-colors hover:border-[#111827] hover:text-[#111827] whitespace-nowrap cursor-pointer dark:border-white/20 dark:text-[#9CA3AF] dark:hover:border-white/60 dark:hover:text-white"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>新建合集</span>
                </button>
                {selectedCollection !== '全部' && (
                  <button
                    type="button"
                    onClick={() => setDeletingCollectionName(selectedCollection)}
                    title={`删除当前合集「${selectedCollection}」`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#DC2626]/25 px-2.5 py-1.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEF2F2] whitespace-nowrap cursor-pointer dark:border-[#F87171]/25 dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>删除合集</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right: Continuous Size & Density Sliders */}
          <div className="flex flex-wrap items-center gap-4 self-start rounded-2xl border border-slate-900/[0.07] bg-white px-4 py-2 dark:border-white/[0.08] dark:bg-[#14161A] xl:self-auto">
            <label className="flex items-center gap-2.5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              <Maximize2 className="h-3.5 w-3.5 shrink-0 text-[#6B7280] dark:text-[#9CA3AF]" />
              <span className="whitespace-nowrap">展示大小</span>
              <input
                type="range"
                min={160}
                max={420}
                step={4}
                value={cardSize}
                onChange={(e) => setCardSize(Number(e.target.value))}
                aria-label="调节卡片展示大小"
                className="atelier-slider w-24 sm:w-28"
              />
              <span className="font-mono-tabular w-11 text-right text-[11px] text-[#111827] dark:text-[#F4F5F7]">
                {cardSize}px
              </span>
            </label>

            <span aria-hidden="true" className="hidden h-4 w-px bg-slate-900/10 sm:block dark:bg-white/10" />

            <label className="flex items-center gap-2.5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#6B7280] dark:text-[#9CA3AF]" />
              <span className="whitespace-nowrap">排布间距</span>
              <input
                type="range"
                min={8}
                max={40}
                step={2}
                value={gridGap}
                onChange={(e) => setGridGap(Number(e.target.value))}
                aria-label="调节卡片排布密度与间距"
                className="atelier-slider w-20 sm:w-24"
              />
              <span className="font-mono-tabular w-9 text-right text-[11px] text-[#111827] dark:text-[#F4F5F7]">
                {gridGap}px
              </span>
            </label>

            {(cardSize !== 270 || gridGap !== 24) && (
              <button
                type="button"
                onClick={() => {
                  setCardSize(270);
                  setGridGap(24);
                }}
                title="重置默认大小与间距"
                className="text-[11px] font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer whitespace-nowrap dark:text-[#9CA3AF] dark:hover:text-white"
              >
                重置
              </button>
            )}
          </div>
        </div>

        {/* Main Gallery Viewport */}
        <section className="mt-7">
          {isLoading ? (
            <div
              className="grid"
              style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardSize}px), 1fr))`,
                gap: `${gridGap}px`,
              }}
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-900/[0.06] bg-white p-3 dark:border-white/[0.07] dark:bg-[#14161A]"
                >
                  <div className="aspect-[4/3] animate-pulse rounded-xl bg-[#ECEEF2] dark:bg-[#1D2026]" />
                  <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-[#ECEEF2] dark:bg-[#1D2026]" />
                  <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-[#ECEEF2] dark:bg-[#1D2026]" />
                </div>
              ))}
            </div>
          ) : showCollectionOverview ? (
            <CollectionGallery
              collections={collectionSummaries}
              cardSize={cardSize}
              gridGap={gridGap}
              showCheckerboard={showCheckerboard}
              onOpenCollection={(name) => setActiveCollectionDetail(name)}
              onOpenCreateModal={() => {
                setCollectionModalPresetTarget(null);
                setIsCreateCollectionOpen(true);
              }}
              onCreateCollection={handleCreateCollection}
              onRenameCollection={handleRenameCollection}
              onDeleteCollection={(name) => setDeletingCollectionName(name)}
            />
          ) : filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-slate-900/15 bg-white/70 px-6 py-20 text-center dark:border-white/15 dark:bg-[#14161A]/60">
              <p className="font-display text-lg font-medium text-[#111827] dark:text-[#F4F5F7]">
                {activeCollectionDetail ? `合集「${activeCollectionDetail}」暂无藏品` : '当前筛选下暂无藏品'}
              </p>
              <p className="mt-1.5 max-w-sm text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                你可以上传本地图片、粘贴 SVG 图标代码，或从总览勾选其他藏品移入此合集。
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {activeCollectionDetail && items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCollectionModalPresetTarget(activeCollectionDetail);
                      setIsCreateCollectionOpen(true);
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-900/10 bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-[#F3F4F6] cursor-pointer dark:border-white/10 dark:bg-[#14161A] dark:text-[#F4F5F7]"
                  >
                    <FolderPlus className="h-4 w-4" />
                    <span>从总览勾选导入</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsAddOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-sm font-medium text-white cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
                >
                  <Plus className="h-4 w-4" />
                  <span>{activeCollectionDetail ? '添加到此合集' : '添加藏品'}</span>
                </button>
                {(searchQuery || activeCategory !== 'all' || selectedCollection !== '全部') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setActiveCategory('all');
                      setActiveCollectionDetail(null);
                      setSelectedCollection('全部');
                    }}
                    className="rounded-xl border border-slate-900/10 px-4 py-2 text-sm font-medium text-[#4B5563] hover:text-[#111827] cursor-pointer dark:border-white/10 dark:text-[#9CA3AF] dark:hover:text-white"
                  >
                    返回全部
                  </button>
                )}
                {items.length === 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreStarter}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/10 px-4 py-2 text-sm font-medium text-[#2563EB] cursor-pointer dark:border-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>恢复默认藏品</span>
                  </button>
                )}
              </div>
            </div>
          ) : layoutMode === 'rail' ? (
            <HorizontalRail
              items={filteredItems}
              cardSize={cardSize}
              gridGap={gridGap}
              showCheckerboard={showCheckerboard}
              availableCollections={allCollectionNames}
              selectionMode={isSelectionMode || selectedItemIds.length > 0}
              selectedIds={selectedItemIdSet}
              onToggleSelect={handleToggleSelectItem}
              onSelect={(item) => setSelectedId(item.id)}
              onRename={handleRename}
              onUpdateCollections={handleUpdateCollections}
              onToggleStar={handleToggleStar}
              onDelete={handleDelete}
              onNotify={notify}
            />
          ) : (
            <motion.div
              layout
              className="grid"
              style={{
                gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardSize}px), 1fr))`,
                gap: `${gridGap}px`,
              }}
            >
              <AnimatePresence mode="popLayout">
                {filteredItems.map((item) => (
                  <SpecimenCard
                    key={item.id}
                    item={item}
                    cardSize={cardSize}
                    showCheckerboard={showCheckerboard}
                    availableCollections={allCollectionNames}
                    selectionMode={isSelectionMode || selectedItemIds.length > 0}
                    isSelected={selectedItemIdSet.has(item.id)}
                    onToggleSelect={handleToggleSelectItem}
                    onSelect={(target) => setSelectedId(target.id)}
                    onRename={handleRename}
                    onUpdateCollections={handleUpdateCollections}
                    onToggleStar={handleToggleStar}
                    onDelete={handleDelete}
                    onNotify={notify}
                  />
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </section>
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-900/[0.06] py-6 text-xs text-[#6B7280] dark:border-white/[0.06] dark:text-[#9CA3AF]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 md:px-10">
          <span>Picollect · 本地浏览器持久保存</span>
          <button
            type="button"
            onClick={handleRestoreStarter}
            className="hover:text-[#111827] transition-colors cursor-pointer dark:hover:text-white"
          >
            恢复默认示例
          </button>
        </div>
      </footer>

      {/* Global Drag-and-Drop Overlay */}
      <AnimatePresence>
        {isPageDragging && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/35 backdrop-blur-sm"
          >
            <div className="flex flex-col items-center rounded-3xl border border-white/25 bg-white px-10 py-8 text-center shadow-2xl dark:bg-[#14161A]">
              <Upload className="h-9 w-9 text-[#2563EB]" strokeWidth={1.75} />
              <p className="mt-3 font-display text-lg font-semibold text-[#111827] dark:text-[#F4F5F7]">
                松开即可收入图集
              </p>
              <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                支持 SVG、PNG、JPG、WEBP 批量拖入
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Lightbox Showcase Viewer */}
      <LightboxModal
        item={selectedItem}
        hasPrev={selectedIndex > 0}
        hasNext={selectedIndex >= 0 && selectedIndex < filteredItems.length - 1}
        availableCollections={allCollectionNames}
        onClose={() => setSelectedId(null)}
        onPrev={() => {
          if (selectedIndex > 0) setSelectedId(filteredItems[selectedIndex - 1].id);
        }}
        onNext={() => {
          if (selectedIndex >= 0 && selectedIndex < filteredItems.length - 1) {
            setSelectedId(filteredItems[selectedIndex + 1].id);
          }
        }}
        onRename={handleRename}
        onUpdateCollections={handleUpdateCollections}
        onToggleStar={handleToggleStar}
        onDelete={handleDelete}
        onNotify={notify}
      />

      {/* Add Asset Modal */}
      <AddAssetModal
        open={isAddOpen}
        defaultCollection={activeDefaultCollection}
        availableCollections={allCollectionNames}
        onClose={() => setIsAddOpen(false)}
        onAddItems={handleAddItems}
        onNotify={notify}
      />

      {/* Custom Collection Creator & Overview Picker Modal */}
      <CreateCollectionModal
        open={isCreateCollectionOpen}
        items={items}
        existingCollections={allCollectionNames}
        presetCollectionName={collectionModalPresetTarget}
        showCheckerboard={showCheckerboard}
        onClose={() => {
          setIsCreateCollectionOpen(false);
          setCollectionModalPresetTarget(null);
        }}
        onConfirm={handleConfirmCreateCollectionModal}
      />

      {/* Delete Collection Confirmation Modal */}
      <DeleteCollectionModal
        collectionName={deletingCollectionName}
        itemCount={deletingCollectionItemCount}
        onClose={() => setDeletingCollectionName(null)}
        onConfirmDelete={handleDeleteCollection}
      />

      {/* Floating Overview Selection Batch Import Dock */}
      <AnimatePresence>
        {(isSelectionMode || selectedItemIds.length > 0) && !showCollectionOverview && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="fixed bottom-6 left-1/2 z-40 flex w-[min(94vw,760px)] -translate-x-1/2 flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-900/12 bg-white/95 px-4 py-2.5 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-[#14161A]/95"
          >
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-xs font-medium text-[#111827] whitespace-nowrap dark:text-[#F4F5F7]">
                已勾选 {selectedItemIds.length} 件
              </span>
              <button
                type="button"
                onClick={handleToggleSelectAllFiltered}
                className="rounded-lg border border-slate-900/10 px-2.5 py-1 text-xs font-medium text-[#4B5563] hover:text-[#111827] whitespace-nowrap cursor-pointer dark:border-white/10 dark:text-[#9CA3AF] dark:hover:text-white"
              >
                {allFilteredSelected ? '取消全选' : '全选当前'}
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const resolved =
                  batchTargetCollection === '__new__'
                    ? batchNewCollectionName.trim()
                    : batchTargetCollection;
                handleBatchAssignToCollection(resolved, selectedItemIds);
              }}
              className="flex flex-1 flex-wrap items-center justify-end gap-2"
            >
              <select
                aria-label="选择目标合集"
                value={batchTargetCollection}
                onChange={(e) => setBatchTargetCollection(e.target.value)}
                className="max-w-[160px] rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#111827] outline-none focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
              >
                {allCollectionNames.map((col) => (
                  <option key={col} value={col}>
                    导入：{col}
                  </option>
                ))}
                <option value="__new__">+ 新建自定义合集</option>
              </select>

              {batchTargetCollection === '__new__' && (
                <input
                  type="text"
                  value={batchNewCollectionName}
                  onChange={(e) => setBatchNewCollectionName(e.target.value)}
                  placeholder="输入新合集名称..."
                  aria-label="新合集名称"
                  className="w-36 rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-2.5 py-1.5 text-xs text-[#111827] outline-none focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                />
              )}

              <button
                type="submit"
                disabled={
                  selectedItemIds.length === 0 ||
                  (batchTargetCollection === '__new__' && !batchNewCollectionName.trim())
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-3.5 py-1.5 text-xs font-medium text-white transition-opacity disabled:opacity-40 whitespace-nowrap cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>导入合集</span>
              </button>

              <button
                type="button"
                aria-label="退出勾选模式"
                title="退出勾选"
                onClick={handleClearSelection}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7280] hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Offline Status Pill */}
      <OfflineIndicator />

      {/* Subtle Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
