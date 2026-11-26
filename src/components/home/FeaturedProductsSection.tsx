import { useTranslation } from 'react-i18next'
import { useState } from 'react'
import { landingApi } from '@/api'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'
import { cn } from '@/lib/utils'
import { localizedCategoryName } from '@/utils/category'

// 2 hàng × 4 thẻ (cột cạnh thanh bên Home); lưới ẩn hàng chưa đủ thẻ nên xin đúng bội số của 4
const LIMIT = 8
// Số tab danh mục gốc hiện cạnh tab "All" (FE-207: lấy từ GET /catalog/categories)
const MAX_CATEGORY_TABS = 4

export default function FeaturedProductsSection() {
  const { t, i18n } = useTranslation('home')
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const { data, error, loading, reload } = useAsync(
    () => landingApi.getFeaturedProducts({ categoryId, limit: LIMIT }),
    [categoryId],
  )
  const { addToCart } = useShopActions()
  const categories = useAsync(() => landingApi.getCategories(), [])
  // Chưa tải xong (hoặc lỗi) danh mục thì chỉ có tab "All"
  const tabs: { id: string | null; label: string }[] = [
    { id: null, label: t('featured.all') },
    ...(categories.data ?? []).slice(0, MAX_CATEGORY_TABS).map((c) => ({ id: c.id, label: localizedCategoryName(c, i18n.language) })),
  ]

  return (
    <Section
      id="products"
      title={t('featured.title')}
      aside={
        <div
          className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none] max-sm:w-full [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label={t('featured.filterLabel')}
        >
          {tabs.map((tab) => {
            const active = categoryId === tab.id
            return (
              <button
                key={tab.label}
                type="button"
                role="tab"
                aria-selected={active}
                className={cn(
                  'h-[30px] shrink-0 rounded border px-3 text-[13px] font-medium transition-colors duration-200',
                  active
                    ? 'border-action bg-action text-white'
                    : 'border-line bg-surface text-muted hover:border-action hover:text-action',
                )}
                onClick={() => setCategoryId(tab.id)}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      }
      action={<SectionLink to={categoryId ? `${ROUTES.search}?categoryId=${categoryId}` : ROUTES.search}>{t('actions.viewAll', { ns: 'common' })}</SectionLink>}
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <CardGrid>
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : data.items.length === 0 ? (
        <SectionEmpty message={t('featured.empty')} />
      ) : (
        // Đang đổi tab: giữ danh sách cũ, làm mờ nhẹ cho tới khi có dữ liệu mới
        <CardGrid className={cn('transition-opacity duration-200', loading && 'opacity-50')} aria-busy={loading}>
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
