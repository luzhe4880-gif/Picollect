import { Check, FileCode2, Laptop } from 'lucide-react';
import { useState } from 'react';
import { useOnlineStatus, usePWAInstall } from '@/src/hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onDownloadStandalone: () => Promise<void>;
  onNotify: (message: string) => void;
}

export function PWAInstallButton({ onDownloadStandalone, onNotify }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [exporting, setExporting] = useState(false);

  const handleExportHtml = async () => {
    setExporting(true);
    try {
      await onDownloadStandalone();
      onNotify('已下载 Picollect 离线单文件版 (.html)，双击即可在本地直接打开');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={handleExportHtml}
        disabled={exporting}
        title="下载独立离线单文件版 (.html)，双击即可本地离线使用"
        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.08] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
      >
        <FileCode2 className="h-3.5 w-3.5" />
        <span>{exporting ? '打包中...' : '离线单文件版'}</span>
      </button>

      {!isInstalled && isInstallable && (
        <button
          type="button"
          onClick={async () => {
            const ok = await install();
            if (ok) {
              onNotify('已将 Picollect 安装到本机桌面');
            }
          }}
          title="安装 Picollect 到本机桌面"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-900/[0.08] bg-white px-3 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F3F4F6] whitespace-nowrap shrink-0 cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7] dark:hover:bg-[#1E222A]"
        >
          <Laptop className="h-3.5 w-3.5" />
          <span>安装桌面版</span>
        </button>
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-xl border border-[#D97706]/30 bg-[#FEF3C7] px-3.5 py-2 text-xs font-medium text-[#92400E] shadow-md dark:bg-[#451A03] dark:text-[#FCD34D]"
    >
      <Check className="h-3.5 w-3.5" />
      <span>离线模式 · 本地缓存运行中</span>
    </div>
  );
}
