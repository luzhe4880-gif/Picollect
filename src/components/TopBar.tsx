import { Plus } from 'lucide-react';
import type { FilterCategory } from '@/src/types/gallery';

interface TopBarProps {
  activeCategory: FilterCategory;
  onCategoryChange: (category: FilterCategory) => void;
  onOpenAddModal: () => void;
}

const NAV_ITEMS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: '全部藏品' },
  { id: 'icon', label: '图标 Icon' },
  { id: 'image', label: '视觉图片' },
  { id: 'collections', label: '合集' },
  { id: 'starred', label: '个人收藏' },
];

export function TopBar({ activeCategory, onCategoryChange, onOpenAddModal }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-900/[0.08] bg-[#F6F7F9]/90 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#0B0C0E]/90">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-4 md:px-10">
        {/* Zone 1: Single-element Wordmark */}
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className="font-display text-lg font-semibold tracking-tight text-[#111827] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-md dark:text-[#F4F5F7]"
        >
          Picollect
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="藏品分类" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeCategory === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onCategoryChange(item.id)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded ${
                  isActive
                    ? 'text-[#111827] dark:text-[#F4F5F7]'
                    : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F4F5F7]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#111827] dark:bg-[#F4F5F7]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2 text-sm font-medium text-white transition-transform duration-150 hover:bg-[#1F2937] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 dark:bg-[#F4F5F7] dark:text-[#0B0C0E] dark:hover:bg-white"
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            <span>添加藏品</span>
          </button>
        </div>
      </div>
    </header>
  );
}
