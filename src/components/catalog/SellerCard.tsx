import { Link } from 'react-router'
import { shopsApi } from '@/api'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { SHOP_TRUST_LEVELS } from '@/constants/shop'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { SellerSummary, TrustLevelKey } from '@/types'

interface SellerCardProps {
  seller: SellerSummary
  shopSlug?: string | null
}

// Thông tin và uy tín người bán ở trang chi tiết sản phẩm (BR-02: cấp uy tín theo điểm)
// Nếu BE chưa trả shopName trong chi tiết sản phẩm nhưng có shopSlug, tự động nạp từ shopsApi.getShop(slug)
export default function SellerCard({ seller, shopSlug }: SellerCardProps) {
  const slug = shopSlug ?? seller.shopSlug
  const shouldFetch = !seller.shopName && Boolean(slug)
  const shop = useAsync(() => (shouldFetch && slug ? shopsApi.getShop(slug) : Promise.resolve(null)), [shouldFetch, slug])

  const slugTitle = slug
    ? slug
        .split('-')
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(' ')
    : 'Shop'

  const shopName = seller.shopName?.trim() || shop.data?.name?.trim() || slugTitle
  const logoUrl = shop.data?.logoUrl || null
  const reputationScore = seller.shopName ? seller.reputationScore : (shop.data?.reputationScore ?? seller.reputationScore)
  const shopLevel = shop.data?.trustLevel
  const trustBadge = shopLevel
    ? SHOP_TRUST_LEVELS.find((l) => l.key === shopLevel) ?? SHOP_TRUST_LEVELS[3]
    : (TRUST_LEVELS[seller.trustLevel as TrustLevelKey] ?? { label: 'Standard', badgeClass: 'bg-canvas text-muted' })

  const initials = shopName
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <section aria-label="Seller" className="flex flex-wrap items-center gap-4 rounded border border-line bg-surface p-4">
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
          Reputation score{' '}
          <span className="font-semibold text-ink tabular-nums">{reputationScore}/100</span>
        </p>
      </div>
      {slug && (
        <Button asChild variant="secondary" size="sm">
          <Link to={ROUTES.shop(slug)}>
            <Icon name="storefront" className="text-[16px]" />
            Visit shop
          </Link>
        </Button>
      )}
    </section>
  )
}
