import { FolderPlus, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { GalleryItem } from '@/src/types/gallery';

export interface CollectionSummary {
  name: string;
  items: GalleryItem[];
  iconCount: number;
  imageCount: number;
}

interface CollectionGalleryProps {
  collections: CollectionSummary[];
  cardSize: number;
  gridGap: number;
  showCheckerboard: boolean;
  onOpenCollection: (name: string) => void;
  onOpenCreateModal: () => void;
  onCreateCollection: (name: string) => void;
  onRenameCollection: (oldName: string, newName: string) => void;
  onDeleteCollection: (name: string) => void;
}

interface CollectionCardProps {
  summary: CollectionSummary;
  showCheckerboard: boolean;
  onOpen: () => void;
  onRename: (newName: string) => void;
  onDelete: () => void;
}

function CollectionCard({
  summary,
  showCheckerboard,
  onOpen,
  onRename,
  onDelete,
}: CollectionCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState(summary.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(summary.name);
  }, [summary.name]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commitRename = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== summary.name) {
      onRename(trimmed);
    } else {
      setDraftName(summary.name);
    }
    setIsEditing(false);
  };

  const previews = summary.items.slice(0, 4);
  const slots = Array.from({ length: 4 }, (_, idx) => previews[idx] ?? null);

  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      whileHover={{
        scale: 1.028,
        y: -4,
        transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
      }}
      whileTap={{
        scale: 0.985,
        transition: { duration: 0.12, ease: [0.16, 1, 0.3, 1] },
      }}
      className="group relative flex flex-col rounded-2xl border border-slate-900/[0.07] bg-white p-3 transition-shadow duration-200 hover:shadow-[0_18px_40px_-14px_rgba(15,23,42,0.14)] dark:border-white/[0.08] dark:bg-[#14161A] dark:hover:shadow-[0_20px_44px_-14px_rgba(0,0,0,0.65)]"
    >
      {/* 2x2 Mosaic Preview Stage */}
      <div
        role="button"
        tabIndex={0}
        aria-label={`打开合集 ${summary.name}`}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        className="relative grid aspect-[4/3] grid-cols-2 grid-rows-2 gap-1.5 overflow-hidden rounded-xl bg-[#ECEEF2] p-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] dark:bg-[#1B1E24]"
      >
        {slots.map((slot, idx) => (
          <div
            key={slot ? slot.id : `empty-${idx}`}
            className={`relative overflow-hidden rounded-lg flex items-center justify-center ${
              slot?.kind === 'icon'
                ? showCheckerboard
                  ? 'specimen-checker'
                  : 'bg-[#F8F9FB] dark:bg-[#14161A]'
                : 'bg-white/70 dark:bg-[#14161A]/80'
            }`}
          >
            {slot ? (
              slot.kind === 'icon' && slot.svgCode ? (
                <div
                  className="h-7 w-7 text-[#111827] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 dark:text-[#F4F5F7]"
                  dangerouslySetInnerHTML={{ __html: slot.svgCode }}
                />
              ) : slot.src ? (
                <img
                  src={slot.src}
                  alt={slot.name}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]"
                />
              ) : (
                <ImageOff className="h-4 w-4 text-[#9CA3AF]" />
              )
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-slate-900/10 dark:bg-white/10" />
            )}
          </div>
        ))}

        {/* Quick hover delete collection button */}
        <button
          type="button"
          aria-label={`删除合集 ${summary.name}`}
          title="移除合集（藏品将归入未分组）"
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-white/90 text-[#6B7280] shadow-sm backdrop-blur-sm transition-all duration-150 hover:scale-105 hover:text-[#DC2626] active:scale-95 opacity-0 group-hover:opacity-100 cursor-pointer dark:bg-[#1F232A]/90 dark:text-[#9CA3AF] dark:hover:text-[#F87171]"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Collection Footer: Inline Naming + Unboxed Stats */}
      <div className="mt-3 px-1 pb-0.5">
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={draftName}
            aria-label="重命名合集"
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitRename();
              } else if (e.key === 'Escape') {
                setDraftName(summary.name);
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
              title="点击重命名合集"
              className="group/title flex min-w-0 items-center gap-1.5 text-left cursor-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
            >
              <h3 className="truncate text-[15px] font-medium tracking-tight text-[#111827] dark:text-[#F4F5F7]">
                {summary.name}
              </h3>
              <Pencil
                className="h-3 w-3 shrink-0 text-[#9CA3AF] opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 group-hover:opacity-70"
                strokeWidth={1.75}
              />
            </button>

            <button
              type="button"
              aria-label={`删除合集 ${summary.name}`}
              title={`删除合集「${summary.name}」`}
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#9CA3AF] transition-colors hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer dark:hover:bg-[#7F1D1D]/30 dark:hover:text-[#F87171]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] truncate">
          <span className="font-mono-tabular">{summary.items.length} 件藏品</span>
          {summary.iconCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{summary.iconCount} 图标</span>
            </>
          )}
          {summary.imageCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">{summary.imageCount} 图片</span>
            </>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export function CollectionGallery({
  collections,
  cardSize,
  gridGap,
  showCheckerboard,
  onOpenCollection,
  onOpenCreateModal,
  onCreateCollection,
  onRenameCollection,
  onDeleteCollection,
}: CollectionGalleryProps) {
  const [newCollectionName, setNewCollectionName] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed) return;
    onCreateCollection(trimmed);
    setNewCollectionName('');
  };

  return (
    <div className="space-y-6">
      {/* Quick Create Collection Bar */}
      <form onSubmit={handleCreate} className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          点击合集封面进入浏览，点击合集名称可直接重命名，也可从图库总览勾选藏品建集
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newCollectionName}
            onChange={(e) => setNewCollectionName(e.target.value)}
            placeholder="快速输入新合集名称..."
            aria-label="新合集名称"
            className="w-48 rounded-xl border border-slate-900/[0.08] bg-white px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#9CA3AF] outline-none transition-colors focus:border-[#2563EB] dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7]"
          />
          <button
            type="submit"
            disabled={!newCollectionName.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.08] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-opacity hover:bg-[#F3F4F6] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>快速新建</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-medium text-white transition-transform active:scale-[0.98] whitespace-nowrap cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>新建并勾选导入</span>
          </button>
        </div>
      </form>

      {/* Responsive Dynamic Grid Matching Size & Density Sliders */}
      <div
        className="grid"
        style={{
          gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${cardSize}px), 1fr))`,
          gap: `${gridGap}px`,
        }}
      >
        {collections.map((col) => (
          <CollectionCard
            key={col.name}
            summary={col}
            showCheckerboard={showCheckerboard}
            onOpen={() => onOpenCollection(col.name)}
            onRename={(nextName) => onRenameCollection(col.name, nextName)}
            onDelete={() => onDeleteCollection(col.name)}
          />
        ))}
      </div>
    </div>
  );
}
