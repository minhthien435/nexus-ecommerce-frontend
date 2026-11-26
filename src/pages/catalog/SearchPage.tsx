import { useTranslation } from 'react-i18next'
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
import type { Category } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { useProductFilters, type ProductFilters } from '@/hooks/useProductFilters'
import { useShopActions } from '@/hooks/useShopActions'
import { cn } from '@/lib/utils'
import { categoryNameById, findCategoryPath } from '@/utils/category'
import { currentIntlLocale, formatVND } from '@/utils/format'

const LIMIT = 20

const GRID = 'grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4'

// /search: tìm theo từ khóa, lọc danh mục / giá / thương hiệu / đánh giá, sắp xếp và phân trang (FE-205, NEX-202).
// Bộ lọc nằm trên URL (useProductFilters) nên F5 và nút Back giữ nguyên kết quả.
export default function SearchPage() {
  const { t, i18n } = useTranslation('catalog')
  const { filters, setFilters, clearFilters, hasFilters } = useProductFilters()
  const [showFilters, setShowFilters] = useState(false)
  const { addToCart } = useShopActions()

  // Luôn tải cây danh mục (dùng chung cache BE 30 phút): facets và category của sản phẩm chỉ có id / name / slug,
  // tên tiếng Việt (nameVi) phải tra theo id trong cây này
  const categories = useAsync(() => catalogApi.getCategories(), [])
  const fullTree = categories.data ?? []
  const results = useAsync(() => catalogApi.searchProducts({ ...filters, limit: LIMIT }), [filters])
  const nameViOf = (id: string) => findCategoryPath(fullTree, id).at(-1)?.nameVi ?? null

  const facetCategories: Category[] = (results.data?.facets?.categories ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    nameVi: nameViOf(c.id),
    slug: c.slug,
    productCount: c.count,
  }))

  const itemsCategories: Category[] = (() => {
    if (facetCategories.length > 0 || !results.data?.items?.length) return []
    const catMap = new Map<string, { id: string; name: string; slug: string; count: number }>()
    for (const p of results.data.items) {
      if (p.category) {
        const existing = catMap.get(p.category.id)
        if (existing) {
          existing.count++
        } else {
          catMap.set(p.category.id, { id: p.category.id, name: p.category.name, slug: p.category.slug, count: 1 })
        }
      }
    }
    return Array.from(catMap.values()).map((c) => ({
      id: c.id,
      name: c.name,
      nameVi: nameViOf(c.id),
      slug: c.slug,
      productCount: c.count,
    }))
  })()

  const tree =
    facetCategories.length > 0
      ? facetCategories
      : itemsCategories.length > 0
        ? itemsCategories
        : fullTree
  const categoryPath = findCategoryPath(tree, filters.categoryId)
  const selectedCategoryName =
    tree.find((c) => c.id === filters.categoryId)?.name ??
    results.data?.items.find((p) => p.categoryId === filters.categoryId)?.category?.name
  // Tên hiện cho người dùng theo ngôn ngữ giao diện (tra nameVi trong cây đầy đủ, không thấy thì dùng tên BE trả kèm)
  const labelOf = (id: string, fallbackName?: string) => categoryNameById(fullTree, id, i18n.language, fallbackName)
  const currentCategoryLabel = categoryPath.length
    ? labelOf(categoryPath[categoryPath.length - 1].id, categoryPath[categoryPath.length - 1].name)
    : filters.categoryId && selectedCategoryName
      ? labelOf(filters.categoryId, selectedCategoryName)
      : undefined

  const data = results.data
  const brands = [...new Set((data?.items ?? []).map((p) => p.brand).filter((b): b is string => Boolean(b)))].sort()

  const changePage = (page: number) => {
    setFilters({ page })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const crumbs: BreadcrumbEntry[] = [
    { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
    ...categoryPath.map((c) => ({ label: labelOf(c.id, c.name), to: `${ROUTES.search}?categoryId=${c.id}` })),
    ...(!categoryPath.length && filters.categoryId && currentCategoryLabel
      ? [{ label: currentCategoryLabel, to: `${ROUTES.search}?categoryId=${filters.categoryId}` }]
      : []),
    ...(filters.keyword ? [{ label: `"${filters.keyword}"` }] : categoryPath.length || filters.categoryId ? [] : [{ label: t('search.allProducts') }]),
  ]

  const title = filters.keyword
    ? t('search.resultsFor', { keyword: filters.keyword })
    : (currentCategoryLabel ?? t('search.allProducts'))

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb items={crumbs} />

      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className={cn('lg:sticky lg:top-24', !showFilters && 'max-lg:hidden')} aria-label={t('search.filtersLabel')}>
          <SearchFilters
            filters={filters}
            categories={tree}
            categoriesLoading={!filters.keyword && !categories.data && !categories.error}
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
                  {data ? <ResultCount page={data.meta.page} limit={LIMIT} total={data.meta.totalItems} /> : t('search.searching')}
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
                {showFilters ? t('search.hideFilters') : t('search.showFilters')}
              </Button>
              <ActiveFilters filters={filters} categoryName={currentCategoryLabel} onChange={setFilters} />
              {hasFilters && (
                <button type="button" className="text-[13px] font-semibold text-action hover:underline" onClick={clearFilters}>
                  {t('search.clearAll')}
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
              title={t('search.noProducts')}
              description={
                hasFilters
                  ? t('search.noMatchFilters')
                  : t('search.tryKeyword')
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    {t('search.clearFilters')}
                  </Button>
                ) : (
                  <Button asChild variant="secondary">
                    <Link to={ROUTES.search}>{t('search.viewAll')}</Link>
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
  const { t } = useTranslation('catalog')
  if (total === 0) return <>{t('search.zeroResults')}</>
  const from = (page - 1) * limit + 1
  const to = Math.min(page * limit, total)
  return (
    <>
      {t('search.showing', { from, to, count: total, totalText: total.toLocaleString(currentIntlLocale()) })}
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
  const { t } = useTranslation('catalog')
  const chips: { key: string; label: string; clear: Partial<ProductFilters> }[] = []
  if (filters.categoryId) chips.push({ key: 'category', label: categoryName ?? t('search.category'), clear: { categoryId: undefined } })
  if (filters.minPrice != null || filters.maxPrice != null) {
    const label =
      filters.minPrice != null && filters.maxPrice != null
        ? `${formatVND(filters.minPrice)} – ${formatVND(filters.maxPrice)}`
        : filters.minPrice != null
          ? t('search.priceFrom', { price: formatVND(filters.minPrice) })
          : t('search.priceUpTo', { price: formatVND(filters.maxPrice) })
    chips.push({ key: 'price', label, clear: { minPrice: undefined, maxPrice: undefined } })
  }
  if (filters.brand) chips.push({ key: 'brand', label: filters.brand, clear: { brand: undefined } })
  if (filters.rating) chips.push({ key: 'rating', label: t('search.ratingUp', { rating: filters.rating }), clear: { rating: undefined } })

  return chips.map((chip) => (
    <span key={chip.key} className="inline-flex h-7 items-center gap-1 rounded border border-line bg-canvas pr-1 pl-2 text-xs">
      {chip.label}
      <button
        type="button"
        aria-label={t('search.removeFilter', { label: chip.label })}
        onClick={() => onChange(chip.clear)}
        className="flex size-5 items-center justify-center rounded text-muted hover:text-action"
      >
        <Icon name="close" className="text-[14px]" />
      </button>
    </span>
  ))
}
