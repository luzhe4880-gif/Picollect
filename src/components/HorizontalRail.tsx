import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import type { GalleryItem } from '@/src/types/gallery';
import { SpecimenCard } from './SpecimenCard';

interface HorizontalRailProps {
  items: GalleryItem[];
  cardSize: number;
  gridGap: number;
  showCheckerboard: boolean;
  availableCollections: string[];
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
  onSelect: (item: GalleryItem) => void;
  onRename: (id: string, nextName: string) => void;
  onUpdateCollections: (id: string, nextCollections: string[]) => void;
  onToggleStar: (id: string) => void;
  onDelete: (id: string) => void;
  onNotify: (message: string) => void;
}

export function HorizontalRail({
  items,
  cardSize,
  gridGap,
  showCheckerboard,
  availableCollections,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
  onSelect,
  onRename,
  onUpdateCollections,
  onToggleStar,
  onDelete,
  onNotify,
}: HorizontalRailProps) {
  const railRef = useRef<HTMLDivElement>(null);

  const scrollByAmount = (direction: 'left' | 'right') => {
    if (!railRef.current) return;
    const step = Math.max(260, cardSize + gridGap);
    const distance = direction === 'left' ? -step : step;
    railRef.current.scrollBy({ left: distance, behavior: 'smooth' });
  };

  return (
    <div className="relative">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          横向滑动浏览画廊，悬停或点击卡片可触发微放大与全屏检视
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="向左滑动"
            onClick={() => scrollByAmount('left')}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#111827] transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="向右滑动"
            onClick={() => scrollByAmount('right')}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-900/[0.08] bg-white text-[#111827] transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer dark:border-white/[0.1] dark:bg-[#14161A] dark:text-[#F4F5F7]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div
        ref={railRef}
        style={{ gap: `${gridGap}px` }}
        className="no-scrollbar flex items-stretch overflow-x-auto px-2 py-6 snap-x snap-mandatory scroll-smooth"
      >
        {items.map((item) => (
          <SpecimenCard
            key={item.id}
            item={item}
            cardSize={cardSize}
            showCheckerboard={showCheckerboard}
            availableCollections={availableCollections}
            isRailCard
            selectionMode={selectionMode}
            isSelected={selectedIds?.has(item.id) ?? false}
            onToggleSelect={onToggleSelect}
            onSelect={onSelect}
            onRename={onRename}
            onUpdateCollections={onUpdateCollections}
            onToggleStar={onToggleStar}
            onDelete={onDelete}
            onNotify={onNotify}
          />
        ))}
      </div>
    </div>
  );
}
