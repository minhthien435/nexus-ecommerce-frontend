import { useState, type FormEvent, type ReactNode } from 'react'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { ProductFilters } from '@/hooks/useProductFilters'
import { cn } from '@/lib/utils'
import type { Category } from '@/types'
import { findCategoryPath } from '@/utils/category'

interface SearchFiltersProps {
  filters: ProductFilters
  categories: Category[]
  /** Thương hiệu có trong kết quả hiện tại (BE chưa có API danh sách thương hiệu) */
  brands: string[]
  onChange: (patch: Partial<ProductFilters>) => void
  onReset: () => void
  hasFilters: boolean
  /** Hiện bộ lọc số sao (BE chưa hỗ trợ thì ẩn) */
  showRating?: boolean
}

const PRICE_PRESETS: { label: string; min?: number; max?: number }[] = [
  { label: 'Under 1M₫', max: 1_000_000 },
  { label: '1M – 3M₫', min: 1_000_000, max: 3_000_000 },
  { label: '3M – 7M₫', min: 3_000_000, max: 7_000_000 },
  { label: 'Above 7M₫', min: 7_000_000 },
]

const RATINGS = [4, 3]

// Bộ lọc bên trái trang tìm kiếm (Stitch: nexus_product_listing_search_results)
export default function SearchFilters({
  filters,
  categories,
  brands,
  onChange,
  onReset,
  hasFilters,
  showRating = true,
}: SearchFiltersProps) {
  return (
    <div className="rounded border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="m-0 flex items-center gap-2 text-sm font-semibold">
          <Icon name="tune" className="text-[18px] text-action" />
          Filters
        </h2>
        {hasFilters && (
          <button type="button" className="text-xs text-muted hover:text-action" onClick={onReset}>
            Reset all
          </button>
        )}
      </div>

      <FilterGroup title="Category">
        <CategoryTree
          categories={categories}
          selectedId={filters.categoryId}
          onSelect={(categoryId) => onChange({ categoryId })}
        />
      </FilterGroup>

      <FilterGroup title="Price range (VND)">
        <PriceFilter
          key={`${filters.minPrice}-${filters.maxPrice}`}
          min={filters.minPrice}
          max={filters.maxPrice}
          onApply={(minPrice, maxPrice) => onChange({ minPrice, maxPrice })}
        />
      </FilterGroup>

      {(brands.length > 0 || filters.brand) && (
        <FilterGroup title="Brand" last={!showRating}>
          <OptionList
            options={[...new Set([...(filters.brand ? [filters.brand] : []), ...brands])].map((brand) => ({ value: brand, label: brand }))}
            selected={filters.brand}
            onSelect={(brand) => onChange({ brand: brand === filters.brand ? undefined : brand })}
          />
        </FilterGroup>
      )}

      {showRating && (
      <FilterGroup title="Customer rating" last>
        <OptionList
          options={RATINGS.map((stars) => ({
            value: String(stars),
            label: (
              <span className="inline-flex items-center gap-1">
                <span className="text-amber" aria-hidden="true">
                  {'★'.repeat(stars)}
                  <span className="text-line">{'★'.repeat(5 - stars)}</span>
                </span>
                & up
                <span className="sr-only">{stars} stars and up</span>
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

function FilterGroup({ title, children, last }: { title: string; children: ReactNode; last?: boolean }) {
  return (
    <section className={cn('px-4 py-3', !last && 'border-b border-line')}>
      <h3 className="m-0 mb-2 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h3>
      {children}
    </section>
  )
}

interface OptionListProps {
  options: { value: string; label: ReactNode }[]
  selected?: string
  onSelect: (value: string) => void
}

// Danh sách chọn 1 (bấm lại để bỏ chọn)
function OptionList({ options, selected, onSelect }: OptionListProps) {
  return (
    <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
      {options.map((option) => {
        const active = option.value === selected
        return (
          <li key={option.value}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option.value)}
              className={cn(
                'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-canvas',
                active && 'bg-brand-tint font-semibold text-action',
              )}
            >
              <span
                className={cn(
                  'flex size-4 shrink-0 items-center justify-center rounded-full border',
                  active ? 'border-action bg-action' : 'border-line bg-surface',
                )}
                aria-hidden="true"
              >
                {active && <span className="size-1.5 rounded-full bg-white" />}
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
  selectedId?: string
  onSelect: (id: string | undefined) => void
}

// Cây danh mục 3 cấp (NEX-201). Danh mục đang chọn và các cấp cha của nó được mở sẵn.
function CategoryTree({ categories, selectedId, onSelect }: CategoryTreeProps) {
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

  const renderNodes = (nodes: Category[], depth: number) => (
    <ul className={cn('m-0 list-none p-0', depth > 0 && 'ml-3 border-l border-line pl-1')}>
      {nodes.map((node) => {
        const hasChildren = Boolean(node.children?.length)
        const active = node.id === selectedId
        return (
          <li key={node.id}>
            <div className="flex items-center">
              <button
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => onSelect(active ? undefined : node.id)}
                className={cn(
                  'flex-1 truncate rounded px-2 py-1.5 text-left text-[13px] transition-colors hover:text-action',
                  active ? 'font-semibold text-action' : 'text-ink',
                )}
              >
                {node.name}
              </button>
              {hasChildren && (
                <button
                  type="button"
                  aria-label={`${isOpen(node.id) ? 'Collapse' : 'Expand'} ${node.name}`}
                  aria-expanded={isOpen(node.id)}
                  onClick={() => toggle(node.id)}
                  className="flex size-7 shrink-0 items-center justify-center rounded text-muted hover:text-action"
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

  if (categories.length === 0) return <div className="skeleton h-24" />
  return (
    <>
      <button
        type="button"
        onClick={() => onSelect(undefined)}
        className={cn(
          'w-full rounded px-2 py-1.5 text-left text-[13px] hover:text-action',
          !selectedId ? 'font-semibold text-action' : 'text-ink',
        )}
      >
        All categories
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

function PriceFilter({ min, max, onApply }: PriceFilterProps) {
  const [minText, setMinText] = useState(min != null ? String(min) : '')
  const [maxText, setMaxText] = useState(max != null ? String(max) : '')
  const [error, setError] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const from = parsePrice(minText)
    const to = parsePrice(maxText)
    if (from != null && to != null && from > to) {
      setError('Minimum price must not be higher than the maximum.')
      return
    }
    setError(null)
    onApply(from, to)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-2" noValidate>
      <div className="flex items-center gap-2">
        <Input
          inputMode="numeric"
          placeholder="From"
          aria-label="Minimum price"
          value={minText}
          onChange={(e) => setMinText(e.target.value)}
          aria-invalid={Boolean(error)}
        />
        <span className="text-muted">–</span>
        <Input
          inputMode="numeric"
          placeholder="To"
          aria-label="Maximum price"
          value={maxText}
          onChange={(e) => setMaxText(e.target.value)}
          aria-invalid={Boolean(error)}
        />
      </div>
      {error && (
        <p className="m-0 text-xs text-danger" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" size="sm" className="w-full">
        Apply price
      </Button>
      <div className="grid grid-cols-2 gap-1.5">
        {PRICE_PRESETS.map((preset) => {
          const active = preset.min === min && preset.max === max
          return (
            <button
              key={preset.label}
              type="button"
              aria-pressed={active}
              onClick={() => onApply(active ? undefined : preset.min, active ? undefined : preset.max)}
              className={cn(
                'h-8 rounded border px-2 text-xs transition-colors',
                active ? 'border-action bg-brand-tint text-action' : 'border-line text-muted hover:border-action hover:text-action',
              )}
            >
              {preset.label}
            </button>
          )
        })}
      </div>
    </form>
  )
}
