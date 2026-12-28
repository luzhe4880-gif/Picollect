import { Check, ClipboardPaste, Code2, FolderPlus, ImagePlus, Link2, Upload, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AssetKind, GalleryItem } from '@/src/types/gallery';
import { dedupeCollectionNames, withItemCollections } from '@/src/utils/collections';
import { ensureItemFingerprints } from '@/src/utils/dedup';
import {
  parseClipboardDataToItems,
  parseFileToGalleryItem,
  readNavigatorClipboardItems,
} from '@/src/utils/fileImport';
import { extractSvgDimensions, sanitizeSvg } from '@/src/utils/svg';

interface AddAssetModalProps {
  open: boolean;
  defaultCollection?: string;
  availableCollections: string[];
  onClose: () => void;
  onAddItems: (items: GalleryItem[]) => void | Promise<void>;
  onNotify: (message: string) => void;
}

type ImportTab = 'file' | 'paste' | 'svg' | 'url';

export function AddAssetModal({
  open,
  defaultCollection,
  availableCollections,
  onClose,
  onAddItems,
  onNotify,
}: AddAssetModalProps) {
  const [tab, setTab] = useState<ImportTab>('paste');
  const [customName, setCustomName] = useState('');
  const [selectedCollections, setSelectedCollections] = useState<string[]>([
    defaultCollection || '精选灵感',
  ]);
  const [newCollectionInput, setNewCollectionInput] = useState('');
  const [svgInput, setSvgInput] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [urlKind, setUrlKind] = useState<AssetKind>('image');
  const [isDragging, setIsDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetAndClose = useCallback(() => {
    setCustomName('');
    setNewCollectionInput('');
    setSvgInput('');
    setImageUrl('');
    setIsDragging(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (open) {
      setSelectedCollections([defaultCollection || '精选灵感']);
      setNewCollectionInput('');
    }
  }, [open, defaultCollection]);

  const effectiveCollections = useMemo(
    () =>
      dedupeCollectionNames([
        ...selectedCollections,
        newCollectionInput.trim() || undefined,
      ]),
    [selectedCollections, newCollectionInput]
  );

  const collectionChips = useMemo(
    () => dedupeCollectionNames([...availableCollections, ...selectedCollections]),
    [availableCollections, selectedCollections]
  );

  const applySelectedCollections = useCallback(
    (parsedItems: GalleryItem[]) => {
      if (effectiveCollections.length === 0) return parsedItems;
      return parsedItems.map((item) => withItemCollections(item, effectiveCollections));
    },
    [effectiveCollections]
  );

  useEffect(() => {
    if (!open || tab !== 'paste') return;
    const onModalPaste = async (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return;
      if (!e.clipboardData) return;

      e.preventDefault();
      setBusy(true);
      try {
        const parsed = await parseClipboardDataToItems(
          e.clipboardData,
          effectiveCollections[0],
          customName.trim() || undefined
        );
        if (parsed.length > 0) {
          await onAddItems(applySelectedCollections(parsed));
          resetAndClose();
        } else {
          onNotify('剪贴板中未检测到图片、图片链接或 SVG');
        }
      } finally {
        setBusy(false);
      }
    };
    window.addEventListener('paste', onModalPaste);
    return () => window.removeEventListener('paste', onModalPaste);
  }, [
    open,
    tab,
    effectiveCollections,
    customName,
    onAddItems,
    onNotify,
    resetAndClose,
    applySelectedCollections,
  ]);

  const handleReadClipboardButton = async () => {
    setBusy(true);
    try {
      const parsed = await readNavigatorClipboardItems(
        effectiveCollections[0],
        customName.trim() || undefined
      );
      if (parsed.length > 0) {
        await onAddItems(applySelectedCollections(parsed));
        resetAndClose();
      } else {
        onNotify('未检测到图片，可先在网页右键“复制图片”或直接按 Ctrl/Cmd+V');
      }
    } catch {
      onNotify('浏览器未授权剪贴板读取，请直接按 Ctrl/Cmd+V 粘贴');
    } finally {
      setBusy(false);
    }
  };

  const sanitizedPreviewSvg = useMemo(() => {
    if (!svgInput.trim()) return null;
    return sanitizeSvg(svgInput);
  }, [svgInput]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setBusy(true);
    try {
      const files = Array.from(fileList);
      const results = await Promise.all(
        files.map((file) => parseFileToGalleryItem(file, effectiveCollections[0]))
      );
      const valid = results.filter((item): item is GalleryItem => item !== null);
      if (valid.length === 1 && customName.trim()) {
        valid[0].name = customName.trim();
      }
      if (valid.length > 0) {
        await onAddItems(applySelectedCollections(valid));
        resetAndClose();
      } else {
        onNotify('未识别到有效的图片或 SVG 文件');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSvgSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sanitizedPreviewSvg) {
      onNotify('请输入有效的 SVG 代码');
      return;
    }
    const cols = effectiveCollections.length > 0 ? effectiveCollections : ['极简线性图标'];
    const newItem = await ensureItemFingerprints({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: customName.trim() || '自定义矢量图标',
      kind: 'icon',
      format: 'SVG',
      svgCode: sanitizedPreviewSvg,
      dimensions: extractSvgDimensions(svgInput),
      collection: cols[0],
      collections: cols,
      starred: false,
      createdAt: Date.now(),
    });
    await onAddItems([newItem]);
    resetAndClose();
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = imageUrl.trim();
    if (!trimmedUrl) {
      onNotify('请输入图片或图标链接');
      return;
    }
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:' && parsed.protocol !== 'data:') {
        onNotify('仅支持 http/https 或 data 图片链接');
        return;
      }
    } catch {
      onNotify('请输入有效的 URL 地址');
      return;
    }

    const cols = effectiveCollections.length > 0 ? effectiveCollections : ['网络收集'];
    const newItem = await ensureItemFingerprints({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: customName.trim() || '网络视觉藏品',
      kind: urlKind,
      format: 'URL',
      src: trimmedUrl,
      dimensions: '自适应',
      collection: cols[0],
      collections: cols,
      starred: false,
      createdAt: Date.now(),
    });
    await onAddItems([newItem]);
    resetAndClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="add-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={resetAndClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-3xl border border-slate-900/10 bg-white p-6 shadow-2xl md:p-8 dark:border-white/10 dark:bg-[#14161A]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F4F5F7]">
                  添加新藏品
                </h2>
                <p className="mt-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                  支持上传本地图片与 SVG，或直接粘贴矢量代码并命名
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={resetAndClose}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Segmented Mode Selector */}
            <div className="mt-6 grid grid-cols-4 gap-1 rounded-xl bg-[#F3F4F6] p-1 dark:bg-[#0B0C0E]">
              <button
                type="button"
                onClick={() => setTab('paste')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'paste'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-[#F4F5F7]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F4F5F7]'
                }`}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                <span>粘贴导入</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('file')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'file'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-[#F4F5F7]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F4F5F7]'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>本地上传</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('svg')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'svg'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-[#F4F5F7]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F4F5F7]'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>SVG 代码</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('url')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  tab === 'url'
                    ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-[#F4F5F7]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F4F5F7]'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>图片链接</span>
              </button>
            </div>

            {/* Common Name & Multi-Collection Fields */}
            <div className="mt-5 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  卡片命名
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder={tab === 'file' ? '单文件可自定义，默认取文件名' : '留空将自动命名'}
                  className="mt-1.5 w-full rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3.5 py-2 text-sm text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    存入合集（可多选，重复照片会自动合并关联）
                  </label>
                  <span className="font-mono-tabular text-[11px] text-[#9CA3AF]">
                    已选 {effectiveCollections.length} 个
                  </span>
                </div>
                <div className="mt-1.5 flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {collectionChips.map((col) => {
                    const checked = selectedCollections.includes(col);
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() =>
                          setSelectedCollections((prev) =>
                            prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#2563EB]/40 bg-[#EFF6FF] text-[#1D4ED8] dark:border-[#3B82F6]/40 dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]'
                            : 'border-slate-900/10 bg-[#F8FAFC] text-[#4B5563] hover:border-slate-900/25 dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#9CA3AF] dark:hover:text-white'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 shrink-0" />}
                        <span>{col}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    value={newCollectionInput}
                    onChange={(e) => setNewCollectionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        const trimmed = newCollectionInput.trim();
                        if (trimmed && !selectedCollections.includes(trimmed)) {
                          setSelectedCollections((prev) => [...prev, trimmed]);
                        }
                        setNewCollectionInput('');
                      }
                    }}
                    placeholder="输入新合集名称并添加..."
                    className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#111827] outline-none focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                  />
                  <button
                    type="button"
                    disabled={!newCollectionInput.trim()}
                    onClick={() => {
                      const trimmed = newCollectionInput.trim();
                      if (trimmed && !selectedCollections.includes(trimmed)) {
                        setSelectedCollections((prev) => [...prev, trimmed]);
                      }
                      setNewCollectionInput('');
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-900/10 bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:border-white/10 dark:bg-[#1C1F26] dark:text-[#F4F5F7]"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>追加</span>
                  </button>
                </div>
              </div>
            </div>

            {tab === 'paste' && (
              <div className="mt-5">
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-900/15 bg-[#F8FAFC] px-6 py-10 text-center dark:border-white/15 dark:bg-[#0B0C0E]">
                  <ClipboardPaste className="h-8 w-8 text-[#6B7280] dark:text-[#9CA3AF]" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-medium text-[#111827] dark:text-[#F4F5F7]">
                    {busy ? '正在解析剪贴板内容...' : '在网页右键“复制图片”后，直接按 Ctrl / Cmd + V 粘贴'}
                  </p>
                  <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                    同时支持截图、复制图片地址、以及复制 SVG 矢量代码；也可在画廊主界面随时直接粘贴。
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleReadClipboardButton}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-xs font-medium text-white transition-transform duration-150 hover:bg-[#1F2937] active:scale-[0.98] disabled:opacity-50 cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E] dark:hover:bg-white"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    <span>一键读取剪贴板导入</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'file' && (
              <div className="mt-5">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*,.svg"
                  onChange={(e) => handleFiles(e.target.files)}
                  className="hidden"
                />
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handleFiles(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors cursor-pointer ${
                    isDragging
                      ? 'border-[#2563EB] bg-[#EFF6FF]/70 dark:bg-[#1E3A8A]/20'
                      : 'border-slate-900/15 bg-[#F8FAFC] hover:border-slate-900/30 dark:border-white/15 dark:bg-[#0B0C0E] dark:hover:border-white/30'
                  }`}
                >
                  <ImagePlus className="h-8 w-8 text-[#6B7280] dark:text-[#9CA3AF]" strokeWidth={1.5} />
                  <p className="mt-3 text-sm font-medium text-[#111827] dark:text-[#F4F5F7]">
                    {busy ? '正在解析文件...' : '点击选择或将文件拖拽至此处'}
                  </p>
                  <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                    支持批量导入 SVG、PNG、JPG、WEBP，导入后可随时点击名称修改
                  </p>
                </div>
              </div>
            )}

            {tab === 'svg' && (
              <form onSubmit={handleSvgSubmit} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_120px]">
                  <div>
                    <label className="block text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                      粘贴 SVG 代码
                    </label>
                    <textarea
                      rows={5}
                      value={svgInput}
                      onChange={(e) => setSvgInput(e.target.value)}
                      placeholder='<svg viewBox="0 0 24 24" ...>...</svg>'
                      className="mt-1.5 w-full rounded-xl border border-slate-900/10 bg-[#F8FAFC] p-3 font-mono-tabular text-xs text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                      实时预览
                    </span>
                    <div className="mt-1.5 flex h-[118px] items-center justify-center rounded-xl border border-slate-900/10 bg-[#F3F4F6] p-5 text-[#111827] dark:border-white/10 dark:bg-[#1B1E24] dark:text-[#F4F5F7]">
                      {sanitizedPreviewSvg ? (
                        <div className="h-14 w-14" dangerouslySetInnerHTML={{ __html: sanitizedPreviewSvg }} />
                      ) : (
                        <span className="text-[11px] text-[#9CA3AF]">等待输入</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:text-white"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={!sanitizedPreviewSvg}
                    className="rounded-xl bg-[#111827] px-5 py-2 text-sm font-medium text-white transition-opacity disabled:opacity-40 cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
                  >
                    添加到画廊
                  </button>
                </div>
              </form>
            )}

            {tab === 'url' && (
              <form onSubmit={handleUrlSubmit} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                    资源 URL 地址
                  </label>
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://example.com/icon.svg"
                    className="mt-1.5 w-full rounded-xl border border-slate-900/10 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#111827] outline-none transition-colors focus:border-[#2563EB] dark:border-white/10 dark:bg-[#0B0C0E] dark:text-[#F4F5F7]"
                  />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">归类类型</span>
                  <div className="flex items-center gap-1 rounded-lg bg-[#F3F4F6] p-1 dark:bg-[#0B0C0E]">
                    <button
                      type="button"
                      onClick={() => setUrlKind('image')}
                      className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                        urlKind === 'image'
                          ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-white'
                          : 'text-[#6B7280] dark:text-[#9CA3AF]'
                      }`}
                    >
                      视觉图片
                    </button>
                    <button
                      type="button"
                      onClick={() => setUrlKind('icon')}
                      className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                        urlKind === 'icon'
                          ? 'bg-white text-[#111827] shadow-sm dark:bg-[#1C1F26] dark:text-white'
                          : 'text-[#6B7280] dark:text-[#9CA3AF]'
                      }`}
                    >
                      图标 Icon
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="rounded-xl px-4 py-2 text-sm font-medium text-[#6B7280] hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:text-white"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#111827] px-5 py-2 text-sm font-medium text-white cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
                  >
                    添加到画廊
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
