import { useToast } from '@/hooks/useToast'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ShopProfile } from '@/pages/shop/_temp_shop_data'

interface ShopHeaderBannerProps {
  shop: ShopProfile
}

function getTrustLevelConfig(score: number): { label: string; color: string } {
  if (score >= 90) return { label: 'VIP STORE', color: 'bg-purple-700 text-white' }
  if (score >= 75) return { label: 'GOLD STORE', color: 'bg-amber-500 text-white' }
  if (score >= 50) return { label: 'SILVER STORE', color: 'bg-gray-400 text-white' }
  return { label: 'STANDARD STORE', color: 'bg-gray-300 text-gray-700 dark:bg-gray-700 dark:text-gray-200' }
}

function formatJoinedDate(isoString: string): string {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime()
    const diffMonths = Math.max(1, Math.floor(diffMs / (30 * 24 * 60 * 60 * 1000)))
    if (diffMonths >= 12) {
      const years = Math.floor(diffMonths / 12)
      return `Joined ${years} year${years > 1 ? 's' : ''} ago`
    }
    return `Joined ${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`
  } catch {
    return 'Joined recently'
  }
}

export default function ShopHeaderBanner({ shop }: ShopHeaderBannerProps) {
  const { showToast } = useToast()
  const trustConfig = getTrustLevelConfig(shop.reputationScore)

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href)
      } else {
        // Fallback for older browsers
        const input = document.createElement('input')
        input.value = window.location.href
        document.body.appendChild(input)
        input.select()
        document.execCommand('copy')
        document.body.removeChild(input)
      }
      showToast({
        type: 'success',
        title: 'Link copied to clipboard!',
        message: 'You can now share this shop URL with others.',
      })
    } catch {
      showToast({
        type: 'error',
        title: 'Could not copy link',
        message: 'Please copy the browser URL manually.',
      })
    }
  }

  const initials = shop.name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-sm">
      {/* 1. Cover Banner (Ảnh bìa) */}
      <div className="relative h-36 sm:h-52 md:h-60 w-full overflow-hidden bg-gradient-to-r from-orange-500 via-amber-600 to-rose-600">
        {shop.bannerUrl ? (
          <img
            src={shop.bannerUrl}
            alt={`${shop.name} cover banner`}
            className="size-full object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
      </div>

      {/* 2. Floating Info Card Content */}
      <div className="px-4 pb-6 pt-0 sm:px-6 md:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 -mt-10 sm:-mt-12 md:-mt-14 mb-4">
          {/* Avatar + Brand Identity */}
          <div className="flex items-end gap-3.5 sm:gap-4 min-w-0">
            {/* Avatar tròn lớn Overlap */}
            <div className="relative size-[72px] sm:size-24 md:size-[100px] shrink-0 rounded-full border-4 border-white dark:border-surface bg-surface shadow-md overflow-hidden flex items-center justify-center z-10">
              {shop.logoUrl ? (
                <img
                  src={shop.logoUrl}
                  alt={shop.name}
                  className="size-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none'
                  }}
                />
              ) : null}
              <div className="size-full bg-slate-800 text-white flex items-center justify-center font-bold text-lg sm:text-2xl">
                {initials || <Icon name="storefront" />}
              </div>
            </div>

            {/* Shop Titles & Badges */}
            <div className="min-w-0 pb-1 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 truncate text-lg sm:text-xl md:text-2xl font-extrabold text-foreground tracking-tight">
                  {shop.name}
                </h1>

                {/* Verified Store Badge (xanh lá) */}
                {shop.isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 shrink-0">
                    <svg className="size-3.5 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Verified Store
                  </span>
                )}

                {/* Trust Level Badge (BR-02) */}
                <span
                  title={`Reputation score: ${shop.reputationScore}/100`}
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider shrink-0 cursor-help shadow-sm',
                    trustConfig.color
                  )}
                >
                  <Icon name="shield" className="text-xs" />
                  {trustConfig.label}
                  <span className="text-[10px] opacity-90 font-mono">({shop.reputationScore}/100)</span>
                </span>
              </div>

              {shop.headline && (
                <p className="m-0 mt-1 text-xs sm:text-sm text-muted line-clamp-1 max-w-2xl">
                  {shop.headline}
                </p>
              )}
            </div>
          </div>

          {/* Action: Share Button */}
          <div className="flex items-center gap-2 shrink-0 pt-1 sm:pt-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleShare}
              className="h-9 px-3.5 text-xs font-medium bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 dark:bg-surface dark:text-foreground dark:border-line shadow-sm flex items-center gap-1.5 transition-colors"
            >
              <svg className="size-4 shrink-0 text-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              Share
            </Button>
          </div>
        </div>

        {/* 3. Shop Stats (4 chỉ số: Rating, Products, Chat Response, Joined) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 border-t border-line/70 pt-4 mt-2">
          {/* 1. Rating */}
          <div className="flex items-center gap-3 rounded-lg bg-canvas/60 p-2.5 sm:p-3 border border-line/50">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500">
              <Icon name="star" className="text-lg sm:text-xl fill-current" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-foreground">
                ⭐️ {shop.ratingAvg.toFixed(1)} / 5.0
              </div>
              <div className="text-[11px] text-muted truncate">
                {shop.reviewCount.toLocaleString('en-US')} reviews
              </div>
            </div>
          </div>

          {/* 2. Total Products */}
          <div className="flex items-center gap-3 rounded-lg bg-canvas/60 p-2.5 sm:p-3 border border-line/50">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
              <Icon name="inventory_2" className="text-lg sm:text-xl" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-foreground">
                📦 {shop.totalProducts} products
              </div>
              <div className="text-[11px] text-muted truncate">
                {shop.activeAuctionsCount > 0 ? `${shop.activeAuctionsCount} live auctions` : 'Catalog active'}
              </div>
            </div>
          </div>

          {/* 3. Chat Response Rate */}
          <div className="flex items-center gap-3 rounded-lg bg-canvas/60 p-2.5 sm:p-3 border border-line/50">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
              <Icon name="bolt" className="text-lg sm:text-xl" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-foreground">
                ⚡ {shop.chatResponseRate.split(' ')[0] || '99%'} response
              </div>
              <div className="text-[11px] text-muted truncate">
                Within minutes
              </div>
            </div>
          </div>

          {/* 4. Joined Date */}
          <div className="flex items-center gap-3 rounded-lg bg-canvas/60 p-2.5 sm:p-3 border border-line/50">
            <div className="flex size-9 sm:size-10 shrink-0 items-center justify-center rounded-lg bg-purple-500/10 text-purple-500">
              <Icon name="event" className="text-lg sm:text-xl" />
            </div>
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-bold text-foreground truncate">
                📅 {formatJoinedDate(shop.createdAt)}
              </div>
              <div className="text-[11px] text-muted truncate">
                {new Date(shop.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

