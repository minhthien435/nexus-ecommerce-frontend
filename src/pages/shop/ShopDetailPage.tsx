import { Link, useParams, useSearchParams } from 'react-router'
import { isSampleData, shopsApi } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import SampleDataNote from '@/components/common/SampleDataNote'
import ShopAboutTab from '@/components/shop/ShopAboutTab'
import ShopAuctionsTab from '@/components/shop/ShopAuctionsTab'
import ShopHeaderBanner from '@/components/shop/ShopHeaderBanner'
import ShopProductsTab from '@/components/shop/ShopProductsTab'
import ShopReviewsTab from '@/components/shop/ShopReviewsTab'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type ShopTabKey = 'products' | 'auctions' | 'about' | 'reviews'

export default function ShopDetailPage() {
  const { idOrSlug = '' } = useParams<{ idOrSlug: string }>()
  const [searchParams, setSearchParams] = useSearchParams()

  // Fetch shop details via official shopsApi
  const { data: shop, loading, error } = useAsync(() => shopsApi.getShop(idOrSlug), [idOrSlug])

  // Get active tab from URL search params (defaults to 'products')
  const rawTab = (searchParams.get('tab') || 'products').toLowerCase()
  const activeTab: ShopTabKey = ['products', 'auctions', 'about', 'reviews'].includes(rawTab)
    ? (rawTab as ShopTabKey)
    : 'products'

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
        {isSampleData('shops') && <SampleDataNote subject="shop" className="mb-6" />}
        <div className="rounded-2xl border border-line bg-surface p-12 text-center shadow-xs">
          <EmptyState
            icon="storefront"
            title="Shop Not Found"
            description={
              <span>
                Could not find any storefront matching <span className="font-semibold text-ink">"{idOrSlug}"</span>.
                Please check the shop name or explore other verified stores on Nexus.
              </span>
            }
            action={
              <div className="flex justify-center gap-3">
                <Link to="/">
                  <Button size="sm">Explore Nexus Home</Button>
                </Link>
                <Link to="/search">
                  <Button variant="secondary" size="sm">
                    Search Products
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
      {/* 1. Sample Data Notice (Dev mode indicator) */}
      {isSampleData('shops') && <SampleDataNote subject="shop" />}

      {/* 2. Hero Shop Header Banner with Floating Overlay and Stats */}
      <ShopHeaderBanner shop={shop} />

      {/* 3. Navigation Tabs Bar (Synchronized with ?tab= on URL) */}
      <div className="border-b border-line">
        <nav className="-mb-px flex gap-2 sm:gap-6 overflow-x-auto no-scrollbar" aria-label="Shop Tabs">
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
            <span>Products</span>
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
            <span>Live Auctions</span>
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
            <span>About Shop</span>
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
            <span>Reviews</span>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs',
                activeTab === 'reviews'
                  ? 'bg-amber-500/10 text-amber-600 font-semibold'
                  : 'bg-canvas text-muted',
              )}
            >
              ★ {shop.ratingAvg.toFixed(1)}
            </span>
          </button>
        </nav>
      </div>

      {/* 4. Tab Content Panel */}
      <section className="pt-2">
        {activeTab === 'products' && <ShopProductsTab shop={shop} />}
        {activeTab === 'auctions' && <ShopAuctionsTab shop={shop} />}
        {activeTab === 'about' && <ShopAboutTab shop={shop} />}
        {activeTab === 'reviews' && <ShopReviewsTab shop={shop} />}
      </section>
    </main>
  )
}
