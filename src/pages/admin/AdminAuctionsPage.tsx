import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { adminApi, auctionApi, toApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import ReasonDialog from '@/components/support/ReasonDialog'
import { Button } from '@/components/ui/button'
import { NativeSelect } from '@/components/ui/native-select'
import { formatOrderDate } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { Auction, AuctionStatus } from '@/types'
import { formatMoney } from '@/utils/format'

const LIMIT = 20

/** Bộ lọc của GET /auctions: ENDED = mọi phiên đã hết giờ (gồm đã chốt / thất bại), ALL = tất cả kể cả đã huỷ */
const TABS = [
  { value: 'LIVE', label: 'Live' },
  { value: 'UPCOMING', label: 'Upcoming' },
  { value: 'ENDED', label: 'Ended' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'ALL', label: 'All' },
] as const
type TabValue = (typeof TABS)[number]['value']
const isTab = (value: string | null): value is TabValue => TABS.some((t) => t.value === value)

const SORTS = [
  { value: '', label: 'Newest first' },
  { value: 'ending_soon', label: 'Ending soon' },
  { value: 'popular', label: 'Most bids' },
  { value: 'price_desc', label: 'Highest price' },
]

const STATUS_INFO: Partial<Record<AuctionStatus, { label: string; pill: string }>> = {
  LIVE: { label: 'Live', pill: 'border-danger/30 bg-danger/10 text-danger' },
  SCHEDULED: { label: 'Upcoming', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  ENDED: { label: 'Ended · settling', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  SETTLED: { label: 'Settled', pill: 'border-success/30 bg-success/10 text-success' },
  FAILED: { label: 'No winner', pill: 'border-line bg-canvas text-muted' },
  CANCELLED: { label: 'Cancelled', pill: 'border-line bg-canvas text-muted line-through' },
}
const statusInfo = (status: AuctionStatus) => STATUS_INFO[status] ?? { label: status, pill: 'border-line bg-canvas text-muted' }

/** BE (AdminAuctionController) huỷ được mọi phiên trừ đã chốt / đã huỷ; phiên thất bại thì huỷ cũng vô nghĩa */
const canCancel = (auction: Auction) => !['SETTLED', 'CANCELLED', 'FAILED'].includes(auction.status)

const CANCEL_REASONS = [
  'Item is counterfeit or not as described',
  'Seller asked to withdraw the item',
  'Suspicious bidding activity',
  'Listing breaks marketplace rules',
]

// /admin/auctions (B2): mọi phiên đấu giá trên sàn theo trạng thái, sắp xếp, phân trang; Admin huỷ phiên kèm lý do
// (POST /admin/auctions/:idOrCode/cancel). Huỷ xong sửa đúng dòng đó theo phiên BE trả, không tải lại danh sách.
// BE tự báo cho người đang xem phòng (auction:ended) và trả hàng về kho.
export default function AdminAuctionsPage() {
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('status')
  const tab: TabValue = isTab(rawTab) ? rawTab : 'LIVE'
  const sort = params.get('sort') ?? ''
  const page = Number(params.get('page')) || 1
  const result = useAsync(
    () => auctionApi.listAuctions({ status: tab, sort: sort || undefined, page, limit: LIMIT }),
    [tab, sort, page],
  )
  const [cancelling, setCancelling] = useState<Auction | null>(null)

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

  // Huỷ xong: tab ALL / CANCELLED thì sửa dòng tại chỗ, tab khác thì bỏ dòng (phiên không còn thuộc tab)
  const applyCancelled = (updated: Auction) =>
    result.setData((current) => {
      if (!current) return current
      if (tab === 'ALL' || tab === 'CANCELLED')
        return { ...current, items: current.items.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)) }
      const totalItems = Math.max(0, current.meta.totalItems - 1)
      const totalPages = Math.max(1, Math.ceil(totalItems / current.meta.limit))
      return {
        items: current.items.filter((a) => a.id !== updated.id),
        meta: { ...current.meta, totalItems, totalPages, hasNextPage: current.meta.page < totalPages },
      }
    })

  const cancel = async (reason: string) => {
    if (!cancelling) return
    try {
      const updated = await adminApi.cancelAuction(cancelling.code ?? cancelling.id, reason)
      applyCancelled({ ...updated, status: 'CANCELLED' })
      showToast({ type: 'success', title: 'Auction cancelled', message: cancelling.product.name })
    } catch (error) {
      showToast({ type: 'error', title: 'Could not cancel the auction', message: toApiError(error).message })
      throw error
    }
  }

  const data = result.data
  const items = data?.items ?? []

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 text-2xl font-semibold">Auctions</h1>
          <p className="m-0 mt-0.5 text-sm text-muted">
            Monitor every auction on the marketplace and cancel the ones that break the rules.
          </p>
        </div>
        {data && (
          <p className="m-0 text-sm text-muted">
            {data.meta.totalItems.toLocaleString('en-US')} {data.meta.totalItems === 1 ? 'auction' : 'auctions'}
          </p>
        )}
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-line">
        <nav aria-label="Auction status" className="flex flex-1 gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-current={tab === t.value ? 'page' : undefined}
              onClick={() => update({ status: t.value === 'LIVE' ? undefined : t.value })}
              className={cn(
                '-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                tab === t.value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
        <NativeSelect aria-label="Sort" value={sort} onChange={(e) => update({ sort: e.target.value || undefined })} className="mb-1.5 h-9 w-44">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
      </div>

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
          icon="gavel"
          title={`No ${TABS.find((t) => t.value === tab)?.label.toLowerCase()} auctions`}
          description="Auctions in this status will show up here."
        />
      ) : (
        <>
          <div className={cn('overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[860px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Auction</th>
                  <th className="px-4 py-3 font-semibold">Seller</th>
                  <th className="px-4 py-3 text-right font-semibold">Current price</th>
                  <th className="px-4 py-3 font-semibold">Schedule</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((auction, idx) => {
                  const info = statusInfo(auction.status)
                  return (
                    <tr key={auction.id} className={cn('border-t border-line hover:bg-canvas/60', idx % 2 === 1 && 'bg-canvas/25')}>
                      <td className="max-w-[320px] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="size-11 shrink-0 overflow-hidden rounded border border-line bg-canvas">
                            {auction.product.imageUrl ? (
                              <img src={auction.product.imageUrl} alt="" className="size-full object-cover" />
                            ) : (
                              <Icon name="image" className="m-2.5 text-[22px] text-muted" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p className="m-0 truncate text-sm font-semibold text-ink" title={auction.product.name}>
                              {auction.product.name}
                            </p>
                            <p className="m-0 truncate font-mono text-xs text-muted">{auction.code ?? auction.id}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="m-0 truncate font-medium text-ink">{auction.seller.shopName || '—'}</p>
                        <p className="m-0 text-xs text-muted tabular-nums">Reputation {auction.seller.reputationScore}/100</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <p className="m-0 font-semibold text-ink tabular-nums">{formatMoney(auction.currentPrice)}</p>
                        <p className="m-0 text-xs text-muted tabular-nums">
                          {auction.bidCount.toLocaleString('en-US')} {auction.bidCount === 1 ? 'bid' : 'bids'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {auction.startTime && <p className="m-0">Starts {formatOrderDate(auction.startTime)}</p>}
                        <p className="m-0">Ends {formatOrderDate(auction.endTime)}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', info.pill)}>
                          {info.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <Button asChild variant="ghost" size="sm">
                            <Link to={ROUTES.auction(auction.code ?? auction.id)}>View</Link>
                          </Button>
                          {canCancel(auction) && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setCancelling(auction)}
                              className="text-danger hover:not-disabled:border-danger hover:not-disabled:text-danger"
                              aria-label={`Cancel auction ${auction.product.name}`}
                            >
                              Cancel
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination meta={data.meta} onPageChange={(next) => update({ page: next > 1 ? String(next) : undefined })} />
        </>
      )}

      <ReasonDialog
        open={Boolean(cancelling)}
        onOpenChange={(open) => !open && setCancelling(null)}
        title={`Cancel ${cancelling?.product.name ?? 'this auction'}?`}
        description={
          cancelling && cancelling.bidCount > 0
            ? `This auction already has ${cancelling.bidCount} ${cancelling.bidCount === 1 ? 'bid' : 'bids'}. Cancelling ends it with no winner, and bidders watching it are told right away.`
            : 'The auction ends right away with no winner and the item goes back to the seller’s stock.'
        }
        label="Reason"
        presets={CANCEL_REASONS}
        minLength={5}
        maxLength={500}
        confirmLabel="Cancel auction"
        busyLabel="Cancelling…"
        icon="cancel"
        destructive
        onSubmit={cancel}
      />
    </div>
  )
}
