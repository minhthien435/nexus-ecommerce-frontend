import { useNavigate } from 'react-router'
import { CATALOG_FILTERS, landingApi } from '@/api'
import SearchFilters from '@/components/catalog/SearchFilters'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import type { ProductFilters } from '@/hooks/useProductFilters'

// Thanh bên trái của Home: cùng khung "Filters" với trang tìm kiếm (Stitch nexus_product_listing_search_results).
// Chọn danh mục, khoảng giá, số sao ở đây thì mở /search với đúng bộ lọc đó.
export default function HomeSidebar() {
  const navigate = useNavigate()
  const categories = useAsync(() => landingApi.getCategories(), [])

  const openSearch = (patch: Partial<ProductFilters>) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
    }
    const query = params.toString()
    navigate(query ? `${ROUTES.search}?${query}` : ROUTES.search)
  }

  return (
    <aside aria-label="Filters" className="lg:sticky lg:top-24">
      <SearchFilters
        filters={{}}
        categories={categories.data ?? []}
        categoriesLoading={!categories.data && !categories.error}
        brands={[]}
        hasFilters={false}
        showRating={CATALOG_FILTERS.rating}
        onChange={openSearch}
        onReset={() => undefined}
      />
    </aside>
  )
}
