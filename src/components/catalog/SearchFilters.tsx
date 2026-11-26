import { useTranslation } from 'react-i18next'
import { useState, type FormEvent, type ReactNode } from 'react'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import type { ProductFilters } from '@/hooks/useProductFilters'
import { cn } from '@/lib/utils'
import type { Category } from '@/types'
import { findCategoryPath, localizedCategoryName } from '@/utils/category'
import { currentIntlLocale } from '@/utils/format'

interface SearchFiltersProps {
  filters: ProductFilters
  categories: Category[]
  /** Cây danh mục đang tải lần đầu */
  categoriesLoading?: boolean
  /** Thương hiệu có trong kết quả hiện tại (BE chưa có API danh sách thương hiệu) */
  brands: string[]
  onChange: (patch: Partial<ProductFilters>) => void
  onReset: () => void
  hasFilters: boolean
  /** Hiện bộ lọc số sao (BE chưa hỗ trợ thì ẩn) */
  showRating?: boolean
}

const PRICE_PRESETS: { key: 'under1' | 'from1to3' | 'from3to7' | 'above7'; min?: number; max?: number }[] = [
  { key: 'under1', max: 1_000_000 },
  { key: 'from1to3', min: 1_000_000, max: 3_000_000 },
  { key: 'from3to7', min: 3_000_000, max: 7_000_000 },
  { key: 'above7', min: 7_000_000 },
]

const RATINGS = [5, 4, 3]

// Bộ lọc bên trái trang tìm kiếm, theo Stitch nexus_product_listing_search_results.
// Chỉ có các bộ lọc BE đã hỗ trợ (NEX-202): danh mục, khoảng giá, thương hiệu (và số sao ở mock).
// Listing type, Shipping & Escrow, Seller trust tier của Stitch chờ BE có tham số lọc tương ứng.
export default function SearchFilters({
  filters,
  categories,
  categoriesLoading,
  brands,
  onChange,
  onReset,
  hasFilters,
  showRating = true,
}: SearchFiltersProps) {
  const { t } = useTranslation('catalog')
  const brandOptions = [...new Set([...(filters.brand ? [filters.brand] : []), ...brands])]
  return (
    <div className="rounded border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="m-0 flex items-center gap-2 text-base font-semibold">
          <Icon name="tune" className="text-[20px] text-action" />
          {t('filters.title')}
        </h2>
        <button
          type="button"
          className="text-[13px] text-muted hover:text-action disabled:cursor-default disabled:opacity-50 disabled:hover:text-muted"
          onClick={onReset}
          disabled={!hasFilters}
        >
          {t('filters.resetAll')}
        </button>
      </div>

      <FilterGroup name="category" title={t('filters.category')}>
        <CategoryTree
          categories={categories}
          loading={categoriesLoading}
          selectedId={filters.categoryId}
          onSelect={(categoryId) => onChange({ categoryId })}
        />
      </FilterGroup>

      <FilterGroup name="price" title={t('filters.priceRange')}>
        <PriceFilter
          key={`${filters.minPrice}-${filters.maxPrice}`}
          min={filters.minPrice}
          max={filters.maxPrice}
          onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
        />
      </FilterGroup>

      {brandOptions.length > 0 && (
        <FilterGroup name="brand" title={t('filters.brand')}>
          <CheckList
            options={brandOptions.map((brand) => ({ value: brand, label: brand }))}
            selected={filters.brand}
            onSelect={(brand) => onChange({ brand: brand === filters.brand ? undefined : brand })}
          />
        </FilterGroup>
      )}

      {showRating && (
        <FilterGroup name="rating" title={t('filters.rating')}>
          <CheckList
            options={RATINGS.map((stars) => ({
              value: String(stars),
              label: (
                <span className="inline-flex items-center gap-2">
                  <span className="tracking-[1px] text-amber" aria-hidden="true">
                    {'★'.repeat(stars)}
                    <span className="text-line">{'★'.repeat(5 - stars)}</span>
                  </span>
                  <span>{stars === 5 ? t('filters.fiveStars') : t('filters.andUp')}</span>
                  <span className="sr-only">{stars === 5 ? t('filters.onlyFive') : t('filters.starsUp', { count: stars })}</span>
                </span>
              ),
            }))}
            selected={filters.rating ? String(filters.rating) : undefined}
            onSelect={(value) => onChange({ rating: Number(value) === filters.rating ? undefined : Number(value) })}
          />
        </FilterGroup>
      )}
    </div>
  )
}

// Nhóm bộ lọc có thể thu gọn (nút ^ như Stitch)
// name: id cố định cho aria-controls (tiêu đề đổi theo ngôn ngữ nên không dùng làm id)
function FilterGroup({ name, title, children }: { name: string; title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true)
  const id = `filter-${name}`
  return (
    <section className="border-b border-line px-4 py-3 last:border-b-0">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-semibold tracking-[0.08em] text-ink uppercase"
        >
          {title}
          <Icon name="expand_more" className={cn('text-[18px] text-muted transition-transform', open && 'rotate-180')} />
        </button>
      </h3>
      <div id={id} hidden={!open} className="mt-2">
        {children}
      </div>
    </section>
  )
}

interface CheckListProps {
  options: { value: string; label: ReactNode }[]
  selected?: string
  onSelect: (value: string) => void
}

// Danh sách chọn 1, hiển thị dạng ô tick (bấm lại để bỏ chọn)
function CheckList({ options, selected, onSelect }: CheckListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {options.map((option) => {
        const active = option.value === selected
        return (
          <li key={option.value}>
            <button
              type="button"
              role="checkbox"
              aria-checked={active}
              onClick={() => onSelect(option.value)}
              className="flex w-full items-center gap-2.5 rounded py-1.5 text-left text-[13px] text-ink transition-colors hover:text-action"
            >
              <span
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-[3px] border',
                  active ? 'border-action bg-action text-white' : 'border-line bg-surface',
                )}
                aria-hidden="true"
              >
                {active && <Icon name="check" className="text-[14px] font-bold" />}
              </span>
              {option.label}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

interface CategoryTreeProps {
  categories: Category[]
  loading?: boolean
  selectedId?: string
  onSelect: (id: string | undefined) => void
}

// Cây danh mục 3 cấp (NEX-201). Danh mục đang chọn và các cấp cha của nó được mở sẵn; có số sản phẩm nếu BE trả.
function CategoryTree({ categories, loading, selectedId, onSelect }: CategoryTreeProps) {
  const { t, i18n } = useTranslation('catalog')
  const selectedPath = findCategoryPath(categories, selectedId).map((c) => c.id)
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(selectedPath))
  const isOpen = (id: string) => expanded.has(id) || selectedPath.includes(id)
  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (isOpen(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const row = (active: boolean) =>
    cn('flex flex-1 items-center gap-1.5 truncate py-1.5 text-left text-[13px] transition-colors hover:text-action', active ? 'font-semibold text-action' : 'text-ink')

  const renderNodes = (nodes: Category[], depth: number) => (
    <ul className={cn('m-0 list-none p-0', depth > 0 && 'pl-4')}>
      {nodes.map((node) => {
        const hasChildren = Boolean(node.children?.length)
        const active = node.id === selectedId
        return (
          <li key={node.id}>
            <div className="flex items-center gap-1">
              <button type="button" aria-current={active ? 'true' : undefined} onClick={() => onSelect(active ? undefined : node.id)} className={row(active)}>
                <span className={cn('w-2 shrink-0 text-[10px] text-action', !active && 'invisible')} aria-hidden="true">
                  ▸
                </span>
                <span className="truncate">{localizedCategoryName(node, i18n.language)}</span>
              </button>
              {node.productCount != null && <span className="shrink-0 text-xs text-muted tabular-nums">({node.productCount.toLocaleString(currentIntlLocale())})</span>}
              {hasChildren && (
                <button
                  type="button"
                  aria-label={t(isOpen(node.id) ? 'filters.collapse' : 'filters.expand', { name: localizedCategoryName(node, i18n.language) })}
                  aria-expanded={isOpen(node.id)}
                  onClick={() => toggle(node.id)}
                  className="flex size-6 shrink-0 items-center justify-center rounded text-muted hover:text-action"
                >
                  <Icon name="expand_more" className={cn('text-[18px] transition-transform', isOpen(node.id) && 'rotate-180')} />
                </button>
              )}
            </div>
            {hasChildren && isOpen(node.id) && renderNodes(node.children!, depth + 1)}
          </li>
        )
      })}
    </ul>
  )

  if (loading) return <div className="skeleton h-24" aria-busy="true" />
  if (categories.length === 0) return <p className="m-0 py-1 text-[13px] text-muted">{t('filters.noCategories')}</p>
  return (
    <>
      <button type="button" onClick={() => onSelect(undefined)} className={row(!selectedId)}>
        <span className={cn('w-2 shrink-0 text-[10px] text-action', selectedId && 'invisible')} aria-hidden="true">
          ▸
        </span>
        {t('filters.allCategories')}
      </button>
      {renderNodes(categories, 0)}
    </>
  )
}

interface PriceFilterProps {
  min?: number
  max?: number
  onApply: (min: number | undefined, max: number | undefined) => void
}

const parsePrice = (value: string) => {
  const digits = value.replace(/\D/g, '')
  return digits ? Number(digits) : undefined
}
// 500000 -> "500.000" (dấu chấm ngăn nghìn như giá ở các trang khác)
const formatPrice = (value: number | undefined) => (value == null ? '' : value.toLocaleString('vi-VN'))

function PriceFilter({ min, max, onApply }: PriceFilterProps) {
  const { t } = useTranslation('catalog')
  const [minText, setMinText] = useState(formatPrice(min))
  const [maxText, setMaxText] = useState(formatPrice(max))
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const from = parsePrice(minText)
    const to = parsePrice(maxText)
    if (from != null && to != null && from > to) {
      setError(t('filters.minHigher'))
      return
    }
    setError(null)
    onApply(from, to)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <div className="flex items-center gap-1.5">
        <PriceInput label={t('filters.minPrice')} placeholder={t('filters.from')} value={minText} onChange={setMinText} invalid={Boolean(error)} />
        <span className="text-muted">–</span>
        <PriceInput label={t('filters.maxPrice')} placeholder={t('filters.to')} value={maxText} onChange={setMaxText} invalid={Boolean(error)} />
      </div>
      {error && (
        <p className="m-0 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" className="w-full">
        {t('filters.apply')}
      </Button>
      <div className="grid grid-cols-2 gap-1.5">
        {PRICE_PRESETS.map((preset) => {
          const active = preset.min === min && preset.max === max
          return (
            <button
              key={preset.key}
              type="button"
              aria-pressed={active}
              onClick={() => onApply(active ? undefined : preset.min, active ? undefined : preset.max)}
              className={cn(
                'h-8 rounded border px-2 text-left text-xs transition-colors',
                active ? 'border-action bg-brand-tint text-action' : 'border-line text-muted hover:border-action hover:text-action',
              )}
            >
              {t(`filters.presets.${preset.key}`)}
            </button>
          )
        })}
      </div>
    </form>
  )
}

interface PriceInputProps {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}

// Ô giá: tự thêm dấu chấm ngăn nghìn khi gõ, có ký hiệu ₫ ở cuối
function PriceInput({ label, placeholder, value, onChange, invalid }: PriceInputProps) {
  return (
    <div className="relative min-w-0 flex-1">
      <input
        inputMode="numeric"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        aria-invalid={invalid}
        onChange={(e) => onChange(formatPrice(parsePrice(e.target.value)))}
        className="h-9 w-full min-w-0 rounded border border-input bg-surface pr-5 pl-2 font-sans text-[13px] text-ink tabular-nums outline-none placeholder:text-muted focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-ring/20 aria-invalid:border-destructive"
      />
      <span className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-xs text-muted" aria-hidden="true">
        ₫
      </span>
    </div>
  )
}
