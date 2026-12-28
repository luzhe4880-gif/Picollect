import { Check, FolderPlus, ImageOff, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { GalleryItem } from '@/src/types/gallery';
import { getItemCollections } from '@/src/utils/collections';

interface CreateCollectionModalProps {
  open: boolean;
  items: GalleryItem[];
  existingCollections: string[];
  presetCollectionName?: string | null;
  showCheckerboard: boolean;
  onClose: () => void;
  onConfirm: (collectionName: string, selectedIds: string[]) => void;
}

type ModalAssetFilter = 'all' | 'icon' | 'image';

export function CreateCollectionModal({
  open,
  items,
  existingCollections,
  presetCollectionName,
  showCheckerboard,
  onClose,
  onConfirm,
}: CreateCollectionModalProps) {
  const [collectionName, setCollectionName] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<ModalAssetFilter>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const nameInputRef = useRef<HTMLInputElement>(null);

  const isLockedToPreset = Boolean(presetCollectionName);

  useEffect(() => {
    if (open) {
      setCollectionName(presetCollectionName || '');
      setSearchQuery('');
      setKindFilter('all');
      setSelectedIds([]);
      window.setTimeout(() => {
        if (!presetCollectionName) {
          nameInputRef.current?.focus();
        }
      }, 40);
    }
  }, [open, presetCollectionName]);

  const trimmedName = collectionName.trim();
  const alreadyExists = Boolean(trimmedName && existingCollections.includes(trimmedName));

  const candidateItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const itemCols = getItemCollections(item);
      if (isLockedToPreset && presetCollectionName && itemCols.includes(presetCollectionName)) {
        return false;
      }
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (q) {
        const hay = `${item.name} ${itemCols.join(' ')} ${item.format}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, isLockedToPreset, presetCollectionName, kindFilter, searchQuery]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const allCandidatesSelected =
    candidateItems.length > 0 && candidateItems.every((item) => selectedSet.has(item.id));

  const toggleItem = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((itemId) => itemId !== id) : [...prev, id]
    );
  };

  const toggleSelectAllCandidates = () => {
    if (allCandidatesSelected) {
      const candidateSet = new Set(candidateItems.map((i) => i.id));
      setSelectedIds((prev) => prev.filter((id) => !candidateSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      for (const item of candidateItems) {
        next.add(item.id);
      }
      setSelectedIds(Array.from(next));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trimmedName) return;
    onConfirm(trimmedName, selectedIds);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="create-collection-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <motion.form
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-900/10 bg-white shadow-2xl dark:border-white/10 dark:bg-[#14161A]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-900/[0.07] px-6 py-5 dark:border-white/[0.08]">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F4F5F7]">
                  {isLockedToPreset ? `从总览勾选导入至「${presetCollectionName}」` : '新建自定义合集'}
                </h2>
                <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  {isLockedToPreset
                    ? '勾选图库中的任意藏品即可同时归入当前合集（不会移出原有合集）'
                    : '输入合集名称并勾选藏品；同一张图片可同时存入多个合集'}
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Collection Name + Overview Filter Bar */}
            <div className="space-y-4 border-b border-slate-900/[0.07] px-6 py-4 dark:border-white/[0.08]">
              {!isLockedToPreset && (
                <div>
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="custom-collection-name"
                      className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
                    >
                      合集名称
                    </label>
                    {alreadyExists && (
                      <span className="text-[11px] text-[#2563EB] dark:text-[#60A5FA]">
                        该合集已存在，勾选的藏品将直接导入其中
                      </span>
                    )}
                  </div>
                  <input
                    ref={nameInputRef}
                    id="custom-collection-name"
                    type="text"
                    value={collectionName}
                    onChange={(e) => setCollectionName(e.target.value)}
                    placeholder="例如：品牌主视觉、移动端线性图标、2026 摄影参考..."
                    className="mt-1.5 w-full rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative w-52">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9CA3AF]" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="筛选总览藏品..."
                      className="w-full rounded-xl border border-slate-900/[0.08] bg-[#F8FAFC] py-1.5 pl-8 pr-3 text-xs text-[#111827] outline-none focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                    />
                  </div>

                  <div className="flex items-center gap-1 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#0B0C0E]">
                    {(
                      [
                        ['all', '全部'],
                        ['icon', '图标'],
                        ['image', '图片'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setKindFilter(id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                          kindFilter === id
                            ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-[#F4F5F7]'
                            : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSelectAllCandidates}
                    disabled={candidateItems.length === 0}
                    className="rounded-lg border border-slate-900/[0.08] px-2.5 py-1.5 text-xs font-medium text-[#4B5563] transition-colors hover:text-[#111827] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-white/10 dark:text-[#9CA3AF] dark:hover:text-white"
                  >
                    {allCandidatesSelected ? '取消全选当前' : '全选当前'}
                  </button>
                  {selectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds([])}
                      className="rounded-lg px-2 py-1.5 text-xs font-medium text-[#6B7280] hover:text-[#111827] whitespace-nowrap cursor-pointer dark:text-[#9CA3AF] dark:hover:text-white"
                    >
                      清空勾选
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Selectable Overview Cards Grid */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {candidateItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-900/10 py-14 text-center dark:border-white/10">
                  <p className="text-sm font-medium text-[#111827] dark:text-[#F4F5F7]">
                    {isLockedToPreset ? '没有可导入的其他藏品' : '没有匹配的可选藏品'}
                  </p>
                  <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    {isLockedToPreset
                      ? '图库中的藏品已全部在该合集中'
                      : '你仍可直接创建空合集，稍后再从总览页面勾选导入'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {candidateItems.map((item) => {
                    const checked = selectedSet.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        aria-pressed={checked}
                        className={`group relative flex flex-col rounded-xl border p-2 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                          checked
                            ? 'border-[#2563EB] bg-[#EFF6FF]/60 ring-1 ring-[#2563EB] dark:border-[#3B82F6] dark:bg-[#1E3A8A]/20 dark:ring-[#3B82F6]'
                            : 'border-slate-900/[0.08] bg-[#F8FAFC] hover:border-slate-900/20 dark:border-white/[0.08] dark:bg-[#101216] dark:hover:border-white/20'
                        }`}
                      >
                        <div
                          className={`relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg ${
                            item.kind === 'icon'
                              ? showCheckerboard
                                ? 'specimen-checker'
                                : 'bg-[#F1F3F6] dark:bg-[#1B1E24]'
                              : 'bg-[#ECEEF2] dark:bg-[#1B1E24]'
                          }`}
                        >
                          {item.kind === 'icon' && item.svgCode ? (
                            <div
                              className="h-9 w-9 text-[#111827] dark:text-[#F4F5F7]"
                              dangerouslySetInnerHTML={{ __html: item.svgCode }}
                            />
                          ) : item.src ? (
                            <img
                              src={item.src}
                              alt={item.name}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageOff className="h-5 w-5 text-[#9CA3AF]" />
                          )}

                          <span
                            aria-hidden="true"
                            className={`absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-md border transition-colors ${
                              checked
                                ? 'border-[#2563EB] bg-[#2563EB] text-white'
                                : 'border-slate-900/20 bg-white/90 text-transparent group-hover:border-slate-900/40 dark:border-white/25 dark:bg-[#14161A]/90'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                          </span>
                        </div>

                        <div className="mt-2 min-w-0 px-0.5">
                          <div className="truncate text-xs font-medium text-[#111827] dark:text-[#F4F5F7]">
                            {item.name}
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                            {item.format} · {getItemCollections(item).join(' / ') || '未归类'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-900/[0.07] bg-[#F9FAFB] px-6 py-4 dark:border-white/[0.08] dark:bg-[#101216]">
              <span className="font-mono-tabular text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                已勾选 {selectedIds.length} 件藏品
              </span>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:text-white"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={!trimmedName || (isLockedToPreset && selectedIds.length === 0)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2 text-xs font-medium text-white transition-opacity disabled:opacity-40 whitespace-nowrap cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
                >
                  <FolderPlus className="h-3.5 w-3.5" />
                  <span>
                    {isLockedToPreset
                      ? `导入 ${selectedIds.length} 件到合集`
                      : alreadyExists
                      ? selectedIds.length > 0
                        ? `导入 ${selectedIds.length} 件到「${trimmedName}」`
                        : `打开「${trimmedName}」`
                      : selectedIds.length > 0
                      ? `创建合集并导入 (${selectedIds.length})`
                      : '创建空合集'}
                  </span>
                </button>
              </div>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
