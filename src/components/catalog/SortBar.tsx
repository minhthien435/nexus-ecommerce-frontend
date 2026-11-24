import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ProductSort } from '@/types'

// NEX-202 AC-3: chỉ có newest, price_asc, price_desc. Không gửi sort thì BE xếp newest, nên newest là mặc định
const OPTIONS: { value: ProductSort; label: 'newest' | 'priceAsc' | 'priceDesc' }[] = [
  { value: 'newest', label: 'newest' },
  { value: 'price_asc', label: 'priceAsc' },
  { value: 'price_desc', label: 'priceDesc' },
]

interface SortBarProps {
  value?: ProductSort
  onChange: (sort: ProductSort | undefined) => void
}

export default function SortBar({ value, onChange }: SortBarProps) {
  const { t } = useTranslation('catalog')
  return (
    <div className="flex min-w-0 max-w-full items-center gap-2 text-[13px]">
      <span className="shrink-0 text-muted max-sm:hidden">{t('sort.label')}</span>
      <div
        role="radiogroup"
        aria-label={t('sort.aria')}
        className="flex max-w-full overflow-x-auto rounded border border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {OPTIONS.map((option) => {
          const active = option.value === (value ?? 'newest')
          return (
            <button
              key={option.value}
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
              {t(`sort.${option.label}`)}
            </button>
          )
        })}
      </div>
    </div>
  )
}
