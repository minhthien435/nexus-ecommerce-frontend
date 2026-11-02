import { useState } from 'react'
import { useToast } from '@/hooks/useToast'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { ShopProfile } from '@/types'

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
  const [logoError, setLogoError] = useState(false)
  const [isFollowing, setIsFollowing] = useState(false)
  const trustConfig = getTrustLevelConfig(shop.reputationScore)
  const isVerified = shop.reputationScore >= 75 || shop.trustLevel === 'VIP' || shop.trustLevel === 'GOLD'
  const chatResponseRate = '99% (within minutes)'
  const displayRating = shop.reviewCount === 0 || !shop.ratingAvg ? 5.0 : shop.ratingAvg

  const handleFollowToggle = () => {
    setIsFollowing((prev) => !prev)
    showToast({
      type: 'success',
      title: !isFollowing ? `Followed ${shop.name}` : `Unfollowed ${shop.name}`,
      message: !isFollowing
        ? 'You will receive updates when this shop publishes new auctions or products.'
        : 'You have unfollowed this shop.',
    })
  }

  const handleChat = () => {
    showToast({
      type: 'info',
      title: 'Connecting to Chat',
      message: `Direct messaging with ${shop.name} is starting...`,
    })
  }

  const handleShare = async () => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href)
      } else {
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
    <div className="relative overflow-hidden rounded-2xl border border-line bg-surface shadow-xs">
      {/* 1. Cover Banner (Ảnh bìa tỉ lệ vàng ~16:4, không quá cao) */}
      <div className="relative h-32 sm:h-44 md:h-48 w-full overflow-hidden bg-gradient-to-r from-orange-500 via-amber-600 to-rose-600">
        {shop.bannerUrl ? (
          <img
            src={shop.bannerUrl}
            alt={`${shop.name} cover banner`}
            className="size-full object-cover"
          />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
      </div>

      {/* 2. Main Shop Profile Section (Nằm hoàn toàn ở vùng sáng bên dưới) */}
      <div className="px-4 pb-4 pt-0 sm:px-6">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          {/* Left: Avatar (Chồng mép dưới banner) + Info */}
          <div className="flex items-start gap-4 min-w-0">
            {/* Avatar tròn lớn overlap mép banner */}
            <div className="-mt-10 sm:-mt-12 md:-mt-14 relative size-20 sm:size-24 md:size-28 shrink-0 rounded-full border-4 border-white dark:border-surface bg-surface shadow-md overflow-hidden flex items-center justify-center z-10">
              {shop.logoUrl && !logoError ? (
                <img
                  src={shop.logoUrl}
                  alt={shop.name}
                  className="size-full object-cover"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <div className="size-full bg-slate-800 text-white flex items-center justify-center font-bold text-xl sm:text-2xl">
                  {initials || <Icon name="storefront" />}
                </div>
              )}
            </div>

            {/* Shop Titles & Badges (Nằm hoàn toàn trên nền trắng, không bị banner cắt ngang) */}
            <div className="min-w-0 pt-2 sm:pt-3 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-lg sm:text-xl md:text-2xl font-bold text-ink tracking-tight">
                  {shop.name}
                </h1>

                {/* Verified Store Badge (xanh lá) */}
                {isVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 shrink-0">
                    <svg
                      className="size-3.5 text-emerald-600 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                    Verified Store
                  </span>
                )}

                {/* Trust Level Badge (BR-02 chuẩn màu DESIGN.md) */}
                <span
                  title={`Reputation score: ${shop.reputationScore}/100`}
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wider shrink-0 cursor-help shadow-2xs',
                    trustConfig.color,
                  )}
                >
                  <Icon name="shield" className="text-xs" />
                  {trustConfig.label}
                  <span className="text-[10px] opacity-90 font-mono">({shop.reputationScore}/100)</span>
                </span>
              </div>

              {shop.headline && (
                <p className="m-0 text-xs sm:text-sm text-muted line-clamp-1 max-w-2xl">
                  {shop.headline}
                </p>
              )}
            </div>
          </div>

          {/* Right: Action Buttons (Follow, Chat, Share kiểu Shopee) */}
          <div className="flex items-center gap-2 shrink-0 pt-1 sm:pt-3 self-end sm:self-auto">
            <Button
              type="button"
              variant={isFollowing ? 'secondary' : 'default'}
              size="sm"
              onClick={handleFollowToggle}
              className="h-8 sm:h-9 text-xs font-semibold"
            >
              <Icon name={isFollowing ? 'check' : 'add'} className="text-[16px]" />
              {isFollowing ? 'Following' : 'Follow'}
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleChat}
              className="h-8 sm:h-9 text-xs font-semibold"
            >
              <Icon name="chat" className="text-[16px]" />
              Chat
            </Button>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleShare}
              className="h-8 sm:h-9 px-2.5 text-xs font-medium"
              title="Share shop link"
            >
              <svg
                className="size-4 shrink-0 text-muted"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                />
              </svg>
            </Button>
          </div>
        </div>

        {/* 3. Shop Stats (4 chỉ số: Rating, Products, Chat Response, Joined) dạng Shopee Bar tinh gọn */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-line/70 pt-3 mt-3 text-xs sm:text-sm">
          {/* 1. Rating */}
          <div className="flex items-center gap-2 py-1">
            <span className="text-amber-500 text-base leading-none">⭐️</span>
            <div className="min-w-0">
              <span className="font-bold text-ink">{displayRating.toFixed(1)}/5.0</span>
              <span className="text-muted text-xs ml-1">({shop.reviewCount.toLocaleString()} reviews)</span>
            </div>
          </div>

          {/* 2. Products */}
          <div className="flex items-center gap-2 py-1">
            <Icon name="inventory_2" className="text-blue-600 text-base leading-none shrink-0" />
            <div className="min-w-0">
              <span className="font-bold text-ink">{shop.totalProducts}</span>
              <span className="text-muted text-xs ml-1">Products</span>
            </div>
          </div>

          {/* 3. Chat Response */}
          <div className="flex items-center gap-2 py-1">
            <Icon name="bolt" className="text-amber-500 text-base leading-none shrink-0" />
            <div className="min-w-0 truncate">
              <span className="font-bold text-ink">{chatResponseRate}</span>
            </div>
          </div>

          {/* 4. Joined */}
          <div className="flex items-center gap-2 py-1">
            <Icon name="event" className="text-purple-600 text-base leading-none shrink-0" />
            <div className="min-w-0">
              <span className="text-muted text-xs">Joined:</span>
              <span className="font-bold text-ink ml-1">{formatJoinedDate(shop.createdAt)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
