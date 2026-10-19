import { cn } from '@/lib/utils'
import type { ProductSort } from '@/types'

// NEX-202 AC-3: chỉ có newest, price_asc, price_desc. Không gửi sort thì BE xếp newest, nên newest là mặc định
const OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
]

interface SortBarProps {
  value?: ProductSort
  onChange: (sort: ProductSort | undefined) => void
}

export default function SortBar({ value, onChange }: SortBarProps) {
  return (
    <div className="flex items-center gap-2 text-[13px]">
      <span className="shrink-0 text-muted max-sm:hidden">Sort by:</span>
      <div
        role="radiogroup"
        aria-label="Sort products"
        className="flex max-w-full overflow-x-auto rounded border border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {OPTIONS.map((option) => {
          const active = option.value === (value ?? 'newest')
          return (
            <button
              key={option.label}
              type="button"
              role="radio"
              aria-checked={active}
              // Mặc định (newest) thì bỏ khỏi URL cho gọn
              onClick={() => onChange(option.value === 'newest' ? undefined : option.value)}
              className={cn(
                'h-8 shrink-0 border-l border-line px-3 whitespace-nowrap transition-colors first:border-l-0',
                active ? 'bg-action font-semibold text-white' : 'bg-surface text-ink hover:text-action',
              )}
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
