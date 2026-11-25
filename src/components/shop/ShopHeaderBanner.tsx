import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageSquare, Share2, UserCheck, UserPlus, Users } from 'lucide-react'
import { engagementApi, sellerShopApi, toApiError } from '@/api'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useAuthModal } from '@/hooks/useAuthModal'
import { useChat } from '@/hooks/useChat'
import { useToast } from '@/hooks/useToast'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { DEFAULT_SHOP_BANNER } from '@/constants/shop'
import { cn } from '@/lib/utils'
import { applyFollowToggle } from '@/utils/engagement'
import { currentIntlLocale } from '@/utils/format'
import { hasShopReviews } from '@/utils/review'
import type { ShopProfile } from '@/types'

interface ShopHeaderBannerProps {
  shop: ShopProfile
  isOwnShop?: boolean
}

type TrustBadgeKey =
  | 'banner.trustBadge.vip'
  | 'banner.trustBadge.gold'
  | 'banner.trustBadge.silver'
  | 'banner.trustBadge.standard'

function getTrustLevelConfig(score: number): { labelKey: TrustBadgeKey; color: string } {
  if (score >= 90) return { labelKey: 'banner.trustBadge.vip', color: 'bg-purple-700 text-white' }
  if (score >= 75) return { labelKey: 'banner.trustBadge.gold', color: 'bg-amber-500 text-white' }
  if (score >= 50) return { labelKey: 'banner.trustBadge.silver', color: 'bg-gray-400 text-white' }
  return { labelKey: 'banner.trustBadge.standard', color: 'bg-gray-300 text-gray-700 dark:bg-gray-700 dark:text-gray-200' }
}

function getJoinedDateDescriptor(isoString: string): {
  key: 'banner.joinedYearsAgo' | 'banner.joinedMonthsAgo' | 'banner.joinedRecently'
  count?: number
} {
  try {
    const diffMs = Date.now() - new Date(isoString).getTime()
    const diffMonths = Math.max(1, Math.floor(diffMs / (30 * 24 * 60 * 60 * 1000)))
    if (diffMonths >= 12) {
      const years = Math.floor(diffMonths / 12)
      return { key: 'banner.joinedYearsAgo', count: years }
    }
    return { key: 'banner.joinedMonthsAgo', count: diffMonths }
  } catch {
    return { key: 'banner.joinedRecently' }
  }
}

export default function ShopHeaderBanner({ shop, isOwnShop: isOwnShopProp }: ShopHeaderBannerProps) {
  const { t } = useTranslation('shop')
  const { t: te } = useTranslation('engagement')
  const { status, user } = useAuth()
  const { openModal } = useAuthModal()
  const { openShopChat, widgetEnabled } = useChat()
  const { showToast } = useToast()
  const isSeller = Boolean(user?.roles.includes('SELLER'))
  const shouldFetchMyShop = isOwnShopProp === undefined && isSeller
  const myShop = useAsync(
    () => (shouldFetchMyShop ? sellerShopApi.getMyShop() : Promise.resolve(null)),
    [shouldFetchMyShop, user?.id],
  )
  const isOwnShop =
    isOwnShopProp ??
    Boolean(
      isSeller &&
        (myShop.loading ||
          myShop.data?.id === shop.id ||
          (Boolean(myShop.data?.slug) && myShop.data?.slug === shop.slug) ||
          (shop as unknown as { sellerId?: string }).sellerId === user?.id),
    )
  const [logoError, setLogoError] = useState(false)
  const [followState, setFollowState] = useState<{
    shopId: string
    following: boolean
    followerCount: number
  } | null>(null)
  const [togglingFollow, setTogglingFollow] = useState(false)
  const togglingFollowRef = useRef(false)

  const isAuthenticated = status === 'authenticated' && Boolean(user?.id)
  const shopRef = shop.slug || shop.id
  const following = followState?.shopId === shop.id ? followState.following : false
  const followerCount =
    followState?.shopId === shop.id ? followState.followerCount : Math.max(0, shop.followerCount ?? 0)

  useEffect(() => {
    if (!isAuthenticated || isOwnShop) return
    let cancelled = false

    engagementApi
      .getFollowStatus(shopRef)
      .then((res) => {
        if (cancelled || togglingFollowRef.current) return
        setFollowState((prev) => ({
          shopId: shop.id,
          following: res.following,
          followerCount: prev?.shopId === shop.id ? prev.followerCount : Math.max(0, shop.followerCount ?? 0),
        }))
      })
      .catch((error) => {
        if (import.meta.env.DEV) {
          console.warn('[follow] Failed to load follow status:', error)
        }
      })

    return () => {
      cancelled = true
    }
  }, [isAuthenticated, isOwnShop, shop.id, shop.followerCount, shopRef])

  const handleToggleFollow = async () => {
    if (!isAuthenticated) {
      const redirectTo = `${window.location.pathname}${window.location.search}`
      openModal('login', { redirectTo })
      return
    }
    if (isOwnShop || togglingFollowRef.current) return

    const prevSnapshot = { following, followerCount }
    const optimistic = applyFollowToggle(prevSnapshot, !following)

    togglingFollowRef.current = true
    setTogglingFollow(true)
    setFollowState({ shopId: shop.id, ...optimistic })

    try {
      const res = optimistic.following
        ? await engagementApi.followShop(shopRef)
        : await engagementApi.unfollowShop(shopRef)
      const reconciled = applyFollowToggle(prevSnapshot, res.following)
      setFollowState({ shopId: shop.id, ...reconciled })
    } catch (error) {
      setFollowState({ shopId: shop.id, ...prevSnapshot })
      showToast({
        type: 'error',
        title: te('follow.toastUpdateFailed'),
        message: toApiError(error).message,
      })
    } finally {
      togglingFollowRef.current = false
      setTogglingFollow(false)
    }
  }

  const trustConfig = getTrustLevelConfig(shop.reputationScore)
  const joinedDesc = getJoinedDateDescriptor(shop.createdAt)
  const isVerified = shop.reputationScore >= 75 || shop.trustLevel === 'VIP' || shop.trustLevel === 'GOLD'
  const hasReviews = hasShopReviews(shop.reviewCount)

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
        icon: 'content_copy',
        title: t('banner.toast.copiedTitle'),
        message: t('banner.toast.copiedDesc'),
      })
    } catch {
      showToast({
        type: 'error',
        title: t('banner.toast.copyErrorTitle'),
        message: t('banner.toast.copyErrorDesc'),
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
        {/* Chưa có bìa hoặc link hỏng thì hiện bìa mặc định (góp ý mentor), dùng chung với Seller Hub */}
        <img
          src={shop.bannerUrl || DEFAULT_SHOP_BANNER}
          alt={t('banner.coverAlt', { name: shop.name })}
          className="size-full object-cover"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(DEFAULT_SHOP_BANNER)) e.currentTarget.src = DEFAULT_SHOP_BANNER
          }}
        />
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
                    {t('banner.verifiedStore')}
                  </span>
                )}

                {/* Trust Level Badge (BR-02 chuẩn màu DESIGN.md) */}
                <span
                  title={t('banner.reputationTitle', { score: shop.reputationScore })}
                  className={cn(
                    'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wider shrink-0 cursor-help shadow-2xs',
                    trustConfig.color,
                  )}
                >
                  <Icon name="shield" className="text-xs" />
                  {t(trustConfig.labelKey)}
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

          {/* Right: Action Buttons (Follow + Chat + Share) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 pt-1 sm:pt-3 self-end sm:self-auto">
            {!isOwnShop && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                aria-label={
                  following
                    ? te('follow.unfollowAria', { name: shop.name })
                    : te('follow.followAria', { name: shop.name })
                }
                aria-pressed={following}
                disabled={togglingFollow}
                onClick={() => void handleToggleFollow()}
                className={cn(
                  'h-8 sm:h-9 text-xs font-semibold cursor-pointer gap-1.5',
                  following
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-700 hover:bg-emerald-100/70 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-action text-action hover:bg-action/10',
                )}
              >
                {following ? <UserCheck className="size-3.5 shrink-0" /> : <UserPlus className="size-3.5 shrink-0" />}
                {te(following ? 'follow.following' : 'follow.follow')}
              </Button>
            )}

            {widgetEnabled && !isOwnShop && (
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void openShopChat({ shopId: shop.id })}
                className="h-8 sm:h-9 text-xs font-semibold bg-action text-white hover:bg-action/90 cursor-pointer gap-1.5"
              >
                <MessageSquare className="size-3.5 shrink-0" />
                {t('banner.chatWithShop')}
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleShare}
              className="h-8 sm:h-9 text-xs font-semibold gap-1.5"
              title={t('banner.shareTitle')}
            >
              <Share2 className="size-3.5 shrink-0" />
              {t('banner.shareBtn')}
            </Button>
          </div>
        </div>

        {/* 3. Shop Stats (4 chỉ số: Rating, Followers, Products, Joined) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 border-t border-line/70 pt-3 mt-3 text-xs sm:text-sm">
          {/* 1. Rating */}
          <div className="flex items-center gap-2 py-1">
            <span className="text-amber-500 text-base leading-none" aria-hidden="true">
              ★
            </span>
            <div className="min-w-0">
              {hasReviews ? (
                <>
                  <span className="font-bold text-ink tabular-nums">{shop.ratingAvg.toFixed(1)}/5.0</span>
                  <span className="text-muted text-xs ml-1">
                    {t('banner.reviewsParens', {
                      count: shop.reviewCount,
                      formattedCount: shop.reviewCount.toLocaleString(currentIntlLocale()),
                    })}
                  </span>
                </>
              ) : (
                <span className="font-medium text-muted">{te('shopRating.noReviewsYet')}</span>
              )}
            </div>
          </div>

          {/* 2. Followers */}
          <div className="flex items-center gap-2 py-1">
            <Users className="size-4 text-rose-500 shrink-0" />
            <div className="min-w-0">
              <span className="font-bold text-ink tabular-nums">
                {followerCount.toLocaleString(currentIntlLocale())}
              </span>
              <span className="text-muted text-xs ml-1">{te('follow.followersLabel')}</span>
            </div>
          </div>

          {/* 3. Products */}
          <div className="flex items-center gap-2 py-1">
            <Icon name="inventory_2" className="text-blue-600 text-base leading-none shrink-0" />
            <div className="min-w-0">
              <span className="font-bold text-ink tabular-nums">{shop.totalProducts}</span>
              <span className="text-muted text-xs ml-1">{t('banner.productsLabel')}</span>
            </div>
          </div>

          {/* 4. Joined */}
          <div className="flex items-center gap-2 py-1">
            <Icon name="event" className="text-purple-600 text-base leading-none shrink-0" />
            <div className="min-w-0">
              <span className="text-muted text-xs">{t('banner.joinedLabel')}</span>
              <span className="font-bold text-ink ml-1">
                {joinedDesc.count != null ? t(joinedDesc.key, { count: joinedDesc.count }) : t(joinedDesc.key)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
