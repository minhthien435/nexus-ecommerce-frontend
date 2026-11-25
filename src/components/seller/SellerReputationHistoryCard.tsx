import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { sellerShopApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import { formatDateTime } from '@/utils/format'
import {
  formatReputationDelta,
  reputationDeltaTone,
  reputationSourceLabelKey,
} from '@/utils/sellerAnalytics'

const PAGE_SIZE = 10

export default function SellerReputationHistoryCard() {
  const { t } = useTranslation('seller')
  const [page, setPage] = useState(1)
  const query = useAsync(() => sellerShopApi.getReputationHistory({ page, limit: PAGE_SIZE }), [page])

  if (query.error) {
    return (
      <section className="rounded-xl border border-line bg-surface p-5 shadow-2xs space-y-3">
        <div>
          <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.reputationHistory.title')}</h2>
          <p className="m-0 text-xs text-muted">{t('dashboard.reputationHistory.subtitle')}</p>
        </div>
        <SectionError error={query.error} onRetry={query.reload} />
      </section>
    )
  }

  if (query.loading && !query.data) {
    return (
      <section className="rounded-xl border border-line bg-surface p-5 shadow-2xs space-y-3" aria-busy="true">
        <div className="skeleton h-5 w-52 rounded" />
        <div className="skeleton h-40 rounded" />
      </section>
    )
  }

  const data = query.data
  if (!data) {
    return (
      <section className="rounded-xl border border-line bg-surface p-6 shadow-2xs">
        <EmptyState
          icon="shield"
          title={t('dashboard.reputationHistory.openShopTitle')}
          description={t('dashboard.reputationHistory.openShopDesc')}
          action={
            <Button asChild size="sm">
              <Link to={ROUTES.sellerRegister}>{t('dashboard.reputationHistory.openShopBtn')}</Link>
            </Button>
          }
        />
      </section>
    )
  }

  return (
    <section className="rounded-xl border border-line bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
        <div>
          <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.reputationHistory.title')}</h2>
          <p className="m-0 mt-0.5 text-xs text-muted">{t('dashboard.reputationHistory.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2.5 py-1 text-xs font-semibold text-ink tabular-nums">
            <Icon name="shield" className="text-[14px] text-action" />
            {t('dashboard.reputationHistory.currentScore', { score: data.currentReputationScore })}
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium tabular-nums',
              data.isAuctionEligible
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/10 text-amber-800 dark:text-amber-300',
            )}
          >
            <Icon name={data.isAuctionEligible ? 'check_circle' : 'info'} className="text-[14px]" />
            {data.isAuctionEligible
              ? t('dashboard.reputationHistory.auctionEligible', { threshold: data.auctionEligibilityThreshold })
              : t('dashboard.reputationHistory.auctionBlocked', { threshold: data.auctionEligibilityThreshold })}
          </span>
          <Link
            to={ROUTES.sellerShop}
            className="inline-flex items-center gap-1 text-xs font-semibold text-action hover:underline"
          >
            {t('dashboard.reputationHistory.viewShopProfile')}
            <Icon name="arrow_forward" className="text-[14px]" />
          </Link>
        </div>
      </div>

      {data.history.length === 0 ? (
        <EmptyState
          icon="history"
          title={t('dashboard.reputationHistory.emptyTitle')}
          description={t('dashboard.reputationHistory.emptyDesc')}
        />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-4">{t('dashboard.reputationHistory.colDate')}</th>
                  <th className="py-2.5 pr-4">{t('dashboard.reputationHistory.colReason')}</th>
                  <th className="py-2.5 pr-4 text-right">{t('dashboard.reputationHistory.colTransition')}</th>
                  <th className="py-2.5 text-right">{t('dashboard.reputationHistory.colDelta')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.history.map((item) => {
                  const tone = reputationDeltaTone(item.delta)
                  const reasonText = t(reputationSourceLabelKey(item.sourceType, item.delta))
                  return (
                    <tr key={item.id} className="hover:bg-canvas/50">
                      <td className="py-3 pr-4 text-xs text-muted whitespace-nowrap tabular-nums">
                        {formatDateTime(item.createdAt)}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-ink">{reasonText}</span>
                          {item.orderId && (
                            <Link
                              to={ROUTES.sellerOrder(item.orderId)}
                              className="rounded bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-action hover:underline"
                            >
                              {t('dashboard.reputationHistory.viewOrder', { id: item.orderId.slice(0, 8) })}
                            </Link>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-right text-xs font-medium text-ink whitespace-nowrap tabular-nums">
                        {item.oldScore} → {item.newScore}
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center rounded px-2 py-0.5 text-xs font-bold tabular-nums',
                            tone === 'positive'
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : tone === 'negative'
                                ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                                : 'bg-canvas text-muted',
                          )}
                        >
                          {formatReputationDelta(item.delta)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {data.meta.totalPages > 1 && (
            <Pagination meta={data.meta} onPageChange={setPage} className="justify-center pt-1" />
          )}
        </>
      )}
    </section>
  )
}
