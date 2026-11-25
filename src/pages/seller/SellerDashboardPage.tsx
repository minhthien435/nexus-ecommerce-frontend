import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { sellerDashboardApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import SellerReputationHistoryCard from '@/components/seller/SellerReputationHistoryCard'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { SellerDashboardDays } from '@/types'
import { currentIntlLocale, formatMoney } from '@/utils/format'
import {
  buildOrderStatusBreakdown,
  buildRevenueChartPoints,
  formatChartDateLabel,
  formatSkuVariantAttributes,
  isSellerDashboardEmpty,
  type OrderStatusTone,
} from '@/utils/sellerAnalytics'

const STATUS_BAR_CLASS: Record<OrderStatusTone, string> = {
  success: 'bg-emerald-500',
  info: 'bg-action',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  neutral: 'bg-muted',
}

const KNOWN_STATUS_SET = new Set([
  'PENDING_PAYMENT',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'COMPLETED',
  'CANCELLED',
  'REFUND_REQUESTED',
  'REFUNDED',
])

export default function SellerDashboardPage() {
  const { t, i18n } = useTranslation('seller')
  const [days, setDays] = useState<SellerDashboardDays>(7)
  const query = useAsync(() => sellerDashboardApi.getStats(days), [days])
  const stats = query.data
  const locale = i18n.language === 'vi' ? 'vi-VN' : 'en-US'

  const chartSeries = useMemo(
    () => buildRevenueChartPoints(stats?.dailyRevenue ?? [], locale),
    [stats?.dailyRevenue, locale],
  )
  const statusRows = useMemo(
    () => buildOrderStatusBreakdown(stats?.orderStatusCounts ?? {}),
    [stats?.orderStatusCounts],
  )

  const subtitle = stats?.period.startDate && stats.period.endDate
    ? t('dashboard.subtitle', {
        start: formatChartDateLabel(stats.period.startDate, locale).fullDateLabel,
        end: formatChartDateLabel(stats.period.endDate, locale).fullDateLabel,
      })
    : t('dashboard.subtitleDefault')

  const showBarLabel = (index: number, total: number) => {
    if (total <= 10) return true
    return index === 0 || index === total - 1 || index % 5 === 0
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Header + bộ chọn 7 / 30 ngày */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 text-xs text-muted">{t('hubLabel')}</p>
          <h1 className="m-0 text-2xl font-semibold text-ink">{t('dashboard.title')}</h1>
          <p className="m-0 mt-0.5 text-xs text-muted">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label={t('dashboard.rangeAria')}
            className="inline-flex rounded border border-line bg-surface p-0.5"
          >
            {([7, 30] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={days === option}
                onClick={() => setDays(option)}
                className={cn(
                  'cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors',
                  days === option ? 'bg-action text-white' : 'text-muted hover:text-ink',
                )}
              >
                {option === 7 ? t('dashboard.days7') : t('dashboard.days30')}
              </button>
            ))}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={query.loading}
            onClick={() => query.reload()}
            className="gap-1.5"
          >
            <Icon name="refresh" className={cn('text-[16px]', query.loading && 'animate-spin')} />
            <span>{query.loading ? t('dashboard.refreshing') : t('dashboard.refresh')}</span>
          </Button>
        </div>
      </header>

      {query.error ? (
        <SectionError error={query.error} onRetry={query.reload} />
      ) : !stats ? (
        <div className="flex flex-col gap-4" aria-busy="true">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, idx) => (
              <div key={idx} className="skeleton h-28 rounded-xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="skeleton h-64 rounded-xl lg:col-span-2" />
            <div className="skeleton h-64 rounded-xl" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 Thẻ KPI */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {t('dashboard.kpis.netRevenue')}
                </span>
                <div className="flex size-9 items-center justify-center rounded-lg bg-action/10 text-action">
                  <Icon name="payments" className="text-[20px]" />
                </div>
              </div>
              <p className="m-0 mt-3 text-2xl font-bold text-price tabular-nums">
                {formatMoney(stats.summary.netRevenue)}
              </p>
              <p className="m-0 mt-1.5 text-xs text-muted tabular-nums">
                {t('dashboard.kpis.grossShort', { gross: formatMoney(stats.summary.grossRevenue) })} ·{' '}
                {t('dashboard.kpis.refundedShort', { refunded: formatMoney(stats.summary.refundedAmount) })}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {t('dashboard.kpis.totalOrders')}
                </span>
                <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
                  <Icon name="receipt_long" className="text-[20px]" />
                </div>
              </div>
              <p className="m-0 mt-3 text-2xl font-bold text-ink tabular-nums">
                {stats.summary.totalOrders.toLocaleString(currentIntlLocale())}
              </p>
              <p className="m-0 mt-1.5 text-xs text-muted tabular-nums">
                {t('dashboard.kpis.ordersSummary', {
                  success: stats.summary.successfulOrders,
                  cancelled: stats.summary.cancelledOrders,
                })}
              </p>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {t('dashboard.kpis.flashDealSold')}
                </span>
                <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                  <Icon name="bolt" className="text-[20px]" />
                </div>
              </div>
              <p className="m-0 mt-3 text-2xl font-bold text-ink tabular-nums">
                {t('dashboard.kpis.unitsCount', { count: stats.summary.flashDealSoldUnits })}
              </p>
              <Link
                to={ROUTES.sellerFlashDeals}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-action hover:underline"
              >
                {t('dashboard.kpis.manageFlashDeals')}
                <Icon name="arrow_forward" className="text-[14px]" />
              </Link>
            </div>

            <div className="rounded-xl border border-line bg-surface p-4 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">
                  {t('dashboard.kpis.successfulAuctions')}
                </span>
                <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                  <Icon name="gavel" className="text-[20px]" />
                </div>
              </div>
              <p className="m-0 mt-3 text-2xl font-bold text-ink tabular-nums">
                {t('dashboard.kpis.sessionsCount', { count: stats.summary.successfulAuctionSessions })}
              </p>
              <Link
                to={ROUTES.sellerAuctions}
                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-action hover:underline"
              >
                {t('dashboard.kpis.manageAuctions')}
                <Icon name="arrow_forward" className="text-[14px]" />
              </Link>
            </div>
          </section>

          {/* Trạng thái rỗng cho shop mới (chưa có đơn) */}
          {isSellerDashboardEmpty(stats) && (
            <section className="rounded-xl border border-line bg-surface p-6 shadow-2xs">
              <EmptyState
                icon="storefront"
                title={t('dashboard.emptyPeriod.title')}
                description={t('dashboard.emptyPeriod.desc')}
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button asChild size="sm">
                      <Link to={ROUTES.sellerProductNew}>{t('dashboard.emptyPeriod.addProduct')}</Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <Link to={ROUTES.sellerOrders}>{t('dashboard.emptyPeriod.viewOrders')}</Link>
                    </Button>
                  </div>
                }
              />
            </section>
          )}

          {/* Biểu đồ doanh thu theo ngày + số đơn theo trạng thái */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface p-5 shadow-2xs lg:col-span-2 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
                <div>
                  <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.chart.title')}</h2>
                  <p className="m-0 text-xs text-muted">{t('dashboard.chart.subtitle', { days })}</p>
                </div>
                <span className="rounded bg-canvas px-2.5 py-1 text-xs font-semibold text-ink tabular-nums">
                  {t('dashboard.chart.totalOrdersInChart', { count: stats.summary.successfulOrders })}
                </span>
              </div>

              {!chartSeries.hasRevenue ? (
                <div className="flex min-h-48 items-center justify-center rounded border border-dashed border-line bg-canvas/50 p-6 text-center text-xs text-muted">
                  {t('dashboard.chart.empty')}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex h-48 items-end gap-1 sm:gap-1.5 border-b border-line pb-2">
                    {chartSeries.points.map((point) => {
                      const ordersWord = t('dashboard.chart.ordersWord', { count: point.orderCount })
                      const tooltip = t('dashboard.chart.barTooltip', {
                        date: point.fullDateLabel,
                        revenue: formatMoney(point.revenue),
                        orders: ordersWord,
                      })
                      return (
                        <div
                          key={point.date}
                          title={tooltip}
                          aria-label={tooltip}
                          className="group flex h-full flex-1 flex-col items-center justify-end gap-1 min-w-0"
                        >
                          <div className="flex w-full flex-1 items-end justify-center">
                            <div
                              style={{ height: `${point.heightPercent}%` }}
                              className={cn(
                                'w-full max-w-8 rounded-t transition-colors',
                                point.revenue > 0
                                  ? 'bg-action/85 group-hover:bg-action'
                                  : 'bg-line/50',
                              )}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    {chartSeries.points.map((point, idx) => (
                      <div key={point.date} className="flex-1 text-center min-w-0">
                        <span className="block truncate text-[10px] text-muted tabular-nums">
                          {showBarLabel(idx, chartSeries.points.length) ? point.shortLabel : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-line bg-surface p-5 shadow-2xs flex flex-col gap-4">
              <div className="border-b border-line pb-3">
                <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.statusBreakdown.title')}</h2>
                <p className="m-0 text-xs text-muted">{t('dashboard.statusBreakdown.subtitle')}</p>
              </div>

              {statusRows.length === 0 ? (
                <div className="flex flex-1 items-center justify-center rounded border border-dashed border-line bg-canvas/50 p-6 text-center text-xs text-muted">
                  {t('dashboard.statusBreakdown.empty')}
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {statusRows.map((row) => {
                    const label = KNOWN_STATUS_SET.has(row.status)
                      ? t(`dashboard.statusBreakdown.statuses.${row.status}` as 'dashboard.statusBreakdown.statuses.PAID')
                      : row.status
                    return (
                      <div key={row.status} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-ink truncate">{label}</span>
                          <span className="font-semibold text-muted shrink-0 tabular-nums">
                            {t('dashboard.statusBreakdown.countAndPct', { count: row.count, pct: row.percent })}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-line">
                          <div
                            style={{ width: `${row.percent}%` }}
                            className={cn('h-full rounded-full', STATUS_BAR_CLASS[row.tone])}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Top 5 SKU bán chạy */}
          <section className="rounded-xl border border-line bg-surface p-5 shadow-2xs space-y-4">
            <div className="border-b border-line pb-3">
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.topSkus.title')}</h2>
              <p className="m-0 mt-0.5 text-xs text-muted">{t('dashboard.topSkus.subtitle')}</p>
            </div>

            {stats.topSkus.length === 0 ? (
              <p className="m-0 py-6 text-center text-xs text-muted">{t('dashboard.topSkus.empty')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs font-semibold text-muted">
                      <th className="w-10 py-2.5 pr-3">{t('dashboard.topSkus.colRank')}</th>
                      <th className="py-2.5 pr-4">{t('dashboard.topSkus.colProduct')}</th>
                      <th className="py-2.5 pr-4 text-right">{t('dashboard.topSkus.colUnits')}</th>
                      <th className="py-2.5 text-right">{t('dashboard.topSkus.colRevenue')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {stats.topSkus.map((sku, idx) => {
                      const variantText = formatSkuVariantAttributes(sku.skuAttributes)
                      return (
                        <tr key={sku.skuId} className="hover:bg-canvas/50">
                          <td className="py-3 pr-3 text-xs font-bold text-muted tabular-nums">{idx + 1}</td>
                          <td className="py-3 pr-4">
                            <Link
                              to={ROUTES.sellerProductEdit(sku.productId)}
                              className="font-medium text-ink hover:text-action hover:underline"
                            >
                              {sku.productName}
                            </Link>
                            {variantText && <p className="m-0 mt-0.5 text-xs text-muted">{variantText}</p>}
                          </td>
                          <td className="py-3 pr-4 text-right font-semibold text-ink tabular-nums">
                            {sku.unitsSold.toLocaleString(locale)}
                          </td>
                          <td className="py-3 text-right font-bold text-price tabular-nums">
                            {formatMoney(sku.revenue)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Bảng lịch sử cộng / trừ điểm uy tín */}
      <SellerReputationHistoryCard />
    </div>
  )
}
