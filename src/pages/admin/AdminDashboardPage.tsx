import { Link } from 'react-router'
import { adminApi } from '@/api'
import UserStatusBadge from '@/components/admin/UserStatusBadge'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { ROLE_LABELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { Role, UserStatus } from '@/types'
import { formatMoney } from '@/utils/format'

const ORDER_STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  DELIVERED: { label: 'Delivered', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  COMPLETED: { label: 'Completed', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  PAID: { label: 'Paid', className: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' },
  SHIPPED: { label: 'Shipped', className: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
  PROCESSING: { label: 'Processing', className: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
  PENDING_PAYMENT: { label: 'Pending Payment', className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  CANCELLED: { label: 'Cancelled', className: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' },
  FAILED: { label: 'Failed', className: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300' },
}

const PRODUCT_STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  ACTIVE: { label: 'Active', className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  DRAFT: { label: 'Draft', className: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300' },
  HIDDEN: { label: 'Hidden', className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  OUT_OF_STOCK: { label: 'Out of Stock', className: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300' },
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(-2)
    .join('')
    .toUpperCase()

export default function AdminDashboardPage() {
  const query = useAsync(() => adminApi.getDashboardStats(), [])
  const stats = query.data

  if (query.error) {
    return (
      <div className="flex flex-col gap-4">
        <header>
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 text-2xl font-semibold">Dashboard</h1>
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
          <div className="skeleton h-9 w-28 rounded-lg" />
        </header>

        {/* KPI Skeletons */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-32 rounded-xl" />
          ))}
        </div>

        {/* Middle row skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="skeleton h-64 rounded-xl lg:col-span-2" />
          <div className="skeleton h-64 rounded-xl" />
        </div>

        {/* Bottom tables skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="skeleton h-80 rounded-xl" />
          <div className="skeleton h-80 rounded-xl" />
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
          <p className="m-0 text-xs font-medium text-muted uppercase tracking-wider">Admin console</p>
          <h1 className="m-0 text-2xl sm:text-3xl font-bold tracking-tight text-ink">Dashboard Overview</h1>
        </div>

        <div className="flex items-center gap-3">
          {/* System status pill */}
          <div className="hidden sm:inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span>Database: <strong className="text-ink font-semibold">{systemHealth.database}</strong></span>
            <span>·</span>
            <span>Uptime: <strong className="text-ink font-semibold">{formatUptime(systemHealth.serverUptime)}</strong></span>
          </div>

          <Button
            variant="secondary"
            size="sm"
            disabled={query.loading}
            onClick={() => query.reload()}
            className="gap-1.5"
            aria-label="Refresh dashboard metrics"
          >
            <Icon name="refresh" className={cn('text-[16px]', query.loading && 'animate-spin')} />
            <span>{query.loading ? 'Updating…' : 'Refresh'}</span>
          </Button>
        </div>
      </header>

      {/* 6 Hero KPI Cards (STORY-ADM-01, S3) */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {/* KPI 1: Gross Revenue */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Total Revenue</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-brand/10 text-brand">
              <Icon name="payments" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.totalRevenue || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="check_circle" className="text-[14px] text-emerald-600" />
              <span>{overview.successfulOrders} successful orders</span>
            </p>
          </div>
        </div>

        {/* KPI 2: Refunded Amount (S3) */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Refunded</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
              <Icon name="assignment_return" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.refundedAmount || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="check_circle" className="text-[14px] text-rose-500" />
              <span>{overview.refundedOrders ?? 0} refunded orders</span>
            </p>
          </div>
        </div>

        {/* KPI 3: Pending Refunds (S3) */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Pending Refunds</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
              <Icon name="pending_actions" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {formatMoney(Number(overview.pendingRefundAmount || 0))}
            </p>
            <p className="mt-1.5 text-xs text-muted flex items-center gap-1">
              <Icon name="hourglass_top" className="text-[14px] text-amber-600" />
              <span>Awaiting processing</span>
            </p>
          </div>
        </div>

        {/* KPI 4: Total Orders */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Orders Processed</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600">
              <Icon name="receipt_long" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <p className="m-0 text-2xl font-bold tracking-tight text-ink">
              {overview.totalOrders.toLocaleString('en-US')}
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
              <span className="rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 font-medium">
                {overview.successfulOrders} Success
              </span>
              <span className="rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.5 font-medium">
                {overview.pendingOrders} Pending
              </span>
              {overview.cancelledOrders > 0 && (
                <span className="rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 px-1.5 py-0.5 font-medium">
                  {overview.cancelledOrders} Cancelled
                </span>
              )}
            </div>
          </div>
        </div>

        {/* KPI 5: Total & Active Users */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Active Users</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
              <Icon name="person" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-baseline gap-2">
              <p className="m-0 text-2xl font-bold tracking-tight text-ink">
                {overview.activeUsers.toLocaleString('en-US')}
              </p>
              <span className="text-xs text-muted">/ {overview.totalUsers} total</span>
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
                {overview.suspendedUsers > 0 ? `${overview.suspendedUsers} accounts suspended` : 'All accounts in good standing'}
              </p>
            </div>
          </div>
        </div>

        {/* KPI 4: Payment Breakdown (COD vs trả trực tuyến) */}
        <div className="relative overflow-hidden rounded-xl border border-line bg-surface p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">Payment Share</span>
            <div className="flex size-9 items-center justify-center rounded-lg bg-purple-500/10 text-purple-600">
              <Icon name="credit_card" className="text-[20px]" />
            </div>
          </div>
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-full bg-emerald-500" />
                COD: {codPct}% ({codStats.count})
              </span>
              <span className="flex items-center gap-1.5 text-purple-600">
                <span className="size-2 rounded-full bg-purple-500" />
                Online: {onlinePct}% ({onlineStats.count})
              </span>
            </div>

            {/* Split Progress Bar */}
            <div className="mt-2 flex h-2 w-full rounded-full overflow-hidden bg-line">
              <div style={{ width: `${codPct}%` }} className="bg-emerald-500" title={`COD: ${codPct}%`} />
              <div style={{ width: `${onlinePct}%` }} className="bg-purple-500" title={`Online: ${onlinePct}%`} />
            </div>

            <p className="mt-2 text-[11px] text-muted truncate">
              COD: {formatMoney(Number(codStats.totalAmount || 0))} · Online: {formatMoney(Number(onlineStats.totalAmount || 0))}
            </p>
          </div>
        </div>
      </section>

      {/* Middle Section: Catalog Status & Top Categories */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Category Breakdown (2 Cols) */}
        <div className="rounded-xl border border-line bg-surface p-5 shadow-2xs lg:col-span-2">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">Top Categories by Product Count</h2>
              <p className="m-0 text-xs text-muted">Distribution across catalog categories</p>
            </div>
            <Link
              to={ROUTES.adminCategories}
              className="inline-flex items-center gap-1 text-xs font-semibold text-action hover:underline"
            >
              Manage categories
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {categoryBreakdown.length === 0 ? (
              <p className="m-0 py-6 text-center text-xs text-muted">No categories populated yet.</p>
            ) : (
              categoryBreakdown.map((cat) => {
                const ratio = Math.round((cat.count / maxCategoryCount) * 100)
                return (
                  <div key={cat.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-ink truncate pr-2">{cat.name}</span>
                      <span className="text-muted shrink-0 font-semibold">{cat.count} products</span>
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
        <div className="flex flex-col justify-between rounded-xl border border-line bg-surface p-5 shadow-2xs">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="m-0 text-base font-semibold text-ink">Catalog & Stock Health</h2>
              <Icon name="inventory_2" className="text-[18px] text-muted" />
            </div>

            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between rounded-lg bg-canvas p-3">
                <span className="text-xs text-muted">Total Products:</span>
                <span className="text-xs font-bold text-ink">
                  {overview.totalProducts} <span className="font-normal text-muted">({overview.activeProducts} active)</span>
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-canvas p-3">
                <span className="text-xs text-muted">Total SKUs:</span>
                <span className="text-xs font-bold text-ink">{overview.totalSkus} items</span>
              </div>

              {/* Stock Alerts */}
              <div className={cn('flex items-center justify-between rounded-lg p-3 transition-colors', overview.lowStockCount > 0 ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300' : 'bg-canvas')}>
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <Icon name="warning" className="text-[16px]" />
                  Low Stock (&le; 5):
                </span>
                <span className="text-xs font-bold">{overview.lowStockCount} SKUs</span>
              </div>

              <div className={cn('flex items-center justify-between rounded-lg p-3 transition-colors', overview.outOfStockCount > 0 ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300' : 'bg-canvas')}>
                <span className="text-xs font-medium flex items-center gap-1.5">
                  <Icon name="error" className="text-[16px]" />
                  Out of Stock:
                </span>
                <span className="text-xs font-bold">{overview.outOfStockCount} SKUs</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-line text-right">
            <Link to={ROUTES.adminUsers} className="text-xs font-semibold text-action hover:underline inline-flex items-center gap-1">
              View user accounts
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>
        </div>
      </section>

      {/* Bottom Section: Recent Orders & Recent Users (2 Columns) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Table 1: Recent Orders (5 đơn mới nhất) */}
        <div className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">Recent Orders</h2>
              <p className="m-0 text-xs text-muted">Latest checkout transactions across all shops</p>
            </div>
            <span className="rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">
              {recentOrders.length} latest
            </span>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-8">
              <EmptyState icon="receipt_long" title="No orders placed yet" description="Orders placed by buyers will appear here in real time." />
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2.5 font-medium">Order #</th>
                    <th className="py-2.5 font-medium">Buyer</th>
                    <th className="py-2.5 font-medium">Payment</th>
                    <th className="py-2.5 font-medium text-right">Total</th>
                    <th className="py-2.5 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {recentOrders.map((ord) => {
                    const statusCfg = ORDER_STATUS_CONFIG[ord.status] ?? { label: ord.status, className: 'bg-stone-100 text-stone-700' }
                    return (
                      <tr key={ord.id} className="hover:bg-canvas/50 transition-colors">
                        <td className="py-2.5 font-mono font-semibold text-ink">
                          {ord.orderNumber}
                          <span className="block font-sans text-[11px] font-normal text-muted">{formatDate(ord.createdAt)}</span>
                        </td>
                        <td className="py-2.5 max-w-[130px] truncate">
                          <span className="font-medium text-ink truncate block">{ord.buyerName || 'Guest User'}</span>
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
        <div className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">Recent Registrations</h2>
              <p className="m-0 text-xs text-muted">Newly signed up accounts and their roles</p>
            </div>
            <Link to={ROUTES.adminUsers} className="text-xs font-semibold text-action hover:underline inline-flex items-center gap-1">
              All users
              <Icon name="arrow_forward" className="text-[14px]" />
            </Link>
          </div>

          {recentUsers.length === 0 ? (
            <div className="py-8">
              <EmptyState icon="person" title="No users registered yet" description="New accounts will show up here." />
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
                            {ROLE_LABELS[r as Role] ?? r}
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
        <section aria-label="Recent Products" className="rounded-xl border border-line bg-surface p-5 shadow-2xs">
          <div className="flex items-center justify-between pb-3 border-b border-line">
            <div>
              <h2 className="m-0 text-base font-semibold text-ink">Recently Created Products</h2>
              <p className="m-0 text-xs text-muted">Latest products cataloged on Nexus</p>
            </div>
            <span className="rounded bg-canvas px-2 py-0.5 text-xs font-semibold text-muted">
              {recentProducts.length} items
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {recentProducts.map((p) => {
              const statusCfg = PRODUCT_STATUS_CONFIG[p.status] ?? { label: p.status, className: 'bg-stone-100 text-stone-700' }
              return (
                <div key={p.id} className="flex flex-col justify-between rounded-lg border border-line bg-canvas/30 p-3">
                  <div>
                    <span className={cn('inline-flex rounded px-1.5 py-0.5 text-[10px] font-bold mb-1.5', statusCfg.className)}>
                      {statusCfg.label}
                    </span>
                    <h3 className="m-0 text-xs font-semibold text-ink line-clamp-2">{p.name}</h3>
                    <p className="mt-1 text-[11px] text-muted">{p.brand || 'No brand'}</p>
                  </div>
                  <p className="mt-2 text-[10px] text-muted border-t border-line/60 pt-1.5">
                    {formatDate(p.createdAt)}
                  </p>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
