import { AlertTriangle, FolderMinus, Trash2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

interface DeleteCollectionModalProps {
  collectionName: string | null;
  itemCount: number;
  onClose: () => void;
  onConfirmDelete: (name: string, deleteItems: boolean) => void;
}

export function DeleteCollectionModal({
  collectionName,
  itemCount,
  onClose,
  onConfirmDelete,
}: DeleteCollectionModalProps) {
  return (
    <AnimatePresence>
      {collectionName && (
        <motion.div
          key="delete-collection-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-collection-title"
            className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-900/10 bg-white p-6 shadow-2xl dark:border-white/10 dark:bg-[#14161A]"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#DC2626] dark:bg-[#7F1D1D]/30 dark:text-[#FCA5A5]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h2
                    id="delete-collection-title"
                    className="font-display text-lg font-semibold tracking-tight text-[#111827] dark:text-[#F4F5F7]"
                  >
                    删除合集「{collectionName}」
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                    {itemCount > 0
                      ? `该合集当前包含 ${itemCount} 件藏品，请选择删除方式：`
                      : '该合集当前为空，删除后不会影响图库中的其他藏品。'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="关闭弹窗"
                onClick={onClose}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#6B7280] transition-colors hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  onConfirmDelete(collectionName, false);
                  onClose();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-xs font-medium text-white transition-opacity hover:opacity-90 cursor-pointer dark:bg-[#F4F5F7] dark:text-[#0B0C0E]"
              >
                <FolderMinus className="h-4 w-4" />
                <span>
                  {itemCount > 0 ? `仅删除合集（保留 ${itemCount} 件藏品及其他合集关联）` : '确认删除合集'}
                </span>
              </button>

              {itemCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onConfirmDelete(collectionName, true);
                    onClose();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-2.5 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#FEE2E2] cursor-pointer dark:border-[#F87171]/30 dark:bg-[#7F1D1D]/25 dark:text-[#FCA5A5] dark:hover:bg-[#7F1D1D]/40"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>连同合集内 {itemCount} 件藏品一并删除</span>
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-1 w-full rounded-xl px-4 py-2 text-xs font-medium text-[#6B7280] transition-colors hover:bg-slate-900/5 hover:text-[#111827] cursor-pointer dark:text-[#9CA3AF] dark:hover:bg-white/5 dark:hover:text-white"
              >
                取消
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
