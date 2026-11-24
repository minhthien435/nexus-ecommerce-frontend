import { useTranslation } from 'react-i18next'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { landingApi } from '@/api'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { formatCompact } from '@/utils/format'
import { hasSellerReviews, positiveRateLabel } from '@/utils/sellers'
import type { Seller } from '@/types'
import { Button } from '@/components/ui/button'

const LIMIT = 4
const GRID = 'grid grid-cols-1 gap-2 xs:grid-cols-2 lg:grid-cols-4'
const CARD =
  'flex flex-col gap-3 rounded border border-line bg-surface p-4 transition-colors duration-200 hover:border-action'

function Stat({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-muted">{label}</dt>
      <dd className={`m-0 text-right font-medium ${className ?? ''}`}>{children}</dd>
    </div>
  )
}

function SellerCard({ seller }: { seller: Seller }) {
  const { t } = useTranslation('home')
  return (
    <article className={CARD}>
      <header className="flex items-center gap-3">
        {seller.avatarUrl ? (
          <img
            className="size-12 shrink-0 rounded-full object-cover"
            src={seller.avatarUrl}
            alt=""
            width="48"
            height="48"
            loading="lazy"
          />
        ) : (
          <span
            className="grid size-12 shrink-0 place-items-center rounded-full bg-brand-tint font-bold text-action"
            aria-hidden="true"
          >
            {seller.initials}
          </span>
        )}
        <div className="flex min-w-0 flex-col items-start gap-1">
          <h3 className="m-0 flex max-w-full items-center gap-1 text-sm font-semibold">
            {seller.shopName}
            <Icon name="verified" label={t('verifiedSeller', { ns: 'common' })} className="text-[16px] text-success" />
          </h3>
          <Badge>{seller.badge}</Badge>
        </div>
      </header>

      {/* Chưa có dữ liệu thì ẩn dòng (không hiện "null% positive" hay "0.0 ★ (0 reviews)") */}
      <dl className="m-0 flex flex-col gap-1.5 border-y border-line py-3 text-xs">
        {positiveRateLabel(seller.positiveRate) ? (
          <Stat label={t('sellers.reputation')} className="text-success">
            {positiveRateLabel(seller.positiveRate)}
          </Stat>
        ) : (
          <Stat label={t('sellers.reputation')}>{seller.reputationScore}/100</Stat>
        )}
        <Stat label={t('sellers.rating')}>
          {hasSellerReviews(seller) ? (
            <>
              {seller.rating.toFixed(1)} <span className="text-amber">★</span> ({t('sellers.reviews', { count: seller.reviewCount, formattedCount: formatCompact(seller.reviewCount) })})
            </>
          ) : (
            <span className="text-muted">{t('newShopNoReviews', { ns: 'common' })}</span>
          )}
        </Stat>
        {seller.responseRate && <Stat label={t('sellers.response')}>{seller.responseRate}</Stat>}
      </dl>

      {/* Trang shop theo slug (không để lộ id); chưa có slug thì không làm link */}
      {seller.shopSlug && (
        <Button asChild variant="secondary" size="sm" className="mt-auto w-full">
          <Link to={ROUTES.shop(seller.shopSlug)}>{t('sellers.visitShop')}</Link>
        </Button>
      )}
    </article>
  )
}

function SellerCardSkeleton() {
  return (
    <div className={CARD} aria-hidden="true">
      <div className="flex items-center gap-3">
        <div className="skeleton size-12 shrink-0 rounded-full" />
        <div className="flex flex-1 flex-col gap-1">
          <div className="skeleton h-4 w-4/5" />
          <div className="skeleton h-4 w-2/5" />
        </div>
      </div>
      <div className="skeleton h-16" />
      <div className="skeleton h-8" />
    </div>
  )
}

export default function TrustedSellersSection() {
  const { t } = useTranslation('home')
  const { data, error, reload } = useAsync(() => landingApi.getTrustedSellers({ limit: LIMIT }), [])

  return (
    <Section
      id="sellers"
      title={t('sellers.title')}
      badge={
        <Badge>
          <Icon name="verified" className="text-[14px]" />
          {t('sellers.guarantee')}
        </Badge>
      }
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <div className={GRID}>
          {Array.from({ length: LIMIT }, (_, i) => (
            <SellerCardSkeleton key={i} />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="storefront" message={t('sellers.empty')} />
      ) : (
        <div className={GRID}>
          {data.map((seller) => (
            <SellerCard key={seller.id} seller={seller} />
          ))}
        </div>
      )}
    </Section>
  )
}
