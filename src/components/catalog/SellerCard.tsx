import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { TRUST_LEVELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'
import type { SellerSummary } from '@/types'

interface SellerCardProps {
  seller: SellerSummary
  shopSlug?: string | null
}

// Thông tin và uy tín người bán ở trang chi tiết sản phẩm (BR-02: cấp uy tín theo điểm)
export default function SellerCard({ seller, shopSlug }: SellerCardProps) {
  const trust = TRUST_LEVELS[seller.trustLevel] ?? TRUST_LEVELS.STANDARD
  const slug = shopSlug ?? seller.shopSlug
  const shopName =
    seller.shopName?.trim() ||
    (slug
      ? slug
          .split('-')
          .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ')
      : 'Shop')

  const initials = shopName
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <section aria-label="Seller" className="flex flex-wrap items-center gap-4 rounded border border-line bg-surface p-4">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ink text-sm font-bold text-white" aria-hidden="true">
        {initials || <Icon name="storefront" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="m-0 flex flex-wrap items-center gap-2 font-semibold">
          <span className="truncate">{shopName}</span>
          <span className={cn('rounded px-1.5 py-0.5 text-[11px] font-bold', trust.badgeClass)}>{trust.label}</span>
        </p>
        <p className="m-0 mt-0.5 flex items-center gap-1 text-[13px] text-muted">
          <Icon name="verified_user" className="text-[16px] text-success" />
          Reputation score{' '}
          <span className="font-semibold text-ink tabular-nums">{seller.reputationScore}/100</span>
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
