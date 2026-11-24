import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { shopsApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { SHOP_TRUST_LEVELS } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import { useChat } from '@/hooks/useChat'
import { cn } from '@/lib/utils'
import type { SellerSummary, TrustLevelKey } from '@/types'

interface SellerCardProps {
  seller: SellerSummary
  shopSlug?: string | null
  productSlug?: string
  isOwnProduct?: boolean
}

// Thông tin và uy tín người bán ở trang chi tiết sản phẩm (BR-02: cấp uy tín theo điểm)
// Tự động nạp thông tin shop (logoUrl, reputationScore, trustLevel) từ shopsApi.getShop(slug) khi có shopSlug
export default function SellerCard({ seller, shopSlug, productSlug, isOwnProduct }: SellerCardProps) {
  const { t } = useTranslation('catalog')
  const { user } = useAuth()
  const { openShopChat, widgetEnabled } = useChat()
  const slug = shopSlug ?? seller.shopSlug
  const shouldFetch = Boolean(slug)
  const shop = useAsync(() => (shouldFetch && slug ? shopsApi.getShop(slug) : Promise.resolve(null)), [shouldFetch, slug])
  const isOwn = isOwnProduct ?? Boolean(user && user.id === seller.id)

  const slugTitle = slug
    ? slug
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    : t('seller.shop')

  const shopName = seller.shopName?.trim() || shop.data?.name?.trim() || slugTitle
  const logoUrl = shop.data?.logoUrl || null
  const reputationScore = seller.shopName ? seller.reputationScore : (shop.data?.reputationScore ?? seller.reputationScore)
  const shopLevel = shop.data?.trustLevel
  const shopBadge = shopLevel ? (SHOP_TRUST_LEVELS.find((l) => l.key === shopLevel) ?? SHOP_TRUST_LEVELS[3]) : null
  const userLevel = (seller.trustLevel as TrustLevelKey) in TRUST_LEVELS ? (seller.trustLevel as TrustLevelKey) : null
  const trustBadge = shopBadge
    ? { label: t(`shopTrustLevels.${shopBadge.key}`, { ns: 'common' }), badgeClass: shopBadge.badgeClass }
    : userLevel
      ? { label: t(`trustLevels.${userLevel}`, { ns: 'common' }), badgeClass: TRUST_LEVELS[userLevel].badgeClass }
      : { label: t('trustLevels.STANDARD', { ns: 'common' }), badgeClass: 'bg-canvas text-muted' }

  const initials = shopName
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  // Xử lý mở khung chat với shop kèm sản phẩm đang xem
  const handleChatWithSeller = () => {
    if (isOwn) return
    if (shop.data?.id) {
      void openShopChat({ shopId: shop.data.id, productSlug })
    }
  }

  return (
    <section aria-label={t('seller.label')} className="flex flex-wrap items-center gap-4 rounded border border-line bg-surface p-4">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={shopName}
          className="size-12 shrink-0 rounded-full border border-line object-cover"
          onError={(e) => {
            e.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-bold text-action" aria-hidden="true">
          {initials || <Icon name="storefront" />}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{shopName}</span>
          <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', trustBadge.badgeClass)}>{trustBadge.label}</span>
        </p>
        <p className="m-0 mt-0.5 flex items-center gap-1 text-[13px] text-muted">
          <Icon name="verified_user" className="text-[16px] text-success" />
          {t('seller.reputationScore')}{' '}
          <span className="font-semibold text-ink tabular-nums">{reputationScore}/100</span>
        </p>
      </div>
      {/* Cụm nút hành động: Chat với người bán + Ghé thăm shop */}
      <div className="flex items-center gap-2">
        {widgetEnabled && !isOwn && shop.data?.id && (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleChatWithSeller}
            className="border-action text-action gap-1.5"
          >
            <Icon name="chat" className="text-[16px]" />
            {t('seller.chat')}
          </Button>
        )}
        {slug && (
          <Button asChild variant="secondary" size="sm">
            <Link to={ROUTES.shop(slug)}>
              <Icon name="storefront" className="text-[16px]" />
              {t('seller.visitShop')}
            </Link>
          </Button>
        )}
      </div>
    </section>
  )
}
