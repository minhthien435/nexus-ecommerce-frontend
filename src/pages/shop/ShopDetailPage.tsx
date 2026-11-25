import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { sellerShopApi, shopsApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import ShopAboutTab from '@/components/shop/ShopAboutTab'
import ShopAuctionsTab from '@/components/shop/ShopAuctionsTab'
import ShopHeaderBanner from '@/components/shop/ShopHeaderBanner'
import ShopProductsTab from '@/components/shop/ShopProductsTab'
import ShopReviewsTab from '@/components/shop/ShopReviewsTab'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { hasShopReviews } from '@/utils/review'

type ShopTabKey = 'products' | 'auctions' | 'about' | 'reviews'

export default function ShopDetailPage() {
  const { t } = useTranslation('shop')
  const { idOrSlug = '' } = useParams<{ idOrSlug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()

  // Fetch shop details via official shopsApi
  const { data: shop, loading, error } = useAsync(() => shopsApi.getShop(idOrSlug), [idOrSlug])
  const { user } = useAuth()
  const isSeller = Boolean(user?.roles.includes('SELLER'))
  const myShop = useAsync(() => (isSeller ? sellerShopApi.getMyShop() : Promise.resolve(null)), [isSeller, user?.id])

  // Get active tab from URL search params (defaults to 'products')
  const rawTab = (searchParams.get('tab') || 'products').toLowerCase()
  const activeTab: ShopTabKey = ['products', 'auctions', 'about', 'reviews'].includes(rawTab)
    ? (rawTab as ShopTabKey)
    : 'products'

  const hasReviews = Boolean(shop && hasShopReviews(shop.reviewCount))
  const isOwnShopResolved = Boolean(
    shop &&
      isSeller &&
      !myShop.loading &&
      (myShop.data?.id === shop.id ||
        (Boolean(myShop.data?.slug) && myShop.data?.slug === shop.slug)),
  )
  const hideBannerBuyerActions = Boolean(shop && isSeller && (myShop.loading || isOwnShopResolved))

  const handleTabChange = (nextTab: ShopTabKey) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', nextTab)
      return next
    })
  }

  if (loading) {
    return (
      <main className="container mx-auto px-4 py-24 max-w-7xl flex items-center justify-center min-h-[50vh]">
        <NexusLoader fullScreen />
      </main>
    )
  }

  if (!shop || error) {
    return (
      <main className="container mx-auto px-4 py-12 max-w-7xl">
        <div className="rounded-2xl border border-line bg-surface p-12 text-center shadow-xs">
          <EmptyState
            icon="storefront"
            title={t('detail.notFoundTitle')}
            description={
              <span>
                {t('detail.notFoundDescBefore')} <span className="font-semibold text-ink">"{idOrSlug}"</span>.{' '}
                {t('detail.notFoundDescAfter')}
              </span>
            }
            action={
              <div className="flex justify-center gap-3">
                <Link to="/">
                  <Button size="sm">{t('detail.exploreHome')}</Button>
                </Link>
                <Link to="/search">
                  <Button variant="secondary" size="sm">
                    {t('detail.searchProducts')}
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      </main>
    )
  }

  return (
    <main className="container mx-auto px-4 py-4 sm:py-6 max-w-7xl space-y-4 sm:space-y-5">
      {/* 1. Hero Shop Header Banner with Floating Overlay and Stats */}
      <ShopHeaderBanner shop={shop} isOwnShop={hideBannerBuyerActions} />

      {/* 2. Navigation Tabs Bar (Synchronized with ?tab= on URL) */}
      <div className="border-b border-line">
        <nav className="-mb-px flex gap-2 sm:gap-6 overflow-x-auto no-scrollbar" aria-label={t('detail.navAria')}>
          {/* Tab 1: Products */}
          <button
            type="button"
            onClick={() => handleTabChange('products')}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 px-2 text-sm font-medium transition-colors cursor-pointer',
              activeTab === 'products'
                ? 'border-action text-action font-semibold'
                : 'border-transparent text-muted hover:border-line hover:text-ink',
            )}
          >
            <Icon name="inventory_2" className="text-[18px]" />
            <span>{t('detail.tabs.products')}</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs',
                activeTab === 'products'
                  ? 'bg-action/10 text-action font-semibold'
                  : 'bg-canvas text-muted',
              )}
            >
              {shop.totalProducts}
            </span>
          </button>

          {/* Tab 2: Live Auctions */}
          <button
            type="button"
            onClick={() => handleTabChange('auctions')}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 px-2 text-sm font-medium transition-colors cursor-pointer',
              activeTab === 'auctions'
                ? 'border-action text-action font-semibold'
                : 'border-transparent text-muted hover:border-line hover:text-ink',
            )}
          >
            <Icon name="gavel" className="text-[18px]" />
            <span>{t('detail.tabs.liveAuctions')}</span>
            {shop.activeAuctionsCount > 0 ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 px-2 py-0.5 text-xs font-semibold text-rose-600 dark:bg-rose-500/20">
                <span className="size-1.5 rounded-full bg-rose-500 animate-pulse" />
                {shop.activeAuctionsCount}
              </span>
            ) : (
              <span className="rounded-full bg-canvas px-2 py-0.5 text-xs text-muted">0</span>
            )}
          </button>

          {/* Tab 3: About Shop */}
          <button
            type="button"
            onClick={() => handleTabChange('about')}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 px-2 text-sm font-medium transition-colors cursor-pointer',
              activeTab === 'about'
                ? 'border-action text-action font-semibold'
                : 'border-transparent text-muted hover:border-line hover:text-ink',
            )}
          >
            <Icon name="info" className="text-[18px]" />
            <span>{t('detail.tabs.aboutShop')}</span>
          </button>

          {/* Tab 4: Reviews */}
          <button
            type="button"
            onClick={() => handleTabChange('reviews')}
            className={cn(
              'inline-flex items-center gap-2 whitespace-nowrap border-b-2 py-3 px-2 text-sm font-medium transition-colors cursor-pointer',
              activeTab === 'reviews'
                ? 'border-action text-action font-semibold'
                : 'border-transparent text-muted hover:border-line hover:text-ink',
            )}
          >
            <Icon name="star" className="text-[18px]" />
            <span>{t('detail.tabs.reviews')}</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs tabular-nums',
                activeTab === 'reviews' && hasReviews
                  ? 'bg-amber-500/10 text-amber-600 font-semibold'
                  : 'bg-canvas text-muted',
              )}
            >
              {hasReviews ? `★ ${shop.ratingAvg.toFixed(1)}` : '0'}
            </span>
          </button>
        </nav>
      </div>

      {/* 3. Tab Content Panel */}
      <section className="pt-2">
        {activeTab === 'products' && <ShopProductsTab shop={shop} />}
        {activeTab === 'auctions' && <ShopAuctionsTab shop={shop} />}
        {activeTab === 'about' && <ShopAboutTab shop={shop} />}
        {activeTab === 'reviews' && <ShopReviewsTab shop={shop} isOwnShop={isOwnShopResolved} />}
      </section>
    </main>
  )
}
