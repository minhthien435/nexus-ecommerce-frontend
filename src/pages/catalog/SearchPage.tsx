import { useState } from 'react'
import { Link } from 'react-router'
import { CATALOG_FILTERS, catalogApi } from '@/api'
import SearchFilters from '@/components/catalog/SearchFilters'
import SortBar from '@/components/catalog/SortBar'
import Breadcrumb, { type BreadcrumbEntry } from '@/components/common/Breadcrumb'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useProductFilters, type ProductFilters } from '@/hooks/useProductFilters'
import { useShopActions } from '@/hooks/useShopActions'
import { cn } from '@/lib/utils'
import { findCategoryPath } from '@/utils/category'
import { formatVND } from '@/utils/format'

const LIMIT = 20

const GRID = 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4'

// /search: tìm theo từ khóa, lọc danh mục / giá / thương hiệu / đánh giá, sắp xếp và phân trang (FE-205, NEX-202).
// Bộ lọc nằm trên URL (useProductFilters) nên F5 và nút Back giữ nguyên kết quả.
export default function SearchPage() {
  const { filters, setFilters, clearFilters, hasFilters } = useProductFilters()
  const [showFilters, setShowFilters] = useState(false)
  const { addToCart } = useShopActions()

  const categories = useAsync(() => catalogApi.getCategories(), [])
  const results = useAsync(() => catalogApi.searchProducts({ ...filters, limit: LIMIT }), [filters])

  const tree = categories.data ?? []
  const categoryPath = findCategoryPath(tree, filters.categoryId)
  const data = results.data
  const brands = [...new Set((data?.items ?? []).map((p) => p.brand).filter((b): b is string => Boolean(b)))].sort()

  const changePage = (page: number) => {
    setFilters({ page })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const crumbs: BreadcrumbEntry[] = [
    { label: 'Home', to: ROUTES.home },
    ...categoryPath.map((c) => ({ label: c.name, to: `${ROUTES.search}?categoryId=${c.id}` })),
    ...(filters.keyword ? [{ label: `"${filters.keyword}"` }] : categoryPath.length ? [] : [{ label: 'All products' }]),
  ]

  const title = filters.keyword
    ? `Results for "${filters.keyword}"`
    : categoryPath.length
      ? categoryPath[categoryPath.length - 1].name
      : 'All products'

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={crumbs} />

      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className={cn('lg:sticky lg:top-24', !showFilters && 'max-lg:hidden')} aria-label="Filters">
          <SearchFilters
            filters={filters}
            categories={tree}
            categoriesLoading={!categories.data && !categories.error}
            brands={brands}
            hasFilters={hasFilters}
            showRating={CATALOG_FILTERS.rating}
            onChange={(patch) => setFilters(patch)}
            onReset={clearFilters}
          />
        </aside>

        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="search-title">
          <div className="flex flex-col gap-3 rounded border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <h1 id="search-title" className="m-0 truncate text-lg font-semibold">
                  {title}
                </h1>
                <p className="m-0 text-[13px] text-muted" aria-live="polite">
                  {data ? <ResultCount page={data.meta.page} limit={LIMIT} total={data.meta.totalItems} /> : 'Searching…'}
                </p>
              </div>
              <SortBar value={filters.sort} onChange={(sort) => setFilters({ sort })} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                className="lg:hidden"
                aria-expanded={showFilters}
                onClick={() => setShowFilters((open) => !open)}
              >
                <Icon name="tune" className="text-[16px]" />
                {showFilters ? 'Hide filters' : 'Filters'}
              </Button>
              <ActiveFilters filters={filters} categoryName={categoryPath.at(-1)?.name} onChange={setFilters} />
              {hasFilters && (
                <button type="button" className="text-[13px] font-semibold text-action hover:underline" onClick={clearFilters}>
                  Clear all
                </button>
              )}
            </div>
          </div>

          {results.error ? (
            <SectionError error={results.error} onRetry={results.reload} />
          ) : !data ? (
            <div className={GRID}>
              {Array.from({ length: 8 }, (_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : data.items.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="No products found"
              description={
                hasFilters
                  ? 'No product matches these filters. Try removing some of them.'
                  : 'Try a different keyword, or check the spelling.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button asChild variant="secondary">
                    <Link to={ROUTES.search}>View all products</Link>
                  </Button>
                )
              }
            />
          ) : (
            <>
              <div className={cn(GRID, 'transition-opacity', results.loading && 'pointer-events-none opacity-60')}>
                {data.items.map((product) => (
                  <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
                ))}
              </div>
              <Pagination meta={data.meta} onPageChange={changePage} className="pt-2" />
            </>
          )}
        </section>
      </div>
    </main>
  )
}

function ResultCount({ page, limit, total }: { page: number; limit: number; total: number }) {
  if (total === 0) return <>0 results</>
  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
  return (
    <>
      Showing {from}–{to} of {total.toLocaleString('en-US')} {total === 1 ? 'result' : 'results'}
    </>
  )
}

interface ActiveFiltersProps {
  filters: ProductFilters
  categoryName?: string
  onChange: (patch: Partial<ProductFilters>) => void
}

// Các bộ lọc đang bật, bấm dấu x để bỏ từng cái
function ActiveFilters({ filters, categoryName, onChange }: ActiveFiltersProps) {
  const chips: { key: string; label: string; clear: Partial<ProductFilters> }[] = []
  if (filters.categoryId) chips.push({ key: 'category', label: categoryName ?? 'Category', clear: { categoryId: undefined } })
  if (filters.minPrice != null || filters.maxPrice != null) {
    const label =
      filters.minPrice != null && filters.maxPrice != null
        ? `${formatVND(filters.minPrice)} – ${formatVND(filters.maxPrice)}`
        : filters.minPrice != null
          ? `From ${formatVND(filters.minPrice)}`
          : `Up to ${formatVND(filters.maxPrice)}`
    chips.push({ key: 'price', label, clear: { minPrice: undefined, maxPrice: undefined } })
  }
  if (filters.brand) chips.push({ key: 'brand', label: filters.brand, clear: { brand: undefined } })
  if (filters.rating) chips.push({ key: 'rating', label: `${filters.rating}★ & up`, clear: { rating: undefined } })

  return chips.map((chip) => (
    <span key={chip.key} className="inline-flex h-7 items-center gap-1 rounded border border-line bg-canvas pr-1 pl-2 text-xs">
      {chip.label}
      <button
        type="button"
        aria-label={`Remove filter ${chip.label}`}
        onClick={() => onChange(chip.clear)}
        className="flex size-5 items-center justify-center rounded text-muted hover:text-action"
      >
        <Icon name="close" className="text-[14px]" />
      </button>
    </span>
  ))
}
