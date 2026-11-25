import { useCallback, useEffect } from 'react'
import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { engagementApi } from '@/api'
import AccountSidebar from '@/components/account/AccountSidebar'
import Breadcrumb from '@/components/common/Breadcrumb'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useShopActions } from '@/hooks/useShopActions'
import { useWishlist } from '@/hooks/useWishlist'
import { wishlistItemToCardProduct } from '@/utils/engagement'

const LIMIT = 20

export default function WishlistPage() {
  const { t } = useTranslation('engagement')
  const { user } = useAuth()
  const { addToCart } = useShopActions()
  const { isWishlisted, wishlistedCount } = useWishlist()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawPage = Number(searchParams.get('page') ?? '1')
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1

  const setPage = useCallback(
    (nextPage: number) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev)
        if (nextPage <= 1) next.delete('page')
        else next.set('page', String(nextPage))
        return next
      })
    },
    [setSearchParams],
  )

  // Tải lại danh sách khi trang đổi hoặc khi tổng số món đã thích thay đổi (bỏ tim / thêm tim)
  const wishlistQuery = useAsync(
    () => engagementApi.getWishlist({ page, limit: LIMIT }),
    [page, wishlistedCount],
  )

  const data = wishlistQuery.data
  const visibleItems = (data?.items ?? []).filter((item) => isWishlisted(item.id))

  // Nếu người dùng vừa bỏ tim món cuối cùng ở trang > 1 thì lùi về trang trước
  useEffect(() => {
    if (data && !wishlistQuery.loading && visibleItems.length === 0 && page > 1 && data.meta.totalItems > 0) {
      setPage(page - 1)
    }
  }, [data, wishlistQuery.loading, visibleItems.length, page, setPage])

  if (!user) return null

  const totalItems = data ? Math.max(visibleItems.length, Math.min(data.meta.totalItems, wishlistedCount || data.meta.totalItems)) : 0

  return (
    <main className="page-container flex flex-col gap-4 py-4 sm:py-6">
      <Breadcrumb
        items={[
          { label: t('nav.home', { ns: 'common' }), to: ROUTES.home },
          { label: t('breadcrumb.myAccount', { ns: 'account' }), to: ROUTES.account.profile },
          { label: t('wishlist.breadcrumb') },
        ]}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <AccountSidebar user={user} />

        <div className="flex min-w-0 flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded border border-line bg-surface p-4 sm:p-6">
            <div>
              <h1 className="m-0 text-xl font-semibold sm:text-2xl">{t('wishlist.title')}</h1>
              <p className="m-0 mt-1 text-sm text-muted">{t('wishlist.subtitle')}</p>
            </div>
            {data && totalItems > 0 && (
              <span className="rounded-full bg-canvas px-3 py-1 text-xs font-semibold text-ink tabular-nums">
                {t('wishlist.count', { count: totalItems })}
              </span>
            )}
          </header>

          {wishlistQuery.error ? (
            <SectionError error={wishlistQuery.error} onRetry={wishlistQuery.reload} />
          ) : !data && wishlistQuery.loading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" aria-busy="true">
              {Array.from({ length: 8 }, (_, idx) => (
                <ProductCardSkeleton key={idx} />
              ))}
            </div>
          ) : visibleItems.length === 0 ? (
            <Empty>
              <EmptyMedia>
                <Heart className="size-7" />
              </EmptyMedia>
              <EmptyTitle>{t('wishlist.emptyTitle')}</EmptyTitle>
              <EmptyDescription>{t('wishlist.emptyDesc')}</EmptyDescription>
              <EmptyContent>
                <Button asChild>
                  <Link to={ROUTES.search}>{t('wishlist.exploreCta')}</Link>
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {visibleItems.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={wishlistItemToCardProduct(item)}
                    onAddToCart={addToCart}
                    showRating={false}
                  />
                ))}
              </div>
              <Pagination
                meta={{
                  page: data!.meta.page,
                  totalPages: data!.meta.totalPages,
                  hasNextPage: data!.meta.page < data!.meta.totalPages,
                  hasPrevPage: data!.meta.page > 1,
                }}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </div>
    </main>
  )
}
