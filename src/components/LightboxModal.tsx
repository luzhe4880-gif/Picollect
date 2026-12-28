import { Check, ChevronLeft, ChevronRight, Copy, Download, FolderPlus, Star, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import type { GalleryItem } from '@/src/types/gallery';
import { dedupeCollectionNames, getItemCollections } from '@/src/utils/collections';
import { svgToDataUrl } from '@/src/utils/svg';

interface LightboxModalProps {
  item: GalleryItem | null;
  hasPrev: boolean;
  hasNext: boolean;
  availableCollections: string[];
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRename: (id: string, nextName: string) => void;
  onUpdateCollections: (id: string, nextCollections: string[]) => void;
  onToggleStar: (id: string) => void;
  onDelete: (id: string) => void;
  onNotify: (message: string) => void;
}

type BackdropMode = 'soft' | 'checker' | 'obsidian';

export function LightboxModal({
  item,
  hasPrev,
  hasNext,
  availableCollections,
  onClose,
  onPrev,
  onNext,
  onRename,
  onUpdateCollections,
  onToggleStar,
  onDelete,
  onNotify,
}: LightboxModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [newCollectionInput, setNewCollectionInput] = useState('');
  const [backdrop, setBackdrop] = useState<BackdropMode>('soft');
  const [copied, setCopied] = useState(false);

  const itemCollections = useMemo(() => (item ? getItemCollections(item) : []), [item]);
  const allCandidateCollections = useMemo(
    () => dedupeCollectionNames([...availableCollections, ...itemCollections]),
    [availableCollections, itemCollections]
  );

  useEffect(() => {
    if (item) {
      setNameInput(item.name);
      setNewCollectionInput('');
      setBackdrop(item.kind === 'icon' ? 'soft' : 'obsidian');
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') {
        onClose();
      } else if (!isInput && e.key === 'ArrowLeft' && hasPrev) {
        onPrev();
      } else if (!isInput && e.key === 'ArrowRight' && hasNext) {
        onNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, hasPrev, hasNext, onClose, onPrev, onNext]);

  const handleCopy = async () => {
    if (!item) return;
    try {
      if (item.svgCode) {
        await navigator.clipboard.writeText(item.svgCode);
        onNotify('已复制 SVG 代码到剪贴板');
      } else if (item.src) {
        await navigator.clipboard.writeText(item.src);
        onNotify('已复制图片路径');
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      onNotify('无法访问剪贴板');
    }
  };

  const handleDownload = () => {
    if (!item) return;
    const link = document.createElement('a');
    if (item.svgCode) {
      link.href = svgToDataUrl(item.svgCode);
      link.download = `${item.name}.svg`;
    } else if (item.src) {
      link.href = item.src;
      link.download = `${item.name}.${item.format.toLowerCase()}`;
    } else {
      return;
    }
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify(`开始下载「${item.name}」`);
  };

  const stageBgClass =
    backdrop === 'checker'
      ? 'specimen-checker text-[#111827] dark:text-[#F4F5F7]'
      : backdrop === 'obsidian'
      ? 'bg-[#0F1115] text-[#F4F5F7]'
      : 'bg-[#F1F3F6] text-[#111827] dark:bg-[#191C22] dark:text-[#F4F5F7]';

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          key="lightbox-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm md:p-8"
        >
          <motion.div
            key={item.id}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-slate-900/10 bg-white shadow-2xl lg:grid lg:grid-cols-[1.45fr_1fr] dark:border-white/10 dark:bg-[#14161A]"
          >
            {/* Left / Top: Large Specimen Viewport */}
            <div className={`relative flex min-h-[320px] items-center justify-center p-8 md:min-h-[480px] ${stageBgClass}`}>
              {item.kind === 'icon' && item.svgCode ? (
                <motion.div
                  initial={{ scale: 0.88, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  className="h-44 w-44 md:h-56 md:w-56"
                  dangerouslySetInnerHTML={{ __html: item.svgCode }}
                />
              ) : item.src ? (
                <motion.img
                  initial={{ scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  src={item.src}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[60vh] w-auto rounded-xl object-contain shadow-lg"
                />
              ) : null}

              {/* Prev / Next Navigation */}
              {hasPrev && (
                <button
                  type="button"
                  aria-label="上一张"
                  onClick={onPrev}
                  className="absolute left-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer dark:bg-[#1E222A]/90 dark:text-white"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
              )}
              {hasNext && (
                <button
                  type="button"
                  aria-label="下一张"
                  onClick={onNext}
                  className="absolute right-4 top-1/2 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#111827] shadow-md transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer dark:bg-[#1E222A]/90 dark:text-white"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              )}

              {/* Backdrop switcher */}
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 rounded-xl bg-white/90 p-1 shadow-sm backdrop-blur-md dark:bg-[#1E222A]/90">
                {(
                  [
                    { id: 'soft', label: '浅灰' },
                    { id: 'checker', label: '棋盘' },
                    { id: 'obsidian', label: '深黑' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setBackdrop(mode.id)}
                    className={`rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                      backdrop === mode.id
                        ? 'bg-[#111827] text-white dark:bg-white dark:text-[#0B0C0E]'
                        : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-white'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right: Clean Inspector & Naming Panel */}
            <div className="flex flex-col justify-between p-6 md:p-8">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    {item.kind === 'icon' ? '矢量图标藏品' : '视觉图片藏品'}
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{item.format}</span>
                  </span>
                  <button
                    type="button"
                    aria-label="关闭预览"
                    onClick={onClose}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                {/* Card Name Editor */}
                <div className="mt-6">
                  <label
                    htmlFor="lightbox-name-input"
                    className="block text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]"
                  >
                    卡片名称
                  </label>
                  <input
                    id="lightbox-name-input"
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    onBlur={() => {
                      const trimmed = nameInput.trim();
                      if (trimmed && trimmed !== item.name) {
                        onRename(item.id, trimmed);
                        onNotify(`已重命名为「${trimmed}」`);
                      } else {
                        setNameInput(item.name);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        (e.target as HTMLInputElement).blur();
                      }
                    }}
                    className="mt-2 w-full rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3.5 py-2.5 text-lg font-semibold tracking-tight text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                  />
                </div>

                {/* Multi-Collection Group Editor */}
                <div className="mt-5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                      所属合集（可多选，同图可存多个合集）
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                      已选 {itemCollections.length} 个
                    </span>
                  </div>

                  <div className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                    {allCandidateCollections.map((col) => {
                      const active = itemCollections.includes(col);
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => {
                            const next = active
                              ? itemCollections.filter((c) => c !== col)
                              : [...itemCollections, col];
                            onUpdateCollections(item.id, next);
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/40 dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]'
                              : 'border-slate-900/10 bg-[#F8FAFC] text-[#4B5563] hover:border-slate-900/25 dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#9CA3AF] dark:hover:text-white'
                          }`}
                        >
                          {active && <Check className="h-3 w-3 shrink-0" />}
                          <span>{col}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      id="lightbox-collection-input"
                      type="text"
                      value={newCollectionInput}
                      onChange={(e) => setNewCollectionInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          const trimmed = newCollectionInput.trim();
                          if (!trimmed) return;
                          if (!itemCollections.includes(trimmed)) {
                            onUpdateCollections(item.id, [...itemCollections, trimmed]);
                            onNotify(`已加入合集「${trimmed}」`);
                          }
                          setNewCollectionInput('');
                        }
                      }}
                      placeholder="输入新合集名称并加入..."
                      className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                    />
                    <button
                      type="button"
                      disabled={!newCollectionInput.trim()}
                      onClick={() => {
                        const trimmed = newCollectionInput.trim();
                        if (!trimmed) return;
                        if (!itemCollections.includes(trimmed)) {
                          onUpdateCollections(item.id, [...itemCollections, trimmed]);
                          onNotify(`已加入合集「${trimmed}」`);
                        }
                        setNewCollectionInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-900/10 bg-white px-3 py-1.5 text-xs font-medium text-[#111827] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-white/10 dark:bg-[#1C1F26] dark:text-[#F4F5F7]"
                    >
                      <FolderPlus className="h-3.5 w-3.5" />
                      <span>加入</span>
                    </button>
                  </div>
                </div>

                {/* Clean Technical Specs */}
                <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-900/[0.08] pt-5 text-sm dark:border-white/[0.08]">
                  <div>
                    <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">原始尺寸</dt>
                    <dd className="mt-1 font-mono-tabular font-medium text-[#111827] dark:text-[#F4F5F7]">
                      {item.dimensions || '自适应'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">收录时间</dt>
                    <dd className="mt-1 font-mono-tabular font-medium text-[#111827] dark:text-[#F4F5F7]">
                      {new Date(item.createdAt).toLocaleDateString('zh-CN')}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-2.5 border-t border-slate-900/[0.08] pt-5 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-medium text-white transition-transform duration-150 hover:bg-[#1F2937] active:scale-[0.98] whitespace-nowrap cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E] dark:hover:bg-white"
                >
                  {copied ? <Check className="h-4 w-4 text-[#16A34A]" /> : <Copy className="h-4 w-4" />}
                  <span>{item.svgCode ? '复制 SVG' : '复制路径'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownload}
                  aria-label="下载文件"
                  title="下载文件"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-900/10 text-[#111827] transition-colors hover:bg-slate-900/5 cursor-pointer dark:border-white/10 dark:text-[#F4F5F7] dark:hover:bg-white/10"
                >
                  <Download className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onToggleStar(item.id)}
                  aria-label={item.starred ? '取消收藏' : '加入收藏'}
                  title={item.starred ? '取消收藏' : '加入收藏'}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
                    item.starred
                      ? 'border-[#D97706]/30 bg-[#FEF3C7]/60 text-[#D97706] dark:bg-[#78350F]/30 dark:text-[#FBBF24]'
                      : 'border-slate-900/10 text-[#111827] hover:bg-slate-900/5 dark:border-white/10 dark:text-[#F4F5F7] dark:hover:bg-white/10'
                  }`}
                >
                  <Star className="h-4 w-4" fill={item.starred ? 'currentColor' : 'none'} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDelete(item.id);
                    onClose();
                  }}
                  aria-label="删除此藏品"
                  title="删除此藏品"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-900/10 text-[#6B7280] transition-colors hover:border-[#DC2626]/30 hover:bg-[#FEE2E2]/60 hover:text-[#DC2626] cursor-pointer dark:border-white/10 dark:text-[#9CA3AF] dark:hover:bg-[#7F1D1D]/30 dark:hover:text-[#F87171]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
