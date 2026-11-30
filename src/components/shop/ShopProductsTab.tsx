import { type FormEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { catalogApi, shopsApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'
import ProductCard from '@/components/product/ProductCard'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import Pagination from '@/components/common/Pagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import type { Product, ShopProduct, ShopProfile, ShopProductSort } from '@/types'
import { categoryNameById, localizedCategoryName } from '@/utils/category'

interface ShopProductsTabProps {
  shop: ShopProfile
}

const toCardProduct = (sp: ShopProduct): Product => {
  const price = sp.price
  const originalPrice = sp.originalPrice
  // Dùng availableQuantity từ BE (0 = hết hàng)
  const availableQuantity = sp.availableQuantity
  const isSoldOut = availableQuantity <= 0 || price <= 0

  return {
    id: sp.id,
    slug: sp.slug,
    name: sp.name,
    brand: sp.brand,
    imageUrl: sp.imageUrl || '',
    price,
    originalPrice,
    discountPercent: originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0,
    // Không hiện số sao cho sản phẩm trong shop
    rating: 0,
    reviewCount: 0,
    soldCount: sp.soldCount,
    availableQuantity: isSoldOut ? 0 : availableQuantity,
    freeShipping: false,
    categoryId: sp.categoryId,
    category: sp.categoryName ? { id: sp.categoryId, name: sp.categoryName, slug: '' } : null,
    defaultSkuId: sp.skuId,
    seller: { id: '', shopName: '', trustLevel: 'STANDARD', reputationScore: 0 },
    isFeatured: false,
    isDeal: false,
    isNew: false,
    dealSoldPercent: null,
    status: isSoldOut ? 'OUT_OF_STOCK' : 'ACTIVE',
    createdAt: sp.createdAt,
  }
}

export default function ShopProductsTab({ shop }: ShopProductsTabProps) {
  const { t, i18n } = useTranslation('shop')
  const [searchParams, setSearchParams] = useSearchParams()

  // Read state from URL search params
  const keyword = searchParams.get('keyword')?.trim() || ''
  const categoryId = searchParams.get('categoryId') || ''
  const sortParam = (searchParams.get('sort') || 'newest') as ShopProductSort
  const sort: ShopProductSort = ['newest', 'popular', 'price_asc', 'price_desc'].includes(sortParam)
    ? sortParam
    : 'newest'
  const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1)

  // Local state for search input to prevent jumpy typing
  const [searchInput, setSearchInput] = useState(keyword)

  // Nút "Thêm vào giỏ" trên thẻ: dùng chung hành động với trang Search/Home (thêm thẳng SKU mặc định vào giỏ)
  const { addToCart } = useShopActions()

  // Categories available in platform
  const { data: categories = [] } = useAsync(() => catalogApi.getCategories(), [])

  // Fetch products for this shop with filters via official shopsApi
  const { data: productsPage, loading } = useAsync(
    () =>
      shopsApi.getShopProducts(shop.id, {
        keyword,
        categoryId,
        sort,
        page,
        limit: 12,
      }),
    [shop.id, keyword, categoryId, sort, page],
  )

  const rawItems = productsPage?.items ?? []
  const items = rawItems.map(toCardProduct)
  const meta = productsPage?.meta
    ? {
        ...productsPage.meta,
        hasNextPage: productsPage.meta.page < productsPage.meta.totalPages,
        hasPrevPage: productsPage.meta.page > 1,
      }
    : undefined

  // Generic helper to update URL search params
  const updateParams = (patch: {
    keyword?: string
    categoryId?: string
    sort?: ShopProductSort
    page?: number
  }) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)

      // Ensure tab is set
      if (!next.has('tab')) {
        next.set('tab', 'products')
      }

      for (const [key, value] of Object.entries(patch)) {
        if (value === undefined || value === null || value === '') {
          next.delete(key)
        } else {
          next.set(key, String(value))
        }
      }

      // Reset page to 1 if search, category, or sort changes
      if ('keyword' in patch || 'categoryId' in patch || 'sort' in patch) {
        if (!('page' in patch)) {
          next.delete('page')
        }
      }

      if (next.get('page') === '1') {
        next.delete('page')
      }

      return next
    })
  }

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault()
    updateParams({ keyword: searchInput.trim() })
  }

  const handleClearSearch = () => {
    setSearchInput('')
    updateParams({ keyword: '' })
  }

  const handleClearAllFilters = () => {
    setSearchInput('')
    setSearchParams((prev) => {
      const next = new URLSearchParams()
      const tab = prev.get('tab') || 'products'
      next.set('tab', tab)
      return next
    })
  }

  const hasActiveFilters = Boolean(keyword || categoryId || sort !== 'newest')

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-3 sm:flex-row sm:items-center sm:justify-between shadow-xs">
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('products.searchPlaceholder')}
            className="pr-16 pl-9 text-sm"
          />
          <Icon
            name="search"
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[18px] text-muted"
          />
          {searchInput && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="absolute top-1/2 right-10 -translate-y-1/2 text-muted hover:text-ink cursor-pointer p-1"
              title={t('products.clearSearchTitle')}
            >
              <Icon name="close" className="text-[16px]" />
            </button>
          )}
          <Button
            type="submit"
            size="sm"
            variant="ghost"
            className="absolute top-1/2 right-1.5 -translate-y-1/2 h-7 px-2 text-xs text-action hover:bg-action/10"
          >
            {t('products.findBtn')}
          </Button>
        </form>

        {/* Dropdown Filters */}
        <div className="flex flex-wrap items-center gap-3 sm:justify-end">
          {/* Category Dropdown */}
          <div className="w-full sm:w-48">
            <NativeSelect
              value={categoryId}
              onChange={(e) => updateParams({ categoryId: e.target.value })}
              className="text-xs sm:text-sm"
            >
              <option value="">{t('products.allCategories')}</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {localizedCategoryName(cat, i18n.language)}
                </option>
              ))}
            </NativeSelect>
          </div>

          {/* Sort Dropdown */}
          <div className="w-full sm:w-44">
            <NativeSelect
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value as ShopProductSort })}
              className="text-xs sm:text-sm"
            >
              <option value="newest">{t('products.sort.newest')}</option>
              <option value="popular">{t('products.sort.popular')}</option>
              <option value="price_asc">{t('products.sort.priceAsc')}</option>
              <option value="price_desc">{t('products.sort.priceDesc')}</option>
            </NativeSelect>
          </div>

          {/* Reset Filters Button */}
          {hasActiveFilters && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleClearAllFilters}
              className="text-xs h-9 shrink-0"
            >
              <Icon name="refresh" className="mr-1 text-[16px]" />
              {t('products.resetBtn')}
            </Button>
          )}
        </div>
      </div>

      {/* Active Filter Indicators */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{t('products.activeFilters')}</span>
          {keyword && (
            <span className="inline-flex items-center gap-1 rounded bg-canvas border border-line px-2 py-0.5 text-ink">
              {t('products.keywordTag', { keyword })}
              <button
                type="button"
                onClick={handleClearSearch}
                className="hover:text-rose-600 cursor-pointer ml-0.5"
              >
                ×
              </button>
            </span>
          )}
          {categoryId && (
            <span className="inline-flex items-center gap-1 rounded bg-canvas border border-line px-2 py-0.5 text-ink">
              {t('products.categoryTag', { name: categoryNameById(categories, categoryId, i18n.language) || categoryId })}
              <button
                type="button"
                onClick={() => updateParams({ categoryId: '' })}
                className="hover:text-rose-600 cursor-pointer ml-0.5"
              >
                ×
              </button>
            </span>
          )}
          {sort !== 'newest' && (
            <span className="inline-flex items-center gap-1 rounded bg-canvas border border-line px-2 py-0.5 text-ink">
              {t('products.sortTag', {
                label:
                  sort === 'popular'
                    ? t('products.sort.popular')
                    : sort === 'price_asc'
                      ? t('products.sort.priceAsc')
                      : t('products.sort.priceDesc'),
              })}
              <button
                type="button"
                onClick={() => updateParams({ sort: 'newest' })}
                className="hover:text-rose-600 cursor-pointer ml-0.5"
              >
                ×
              </button>
            </span>
          )}
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <div className="py-16 flex justify-center">
          <NexusLoader />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8">
          <EmptyState
            icon="search_off"
            title={t('products.emptyTitle')}
            description={t('products.emptyDesc')}
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={handleClearAllFilters}>
                  {t('products.clearAllFilters')}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
            {items.map((product) => (
              <ProductCard key={product.id} product={product} showRating={false} onAddToCart={addToCart} />
            ))}
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <Pagination
              meta={meta}
              onPageChange={(p) => updateParams({ page: p })}
              className="mt-8 justify-center"
            />
          )}
        </>
      )}
    </div>
  )
}
