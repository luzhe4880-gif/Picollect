import { Check, Copy, Folder, FolderPlus, ImageOff, Pencil, Star, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { GalleryItem } from '@/src/types/gallery';
import { formatCollectionsLabel, getItemCollections } from '@/src/utils/collections';

interface SpecimenCardProps {
  item: GalleryItem;
  cardSize: number;
  showCheckerboard: boolean;
  availableCollections: string[];
  isRailCard?: boolean;
  selectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (id: string) => void;
  onSelect: (item: GalleryItem) => void;
  onRename: (id: string, nextName: string) => void;
  onUpdateCollections: (id: string, nextCollections: string[]) => void;
  onToggleStar: (id: string) => void;
  onDelete: (id: string) => void;
  onNotify: (message: string) => void;
}

export function SpecimenCard({
  item,
  cardSize,
  showCheckerboard,
  availableCollections,
  isRailCard = false,
  selectionMode = false,
  isSelected = false,
  onToggleSelect,
  onSelect,
  onRename,
  onUpdateCollections,
  onToggleStar,
  onDelete,
  onNotify,
}: SpecimenCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(item.name);
  const [isCollectionMenuOpen, setIsCollectionMenuOpen] = useState(false);
  const [newColDraft, setNewColDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [imgError, setImgError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const itemCols = getItemCollections(item);

  useEffect(() => {
    setDraftName(item.name);
  }, [item.name]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  useEffect(() => {
    if (!isCollectionMenuOpen) return;
    const onOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsCollectionMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutsideClick);
    return () => window.removeEventListener('mousedown', onOutsideClick);
  }, [isCollectionMenuOpen]);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== item.name) {
      onRename(item.id, trimmed);
      onNotify(`已重命名为「${trimmed}」`);
    } else {
      setDraftName(item.name);
    }
    setIsEditing(false);
  };

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      if (item.svgCode) {
        await navigator.clipboard.writeText(item.svgCode);
        onNotify('已复制 SVG 矢量代码');
      } else if (item.src) {
        await navigator.clipboard.writeText(item.src);
        onNotify('已复制图片地址');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      onNotify('复制失败，请检查剪贴板权限');
    }
  };

  const isCompact = cardSize < 210;
  const iconDimension = Math.round(Math.min(88, Math.max(36, cardSize * 0.24)));

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{
        scale: isRailCard ? 1.045 : 1.03,
        y: -4,
        transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
      }}
      whileTap={{
        scale: 0.985,
        transition: { duration: 0.12, ease: [0.16, 1, 0.3, 1] },
      }}
      style={isRailCard ? { width: `${Math.max(220, cardSize)}px` } : undefined}
      className={`group relative flex flex-col rounded-2xl border bg-white transition-shadow duration-200 hover:shadow-[0_18px_40px_-14px_rgba(15,23,42,0.14)] dark:bg-[#14161A] dark:hover:shadow-[0_20px_44px_-14px_rgba(0,0,0,0.65)] ${
        isSelected
          ? 'border-[#2563EB] ring-2 ring-[#2563EB]/75 dark:border-[#3B82F6] dark:ring-[#3B82F6]/75'
          : 'border-slate-900/[0.07] dark:border-white/[0.08]'
      } ${isCompact ? 'p-2' : 'p-3'} ${isRailCard ? 'shrink-0 snap-center' : 'w-full'}`}
    >
      {/* Visual Stage (click to expand in Lightbox, or toggle selection in selection mode) */}
      <div
        role="button"
        tabIndex={0}
        aria-label={selectionMode ? `勾选 ${item.name}` : `预览 ${item.name}`}
        onClick={() => {
          if (selectionMode && onToggleSelect) {
            onToggleSelect(item.id);
          } else {
            onSelect(item);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (selectionMode && onToggleSelect) {
              onToggleSelect(item.id);
            } else {
              onSelect(item);
            }
          }
        }}
        className={`relative overflow-hidden rounded-xl cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
          isCompact ? 'aspect-square' : 'aspect-[4/3]'
        } ${
          item.kind === 'icon'
            ? showCheckerboard
              ? 'specimen-checker'
              : 'bg-[#F3F4F6] dark:bg-[#1B1E24]'
            : 'bg-[#ECEEF2] dark:bg-[#1B1E24]'
        }`}
      >
        {/* Inner artwork with subtle zoom on card hover */}
        {item.kind === 'icon' && item.svgCode ? (
          <div className="flex h-full w-full items-center justify-center p-6 text-[#111827] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 dark:text-[#F4F5F7]">
            <div
              style={{ width: `${iconDimension}px`, height: `${iconDimension}px` }}
              dangerouslySetInnerHTML={{ __html: item.svgCode }}
            />
          </div>
        ) : item.src && !imgError ? (
          <img
            src={item.src}
            alt={item.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-[#6B7280] dark:text-[#9CA3AF]">
            <ImageOff className="h-6 w-6 opacity-60" strokeWidth={1.6} />
            <span className="text-xs font-medium line-clamp-1">{item.name}</span>
          </div>
        )}

        {/* Top-left selection checkbox for overview multi-select */}
        {onToggleSelect && (
          <button
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={isSelected ? `取消勾选 ${item.name}` : `勾选 ${item.name}`}
            title={isSelected ? '取消勾选' : '勾选此藏品以导入合集'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(item.id);
            }}
            className={`absolute top-2.5 left-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-lg border shadow-sm backdrop-blur-sm transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer ${
              isSelected
                ? 'border-[#2563EB] bg-[#2563EB] text-white opacity-100'
                : selectionMode
                ? 'border-slate-900/20 bg-white/95 text-transparent opacity-100 hover:border-[#2563EB] dark:border-white/25 dark:bg-[#1F232A]/95'
                : 'border-slate-900/15 bg-white/90 text-transparent opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-[#2563EB] dark:border-white/20 dark:bg-[#1F232A]/90'
            }`}
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          </button>
        )}

        {/* Quick hover actions overlay */}
        {!selectionMode && (
          <div
            className={`absolute top-2.5 right-2.5 flex items-center gap-1.5 transition-opacity duration-150 ${
              item.starred ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            }`}
          >
          <button
            type="button"
            aria-label={copied ? '已复制' : '复制'}
            title={item.svgCode ? '复制 SVG 代码' : '复制资源路径'}
            onClick={handleCopy}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-[#111827] shadow-sm backdrop-blur-sm transition-transform duration-150 hover:scale-105 active:scale-95 opacity-0 group-hover:opacity-100 cursor-pointer dark:bg-[#1F232A]/90 dark:text-[#F4F5F7]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#16A34A]" /> : <Copy className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            aria-label={item.starred ? '取消收藏' : '加入收藏'}
            title={item.starred ? '取消收藏' : '加入收藏'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar(item.id);
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-lg backdrop-blur-sm shadow-sm transition-all duration-150 hover:scale-105 active:scale-95 cursor-pointer ${
              item.starred
                ? 'bg-white/95 text-[#D97706] dark:bg-[#1F232A]/95 dark:text-[#FBBF24]'
                : 'bg-white/90 text-[#4B5563] opacity-0 group-hover:opacity-100 dark:bg-[#1F232A]/90 dark:text-[#D1D5DB]'
            }`}
          >
            <Star className="h-3.5 w-3.5" fill={item.starred ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            aria-label={`删除 ${item.name}`}
            title="删除卡片"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-[#6B7280] shadow-sm backdrop-blur-sm transition-all duration-150 hover:scale-105 hover:text-[#DC2626] active:scale-95 opacity-0 group-hover:opacity-100 cursor-pointer dark:bg-[#1F232A]/90 dark:text-[#9CA3AF] dark:hover:text-[#F87171]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          </div>
        )}
      </div>

      {/* Card Footer: Inline Naming + Collection Switcher */}
      <div className="mt-2.5 px-1 pb-0.5">
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={draftName}
            aria-label="编辑卡片名称"
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitRename();
              } else if (e.key === 'Escape') {
                setDraftName(item.name);
                setIsEditing(false);
              }
            }}
            className="w-full rounded-lg border border-[#2563EB] bg-[#F8FAFC] px-2 py-1 text-sm font-medium text-[#111827] outline-none dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
          />
        ) : (
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              title="点击重命名"
              className="group/title flex min-w-0 items-center gap-1.5 text-left cursor-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
            >
              <h3
                className={`truncate font-medium tracking-tight text-[#111827] dark:text-[#F4F5F7] ${
                  isCompact ? 'text-xs' : 'text-[15px]'
                }`}
              >
                {item.name}
              </h3>
              <Pencil
                className="h-3 w-3 shrink-0 text-[#9CA3AF] opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 group-hover:opacity-70"
                strokeWidth={1.75}
              />
            </button>
          </div>
        )}

        <div className="relative mt-1 flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          <span className="font-mono-tabular shrink-0">{item.format}</span>
          {!isCompact && item.dimensions && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular shrink-0">{item.dimensions}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <div ref={menuRef} className="relative min-w-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsCollectionMenuOpen((v) => !v);
              }}
              title={itemCols.length > 0 ? `所属合集：${itemCols.join('、')}（点击多选）` : '点击勾选所属合集'}
              className="inline-flex max-w-full items-center gap-1 truncate hover:text-[#111827] dark:hover:text-[#F4F5F7] cursor-pointer"
            >
              <span className="truncate">{formatCollectionsLabel(item)}</span>
            </button>

            {isCollectionMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-full left-0 z-30 mb-1.5 w-52 overflow-hidden rounded-xl border border-slate-900/10 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#1C1F26]"
              >
                <div className="flex items-center justify-between px-2 py-1 text-[11px] font-medium text-[#9CA3AF]">
                  <span className="inline-flex items-center gap-1.5">
                    <Folder className="h-3 w-3" />
                    <span>加入合集（可多选）</span>
                  </span>
                  <span className="font-mono-tabular">{itemCols.length}</span>
                </div>
                <div className="max-h-40 overflow-y-auto">
                  {availableCollections.map((col) => {
                    const checked = itemCols.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => {
                          const next = checked
                            ? itemCols.filter((c) => c !== col)
                            : [...itemCols, col];
                          onUpdateCollections(item.id, next);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-[#EFF6FF] font-medium text-[#1D4ED8] dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]'
                            : 'text-[#4B5563] hover:bg-[#F8FAFC] dark:text-[#D1D5DB] dark:hover:bg-white/5'
                        }`}
                      >
                        <span className="truncate">{col}</span>
                        {checked && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = newColDraft.trim();
                    if (!trimmed) return;
                    if (!itemCols.includes(trimmed)) {
                      onUpdateCollections(item.id, [...itemCols, trimmed]);
                      onNotify(`已加入合集「${trimmed}」`);
                    }
                    setNewColDraft('');
                  }}
                  className="mt-1.5 flex items-center gap-1 border-t border-slate-900/[0.06] pt-1.5 dark:border-white/[0.08]"
                >
                  <input
                    type="text"
                    value={newColDraft}
                    onChange={(e) => setNewColDraft(e.target.value)}
                    placeholder="新合集名..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-900/10 bg-[#F8FAFC] px-2 py-1 text-[11px] text-[#111827] outline-none focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                  />
                  <button
                    type="submit"
                    disabled={!newColDraft.trim()}
                    title="新建并加入"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#111827] text-white disabled:opacity-40 cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
                  >
                    <FolderPlus className="h-3 w-3" />
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.article>
  );
}
