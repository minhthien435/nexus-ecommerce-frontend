import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { adminApi } from '@/api'
import UserStatusBadge from '@/components/admin/UserStatusBadge'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { UserStatus } from '@/types'
import { categoryNameById } from '@/utils/category'
import { currentIntlLocale, formatMoney } from '@/utils/format'
import { timeAgo } from '@/utils/notifications'

// Nhãn: admin.json dashboard.orderStatus.* / dashboard.productStatus.*; mã lạ thì hiện nguyên mã
const ORDER_STATUS_CLASS: Record<string, string> = {
  DELIVERED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  COMPLETED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  PAID: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  SHIPPED: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300',
  PROCESSING: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300',
  PENDING_PAYMENT: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  CANCELLED: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
  FAILED: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300',
}

const PRODUCT_STATUS_CLASS: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  DRAFT: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  HIDDEN: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  OUT_OF_STOCK: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300',
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString(currentIntlLocale(), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatUptime(seconds: number, t: TFunction<'admin'>): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return t('dashboard.uptimeDh', { d, h })
  if (h > 0) return t('dashboard.uptimeHm', { h, m })
  return t('dashboard.uptimeM', { m })
}

const fmt = (n: number) => n.toLocaleString(currentIntlLocale())

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()

export default function AdminDashboardPage() {
  const { t, i18n } = useTranslation('admin')
  const query = useAsync(() => adminApi.getDashboardStats(), [])
  const categoryTreeQuery = useAsync(() => adminApi.getCategoryTree(), [])
  const stats = query.data

  if (query.error) {
    return (
      <div className="flex flex-col gap-4">
        <header>
          <p className="m-0 text-xs text-muted">{t('console')}</p>
          <h1 className="m-0 text-2xl font-semibold">{t('dashboard.title')}</h1>
        </header>
        <SectionError error={query.error} onRetry={query.reload} />
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="flex flex-col gap-6" aria-busy="true">
        <header className="flex items-center justify-between">
          <div className="space-y-1">
            <div className="skeleton h-4 w-24" />
            <div className="skeleton h-8 w-48" />
          </div>
          <div className="skeleton h-9 w-28 rounded" />
        </header>

        {/* KPI Skeletons */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-32 rounded" />
          ))}
        </div>

        {/* Middle row skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="skeleton h-64 rounded lg:col-span-2" />
          <div className="skeleton h-64 rounded" />
        </div>

        {/* Bottom tables skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="skeleton h-80 rounded" />
          <div className="skeleton h-80 rounded" />
        </div>
      </div>
    )
  }

  const { overview, paymentBreakdown, categoryBreakdown, recentOrders, recentUsers, recentProducts, systemHealth } = stats

  // Payment Breakdown metrics
  const codStats = paymentBreakdown.find((p) => p.method?.toUpperCase() === 'COD') || { count: 0, totalAmount: '0' }
  // Trả trực tuyến = mọi cách không phải COD (PAYOS, và STRIPE của các đơn đặt trước khi đổi sang PayOS)
  const onlineRows = paymentBreakdown.filter((p) => p.method?.toUpperCase() !== 'COD')
  const onlineStats = {
    count: onlineRows.reduce((sum, p) => sum + (p.count || 0), 0),
    totalAmount: String(onlineRows.reduce((sum, p) => sum + Number(p.totalAmount || 0), 0)),
  }
  const totalPaymentCount = (codStats.count || 0) + onlineStats.count
  const codPct = totalPaymentCount > 0 ? Math.round(((codStats.count || 0) / totalPaymentCount) * 100) : 50
  const onlinePct = totalPaymentCount > 0 ? 100 - codPct : 50

  // Category breakdown top
  const maxCategoryCount = Math.max(...categoryBreakdown.map((c) => c.count), 1)

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-medium text-muted uppercase tracking-wider">{t('console')}</p>
          <h1 className="m-0 text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t('dashboard.overviewTitle')}</h1>
        </div>

        <div className="flex items-center gap-3">
          {/* System status pill */}
          <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>{t('dashboard.database')} <strong className="text-ink font-semibold">{systemHealth.database}</strong></span>
            <span>·</span>
            <span>{t('dashboard.uptime')} <strong className="text-ink font-semibold">{formatUptime(systemHealth.serverUptime, t)}</strong></span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={query.loading}
            onClick={() => query.reload()}
            className="gap-1.5"
            aria-label={t('dashboard.refreshAria')}
          >
            <Icon name="refresh" className={cn('text-[16px]', query.loading && 'animate-spin')} />
            <span>{query.loading ? t('dashboard.updating') : t('dashboard.refresh')}</span>
          </Button>
        </div>
      </header>

      {/* 6 Hero KPI Cards (STORY-ADM-01, S3) */}
      <section aria-label={t('dashboard.kpiAria')} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* KPI 1: Gross Revenue */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.totalRevenue')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-brand/10 text-brand">
              <Icon name="payments" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.totalRevenue || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="check_circle" className="text-[14px] text-emerald-600" />
              <span>{t('dashboard.successfulOrders', { count: overview.successfulOrders })}</span>
            </p>
          </div>
        </div>

        {/* KPI 2: Refunded Amount (S3) */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.refunded')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-rose-500/10 text-rose-600">
              <Icon name="assignment_return" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.refundedAmount || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="check_circle" className="text-[14px] text-rose-500" />
              <span>{t('dashboard.refundedOrders', { count: overview.refundedOrders ?? 0 })}</span>
            </p>
          </div>
        </div>

        {/* KPI 3: Pending Refunds (S3) */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.pendingRefunds')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-amber-500/10 text-amber-600">
              <Icon name="pending_actions" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.pendingRefundAmount || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="hourglass_top" className="text-[14px] text-amber-600" />
              <span>{t('dashboard.awaiting')}</span>
            </p>
          </div>
        </div>

        {/* KPI 4: Total Orders */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.ordersProcessed')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-blue-500/10 text-blue-600">
              <Icon name="receipt_long" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {fmt(overview.totalOrders)}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <span className="rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 font-medium">
                {t('dashboard.success', { count: overview.successfulOrders })}
              </span>
              <span className="rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.5 font-medium">
                {t('dashboard.pending', { count: overview.pendingOrders })}
              </span>
              {overview.cancelledOrders > 0 && (
                <span className="rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 px-1.5 py-0.5 font-medium">
                  {t('dashboard.cancelled', { count: overview.cancelledOrders })}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 5: Total & Active Users */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.activeUsers')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-emerald-500/10 text-emerald-600">
              <Icon name="person" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <p className="m-0 text-2xl font-bold tracking-tight text-ink">
                {fmt(overview.activeUsers)}
              </p>
              <span className="text-xs text-muted">{t('dashboard.totalUsers', { count: overview.totalUsers })}</span>
            </div>
            {/* Active percentage bar */}
            <div className="mt-2.5 flex flex-col gap-1">
              <div className="h-1.5 w-full rounded-full bg-line overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((overview.activeUsers / (overview.totalUsers || 1)) * 100))}%` }}
                />
              </div>
              <p className="m-0 text-[11px] text-muted">
                {overview.suspendedUsers > 0 ? t('dashboard.suspended', { count: overview.suspendedUsers }) : t('dashboard.allGood')}
              </p>
            </div>
          </div>
        </div>

        {/* KPI 4: Payment Breakdown (COD vs trả trực tuyến) */}
        <div className="relative overflow-hidden rounded border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">{t('dashboard.paymentShare')}</span>
            <div className="flex size-9 items-center justify-center rounded bg-purple-500/10 text-purple-600">
              <Icon name="credit_card" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                {t('dashboard.cod')}: {codPct}% ({codStats.count})
              </span>
              <span className="flex items-center gap-1.5 text-purple-600">
                <span className="size-2 rounded-full bg-purple-500" />
                {t('dashboard.online')}: {onlinePct}% ({onlineStats.count})
              </span>
            </div>

            {/* Split Progress Bar */}
            <div className="mt-2 flex h-2 w-full rounded-full overflow-hidden bg-line">
              <div style={{ width: `${codPct}%` }} className="bg-emerald-500" title={`${t('dashboard.cod')}: ${codPct}%`} />
              <div style={{ width: `${onlinePct}%` }} className="bg-purple-500" title={`${t('dashboard.online')}: ${onlinePct}%`} />
            </div>

            <p className="mt-2 text-[11px] text-muted truncate">
              {t('dashboard.cod')}: {formatMoney(Number(codStats.totalAmount || 0))} · {t('dashboard.online')}: {formatMoney(Number(onlineStats.totalAmount || 0))}
            </p>
          </div>
        </div>
      </section>

      {/* Middle Section: Catalog Status & Top Categories */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Category Breakdown (2 Cols) */}
        <div className="rounded border border-line bg-surface p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.topCategories')}</h2>
              <p className="m-0 text-xs text-muted">{t('dashboard.topCategoriesDesc')}</p>
            </div>
            <Link
              to={ROUTES.adminCategories}
              className="inline-flex items-center gap-1 text-xs font-semibold text-action hover:underline"
            >
              {t('dashboard.manageCategories')}
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {categoryBreakdown.length === 0 ? (
              <p className="m-0 py-6 text-center text-xs text-muted">{t('dashboard.noCategories')}</p>
            ) : (
              categoryBreakdown.map((cat) => {
                const ratio = Math.round((cat.count / maxCategoryCount) * 100)
                return (
                  <div key={cat.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink truncate pr-2">
                        {categoryNameById(categoryTreeQuery.data ?? [], cat.id, i18n.language, cat.name)}
                      </span>
                      <span className="text-muted shrink-0 font-semibold">{t('dashboard.products', { count: cat.count })}</span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-line overflow-hidden">
                      <div
                        className="h-full bg-brand rounded-full transition-all duration-500"
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Catalog & Inventory Health (1 Col) */}
        <div className="flex flex-col justify-between rounded border border-line bg-surface p-5 shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.catalogHealth')}</h2>
              <Icon name="inventory_2" className="text-[18px] text-muted" />
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between rounded bg-canvas p-3">
                <span className="text-xs text-muted">{t('dashboard.totalProducts')}</span>
                <span className="text-xs font-bold text-ink">
                  {overview.totalProducts} <span className="font-normal text-muted">{t('dashboard.activeProducts', { count: overview.activeProducts })}</span>
                </span>
              </div>

              <div className="flex items-center justify-between rounded bg-canvas p-3">
                <span className="text-xs text-muted">{t('dashboard.totalSkus')}</span>
                <span className="text-xs font-bold text-ink">{t('dashboard.items', { count: overview.totalSkus })}</span>
              </div>

              {/* Stock Alerts */}
              <div className={cn('flex items-center justify-between rounded p-3 transition-colors', overview.lowStockCount > 0 ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-canvas')}>
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <Icon name="warning" className="text-[16px]" />
                  {t('dashboard.lowStock')}
                </span>
                <span className="text-xs font-bold">{t('dashboard.skus', { count: overview.lowStockCount })}</span>
              </div>

              <div className={cn('flex items-center justify-between rounded p-3 transition-colors', overview.outOfStockCount > 0 ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-canvas')}>
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <Icon name="error" className="text-[16px]" />
                  {t('dashboard.outOfStock')}
                </span>
                <span className="text-xs font-bold">{t('dashboard.skus', { count: overview.outOfStockCount })}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-line text-right">
            <Link to={ROUTES.adminUsers} className="text-xs font-semibold text-action hover:underline inline-flex items-center gap-1">
              {t('dashboard.viewUsers')}
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Section: Recent Orders & Recent Users (2 Columns) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Table 1: Recent Orders (5 đơn mới nhất) */}
        <div className="flex flex-col rounded border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.recentOrders')}</h2>
              <p className="m-0 text-xs text-muted">{t('dashboard.recentOrdersDesc')}</p>
            </div>
            <span className="rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">
              {t('dashboard.latest', { count: recentOrders.length })}
            </span>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-8">
              <EmptyState icon="receipt_long" title={t('dashboard.noOrders')} description={t('dashboard.noOrdersDesc')} />
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2.5 font-medium">{t('dashboard.colOrder')}</th>
                    <th className="py-2.5 font-medium">{t('dashboard.colBuyer')}</th>
                    <th className="py-2.5 font-medium">{t('dashboard.colPayment')}</th>
                    <th className="py-2.5 font-medium text-right">{t('dashboard.colTotal')}</th>
                    <th className="py-2.5 font-medium text-right">{t('dashboard.colStatus')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {recentOrders.map((ord) => {
                    const statusCfg = {
                      label: ord.status in ORDER_STATUS_CLASS ? t(`dashboard.orderStatus.${ord.status}` as 'dashboard.orderStatus.PAID') : ord.status,
                      className: ORDER_STATUS_CLASS[ord.status] ?? 'bg-stone-100 text-stone-700',
                    }
                    return (
                      <tr key={ord.id} className="hover:bg-canvas/50 transition-colors">
                        <td className="py-2.5 font-mono font-semibold text-ink">
                          {ord.orderNumber}
                          <span className="block font-sans text-[11px] font-normal text-muted">{formatDate(ord.createdAt)}</span>
                        </td>
                        <td className="py-2.5 max-w-[130px] truncate">
                          <span className="font-medium text-ink truncate block">{ord.buyerName || t('dashboard.guest')}</span>
                          <span className="text-[11px] text-muted truncate block">{ord.buyerEmail || '—'}</span>
                        </td>
                        <td className="py-2.5">
                          <span className={cn('inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold uppercase', ord.paymentMethod !== 'COD' ? 'bg-purple-100 text-purple-700' : 'bg-emerald-100 text-emerald-700')}>
                            {ord.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-semibold text-ink">
                          {formatMoney(Number(ord.total || 0))}
                        </td>
                        <td className="py-2.5 text-right">
                          <span className={cn('inline-flex rounded px-2 py-0.5 text-[11px] font-bold whitespace-nowrap', statusCfg.className)}>
                            {statusCfg.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Table 2: Recent Users (5 người dùng mới nhất) */}
        <div className="flex flex-col rounded border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.recentUsers')}</h2>
              <p className="m-0 text-xs text-muted">{t('dashboard.recentUsersDesc')}</p>
            </div>
            <Link to={ROUTES.adminUsers} className="text-xs font-semibold text-action hover:underline inline-flex items-center gap-1">
              {t('dashboard.allUsers')}
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <div className="py-8">
              <EmptyState icon="person" title={t('dashboard.noUsers')} description={t('dashboard.noUsersDesc')} />
            </div>
          ) : (
            <div className="mt-3 flex flex-col divide-y divide-line/60">
              {recentUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-2.5 hover:bg-canvas/40 transition-colors px-1 rounded">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand/10 text-xs font-bold text-brand">
                      {initialsOf(u.fullName || u.email)}
                    </div>
                    <div className="min-w-0">
                      <p className="m-0 text-xs font-semibold text-ink truncate">{u.fullName}</p>
                      <p className="m-0 text-[11px] text-muted truncate">{u.email}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {u.roles?.map((r) => (
                          <span key={r} className="rounded bg-canvas px-1.5 py-0.2 text-[10px] font-medium text-muted">
                            {t(`roles.${r}` as 'roles.BUYER', { defaultValue: r })}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <UserStatusBadge status={u.status as UserStatus} />
                    <span className="text-[10px] text-muted">{formatDate(u.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Recent Products (5 sản phẩm mới) */}
      {recentProducts && recentProducts.length > 0 && (
        <section aria-label={t('dashboard.recentProductsAria')} className="rounded border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">{t('dashboard.recentProducts')}</h2>
              <p className="m-0 text-xs text-muted">{t('dashboard.recentProductsDesc')}</p>
            </div>
            <span className="rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">
              {t('dashboard.productsCount', { count: recentProducts.length })}
            </span>
          </div>

          {/* Điện thoại 2 thẻ / hàng; thẻ tự cao theo nội dung, không ép ngày xuống đáy */}
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {recentProducts.map((p) => {
              const statusCfg = {
                label: p.status in PRODUCT_STATUS_CLASS ? t(`dashboard.productStatus.${p.status}` as 'dashboard.productStatus.ACTIVE') : p.status,
                className: PRODUCT_STATUS_CLASS[p.status] ?? 'bg-stone-100 text-stone-700',
              }
              // Chỉ sản phẩm đang bán mới có trang công khai để mở; ảnh chính lỗi / chưa có thì ảnh mặc định
              const href = p.status === 'ACTIVE' && p.slug ? ROUTES.product(p.slug) : null
              const body = (
                <>
                  {/* Ảnh rộng hết thẻ để tên sản phẩm có trọn chiều ngang (thẻ hẹp ở điện thoại / 5 cột) */}
                  <img
                    src={p.imageUrl || FALLBACK_PRODUCT_IMAGE}
                    alt=""
                    loading="lazy"
                    className="aspect-[4/3] w-full rounded border border-line bg-white object-cover"
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                    }}
                  />
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <span className={cn('inline-flex shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold', statusCfg.className)}>
                      {statusCfg.label}
                    </span>
                    {/* Thời gian tương đối dễ so sánh; rê chuột xem ngày giờ đầy đủ */}
                    <time dateTime={p.createdAt} title={formatDate(p.createdAt)} className="truncate text-[11px] text-muted">
                      {timeAgo(p.createdAt)}
                    </time>
                  </div>
                  <h3 className={cn('m-0 line-clamp-2 text-[13px] font-semibold text-ink', href && 'group-hover:text-action')} title={p.name}>
                    {p.name}
                  </h3>
                  <p className="m-0 truncate text-[11px] text-muted" title={p.shopName ?? undefined}>
                    {p.brand || t('dashboard.noBrand')}
                    {p.shopName && ` · ${p.shopName}`}
                  </p>
                </>
              )
              const cardClass = 'group flex min-w-0 flex-col gap-1 rounded border border-line bg-canvas/30 p-3'
              return href ? (
                <Link key={p.id} to={href} className={cn(cardClass, 'transition-colors hover:border-action')}>
                  {body}
                </Link>
              ) : (
                <div key={p.id} className={cardClass}>
                  {body}
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
