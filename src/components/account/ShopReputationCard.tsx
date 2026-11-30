import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { sellerShopApi } from '@/api'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/utils/format'
import { formatReputationDelta, reputationDeltaTone, reputationSourceLabelKey } from '@/utils/sellerAnalytics'

const RECENT_LIMIT = 3

// Thẻ "Uy tín shop" trên /account/profile cho tài khoản SELLER: điểm hiện tại, đủ điều kiện tạo đấu giá chưa,
// 3 lần cộng/trừ gần nhất. Dùng lại API của Seller Dashboard (BE-ANL-01), toàn bộ lịch sử ở /seller.
export default function ShopReputationCard() {
  const { t } = useTranslation('account')
  const { t: ts } = useTranslation('seller')
  const query = useAsync(
    () => Promise.all([sellerShopApi.getReputationHistory({ page: 1, limit: RECENT_LIMIT }), sellerShopApi.getMyShop().catch(() => null)]),
    [],
  )

  const shell = (children: ReactNode, busy = false) => (
    <section aria-labelledby="shop-trust-title" aria-busy={busy || undefined} className="rounded border border-line bg-surface p-4 sm:p-6">
      {children}
    </section>
  )
  const heading = (shopName?: string | null) => (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="shop-trust-title" className="m-0 text-lg font-semibold">
          {t('shopReputation.title')}
        </h2>
        {shopName && (
          <span className="inline-flex max-w-full items-center gap-1 truncate rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-ink">
            <Icon name="storefront" className="text-[14px] text-action" />
            {shopName}
          </span>
        )}
      </div>
      <p className="m-0 mt-0.5 text-[13px] text-muted">{t('shopReputation.subtitle')}</p>
    </>
  )

  if (query.error) return shell(<>{heading()}<div className="mt-4"><SectionError error={query.error} onRetry={query.reload} /></div></>)
  if (query.loading && !query.data) return shell(<><div className="skeleton h-6 w-40 rounded" /><div className="skeleton mt-4 h-16 rounded" /></>, true)

  const [history, shop] = query.data ?? [null, null]
  // Chưa có shop (BE 404) thì không có điểm uy tín shop để hiện
  if (!history) return null

  const score = Math.max(0, Math.min(100, history.currentReputationScore))
  return shell(
    <>
      {heading(shop?.name)}
      <div className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
        <p className="m-0 text-4xl font-bold tabular-nums">
          {score}
          <span className="text-base font-normal text-muted"> / 100</span>
        </p>
        <div className="flex flex-col gap-1.5">
          <div className="h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={score} aria-valuemin={0} aria-valuemax={100} aria-label={t('shopReputation.score')}>
            <div className={cn('h-full rounded-full', history.isAuctionEligible ? 'bg-brand' : 'bg-amber')} style={{ width: `${score}%` }} />
          </div>
          <p className={cn('m-0 inline-flex items-center gap-1 text-[13px]', history.isAuctionEligible ? 'text-success' : 'text-amber-on-white')}>
            <Icon name={history.isAuctionEligible ? 'check_circle' : 'info'} className="text-[16px]" />
            {history.isAuctionEligible
              ? t('shopReputation.eligible', { threshold: history.auctionEligibilityThreshold })
              : t('shopReputation.notEligible', { threshold: history.auctionEligibilityThreshold })}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <h3 className="m-0 text-sm font-semibold text-ink">{t('shopReputation.recent')}</h3>
        {history.history.length === 0 ? (
          <p className="m-0 mt-2 text-[13px] text-muted">{t('shopReputation.empty')}</p>
        ) : (
          <ul className="m-0 mt-2 flex list-none flex-col divide-y divide-line/60 p-0">
            {history.history.map((item) => {
              const tone = reputationDeltaTone(item.delta)
              return (
                <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                  {/* Điện thoại: ngày nằm trên lý do; màn rộng: ngày | lý do cùng hàng */}
                  <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
                    <span className="block whitespace-nowrap text-xs text-muted tabular-nums sm:w-44 sm:shrink-0">{formatDateTime(item.createdAt)}</span>
                    <span className="block font-medium text-ink sm:flex-1">{ts(reputationSourceLabelKey(item.sourceType, item.delta))}</span>
                  </div>
                  <span className="whitespace-nowrap text-xs text-muted tabular-nums">
                    {item.oldScore} → {item.newScore}
                  </span>
                  <span
                    className={cn(
                      'inline-flex min-w-10 justify-center rounded px-2 py-0.5 text-xs font-bold tabular-nums',
                      tone === 'positive' ? 'bg-success/10 text-success' : tone === 'negative' ? 'bg-danger/10 text-danger' : 'bg-canvas text-muted',
                    )}
                  >
                    {formatReputationDelta(item.delta)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
        <Link to={ROUTES.seller} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-action hover:underline">
          {t('shopReputation.viewAll')}
          <Icon name="arrow_forward" className="text-[14px]" />
        </Link>
      </div>
    </>,
  )
}
