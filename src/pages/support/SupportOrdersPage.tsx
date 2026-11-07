import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { supportApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { ORDER_STATUS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { OrderStatus, SupportOrderQuery } from '@/types'
import { formatMoney } from '@/utils/format'

const LIMIT = 20
const STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[]
const dateTime = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

// /support/orders (FE-03, demo 09/11): đơn của toàn sàn cho nhân viên hỗ trợ. GET /commerce/support/orders (BE Khoa):
// ô tìm theo mã đơn / SĐT người nhận / mã vận đơn (q), email người mua, trạng thái, khoảng ngày; mới nhất trước.
// Bộ lọc nằm trên URL. Bấm 1 đơn → /support/orders/<mã đơn> (không để lộ id), id truyền qua state.
export default function SupportOrdersPage() {
  const [params, setParams] = useSearchParams()
  const [showMore, setShowMore] = useState(Boolean(params.get('email') || params.get('from') || params.get('to')))

  const query: SupportOrderQuery = {
    q: params.get('q') || undefined,
    buyerEmail: params.get('email') || undefined,
    status: (params.get('status') as OrderStatus) || undefined,
    fromDate: params.get('from') || undefined,
    toDate: params.get('to') || undefined,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }
  const result = useAsync(() => supportApi.listOrders(query), [JSON.stringify(query)])
  const hasFilters = Boolean(query.q || query.buyerEmail || query.status || query.fromDate || query.toDate)

  const update = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!('page' in patch)) next.delete('page')
      return next
    })

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '').trim() || undefined
    update({ q: text('q'), email: text('email') })
  }

  const clear = () => setParams(new URLSearchParams())
  const data = result.data
  const items = data?.items ?? []

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">Support desk</p>
          <h1 className="m-0 text-2xl font-semibold">Orders</h1>
          <p className="m-0 mt-0.5 text-sm text-muted">Look up any order on the marketplace, cancel faulty orders and follow refunds.</p>
        </div>
        {data && (
          <p className="m-0 text-sm text-muted tabular-nums">
            {data.meta.totalItems.toLocaleString('en-US')} {data.meta.totalItems === 1 ? 'order' : 'orders'}
          </p>
        )}
      </header>

      <section aria-label="Filters" className="flex flex-col gap-3 rounded border border-line bg-surface p-4">
        <form role="search" onSubmit={submitSearch} key={`${query.q ?? ''}|${query.buyerEmail ?? ''}`} className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 md:flex-row">
            <div className="flex flex-1 gap-2">
              <Input name="q" type="search" defaultValue={query.q} placeholder="Order code (ORD-…), recipient phone or tracking code" aria-label="Search orders" />
              <Button type="submit" variant="secondary" aria-label="Search">
                <Icon name="search" className="text-[18px]" />
              </Button>
            </div>
            <div className="flex gap-2">
              <NativeSelect aria-label="Status" value={query.status ?? ''} onChange={(e) => update({ status: e.target.value || undefined })}>
                <option value="">All statuses</option>
                {STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {ORDER_STATUS[status].label}
                  </option>
                ))}
              </NativeSelect>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowMore((v) => !v)} aria-expanded={showMore} className="shrink-0">
                <Icon name="tune" className="text-[18px]" />
                More filters
              </Button>
            </div>
          </div>
          {showMore && (
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
              <Input name="email" type="email" defaultValue={query.buyerEmail} placeholder="Buyer email (exact)" aria-label="Buyer email" />
              <label className="flex items-center gap-2 text-xs text-muted">
                From
                <Input type="date" value={query.fromDate ?? ''} max={query.toDate} onChange={(e) => update({ from: e.target.value || undefined })} aria-label="From date" />
              </label>
              <label className="flex items-center gap-2 text-xs text-muted">
                To
                <Input type="date" value={query.toDate ?? ''} min={query.fromDate} onChange={(e) => update({ to: e.target.value || undefined })} aria-label="To date" />
              </label>
            </div>
          )}
        </form>
        {hasFilters && (
          <div>
            <Button variant="ghost" size="sm" onClick={clear}>
              Clear filters
            </Button>
          </div>
        )}
      </section>

      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="receipt_long"
          title="No orders found"
          description={hasFilters ? 'No order matches these filters. Check the order code or try a wider date range.' : 'There are no orders on the marketplace yet.'}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className={cn('overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[880px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Buyer</th>
                  <th className="px-4 py-3 font-semibold">Shop</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((order) => {
                  const status = ORDER_STATUS[order.status]
                  const to = ROUTES.supportOrder(order.orderNumber)
                  return (
                    <tr key={order.id} className="border-t border-line hover:bg-canvas/60">
                      <td className="px-4 py-3">
                        <Link to={to} state={{ id: order.id }} className="font-mono text-[13px] font-semibold text-ink no-underline hover:text-action">
                          {order.orderNumber}
                        </Link>
                        <p className="m-0 text-xs text-muted">{dateTime(order.createdAt)}</p>
                      </td>
                      <td className="max-w-[220px] px-4 py-3">
                        <p className="m-0 truncate font-medium">{order.buyer?.fullName ?? order.recipientName ?? 'Deleted account'}</p>
                        <p className="m-0 truncate text-xs text-muted">{order.buyer?.email ?? order.recipientPhone ?? '—'}</p>
                      </td>
                      <td className="max-w-[200px] px-4 py-3">
                        <p className="m-0 truncate">{order.sellerShop?.name ?? 'Closed shop'}</p>
                        {order.trackingCode && <p className="m-0 truncate font-mono text-xs text-muted">{order.trackingCode}</p>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="m-0 font-semibold tabular-nums">{formatMoney(order.total, order.currency)}</p>
                        <p className="m-0 text-xs text-muted">{order.payment ? order.payment.provider : 'Cash on delivery'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', status.pill)}>
                          <Icon name={status.icon} className="text-[14px]" />
                          {status.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Button asChild variant="secondary" size="sm">
                          <Link to={to} state={{ id: order.id }} aria-label={`View order ${order.orderNumber}`}>
                            View
                          </Link>
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
        </>
      )}
    </div>
  )
}
