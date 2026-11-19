import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { adminApi, toApiError } from '@/api'
import AuctionInspectDialog from '@/components/admin/AuctionInspectDialog'
import TonePill from '@/components/admin/TonePill'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import ReasonDialog from '@/components/support/ReasonDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { formatOrderDate } from '@/constants/orders'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { AdminAuctionListItem, AdminAuctionQuery, AdminAuctionSummary, AuctionStatus } from '@/types'
import {
  auctionFlagLabel,
  canAdminCancel,
  extensionState,
  isMonitorTab,
  MONITOR_TABS,
  monitorTabCount,
  reserveState,
  settlementInfo,
  type MonitorTab,
} from '@/utils/adminAuctions'
import { formatMoney } from '@/utils/format'

const LIMIT = 20

const SORTS: { value: NonNullable<AdminAuctionQuery['sort']>; label: string }[] = [
  { value: 'ending_soon', label: 'Ending soon' },
  { value: 'newest', label: 'Newest first' },
  { value: 'popular', label: 'Most bids' },
  { value: 'price_desc', label: 'Highest price' },
  { value: 'price_asc', label: 'Lowest price' },
  // Giá trị gửi BE giữ nguyên extensions_desc; chữ hiển thị theo góp ý mentor (M1)
  { value: 'extensions_desc', label: 'Most anti-sniping' },
]
const isSort = (value: string | null): value is NonNullable<AdminAuctionQuery['sort']> => SORTS.some((s) => s.value === value)

const STATUS_INFO: Partial<Record<AuctionStatus, { label: string; pill: string }>> = {
  LIVE: { label: 'Live', pill: 'border-danger/30 bg-danger/10 text-danger' },
  SCHEDULED: { label: 'Upcoming', pill: 'border-tertiary/30 bg-tertiary/10 text-tertiary' },
  ENDED: { label: 'Ended · settling', pill: 'border-amber/40 bg-amber/10 text-amber-on-white' },
  SETTLED: { label: 'Settled', pill: 'border-success/30 bg-success/10 text-success' },
  FAILED: { label: 'No winner', pill: 'border-line bg-canvas text-muted' },
  CANCELLED: { label: 'Cancelled', pill: 'border-line bg-canvas text-muted line-through' },
}
const statusInfo = (status: AuctionStatus) => STATUS_INFO[status] ?? { label: status, pill: 'border-line bg-canvas text-muted' }

/** 4 ô KPI đầu trang; bấm vào để lọc đúng tab đó */
const KPIS: { tab: MonitorTab; label: string; key: keyof AdminAuctionSummary; icon: string; tone: string }[] = [
  { tab: 'LIVE', label: 'Live now', key: 'liveCount', icon: 'gavel', tone: 'text-danger' },
  { tab: 'UPCOMING', label: 'Upcoming', key: 'upcomingCount', icon: 'schedule', tone: 'text-tertiary' },
  { tab: 'SETTLED', label: 'Settled', key: 'settledCount', icon: 'emoji_events', tone: 'text-success' },
  { tab: 'PAYMENT_TIMEOUT', label: 'Payment timeout', key: 'paymentTimeoutCount', icon: 'event_busy', tone: 'text-amber-on-white' },
]

const CANCEL_REASONS = [
  'Item is counterfeit or not as described',
  'Seller asked to withdraw the item',
  'Suspicious bidding activity',
  'Listing breaks marketplace rules',
]

type CancelTarget = Pick<AdminAuctionListItem, 'id' | 'code' | 'bidCount'> & { product: { name: string } }

// /admin/auctions (FE-ADM-01, Admin Auction Monitor): GET /admin/auctions (quyền AUCTION.ADMIN_LIST). KPI theo summary,
// tìm theo mã / tên sản phẩm, lọc trạng thái, sắp xếp; cột giá sàn, số lần gia hạn, kết quả chốt phiên, cờ cảnh báo.
// "Inspect" mở chi tiết (người đặt giá thật, gia hạn, lịch sử, settlement). Huỷ phiên: POST /admin/auctions/:id/cancel.
export default function AdminAuctionsPage() {
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('status')
  const tab: MonitorTab = isMonitorTab(rawTab) ? rawTab : 'LIVE'
  const rawSort = params.get('sort')
  const sort = isSort(rawSort) ? rawSort : 'ending_soon'
  const search = params.get('q') ?? ''
  const page = Number(params.get('page')) || 1
  const result = useAsync(
    () => adminApi.listMonitorAuctions({ status: tab, sort, search: search || undefined, page, limit: LIMIT }),
    [tab, sort, search, page],
  )
  const [searchText, setSearchText] = useState(search)
  const [inspecting, setInspecting] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState<CancelTarget | null>(null)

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

  const submitSearch = (event: FormEvent) => {
    event.preventDefault()
    update({ q: searchText.trim() || undefined })
  }

  const cancel = async (reason: string) => {
    if (!cancelling) return
    try {
      await adminApi.cancelAuction(cancelling.code ?? cancelling.id, reason)
      showToast({ type: 'success', title: 'Auction cancelled', message: cancelling.product.name })
      setInspecting(null)
      // Số đếm KPI và tab đều đổi: tải lại cả trang danh sách
      result.reload()
    } catch (error) {
      showToast({ type: 'error', title: 'Could not cancel the auction', message: toApiError(error).message })
      throw error
    }
  }

  const data = result.data
  const items = data?.items ?? []
  const summary = data?.summary

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 text-2xl font-semibold">Auction monitor</h1>
          <p className="m-0 mt-0.5 text-sm text-muted">
            Watch every auction, check reserve prices and real bidders, and cancel the ones that break the rules.
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label="Auction summary">
        {KPIS.map((kpi) => {
          const active = tab === kpi.tab
          return (
            <button
              key={kpi.tab}
              type="button"
              aria-pressed={active}
              onClick={() => update({ status: kpi.tab === 'LIVE' ? undefined : kpi.tab })}
              className={cn(
                'flex cursor-pointer flex-col items-start gap-1 rounded border bg-surface p-4 text-left transition-colors hover:border-action',
                active ? 'border-action ring-1 ring-action' : 'border-line',
              )}
            >
              <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <Icon name={kpi.icon} className={cn('text-[18px]', kpi.tone)} />
                {kpi.label}
              </span>
              <span className="text-2xl font-bold text-ink tabular-nums">
                {summary ? summary[kpi.key].toLocaleString('en-US') : <span className="skeleton inline-block h-7 w-10 align-middle" />}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={submitSearch} className="flex min-w-0 flex-1 gap-2" role="search">
          <label htmlFor="auction-monitor-search" className="sr-only">
            Search auctions
          </label>
          <Input
            id="auction-monitor-search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Search by auction code or product name"
            className="h-9 min-w-0 flex-1 sm:max-w-sm"
            maxLength={120}
          />
          <Button type="submit" variant="secondary" size="sm" className="h-9">
            Search
          </Button>
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9"
              onClick={() => {
                setSearchText('')
                update({ q: undefined })
              }}
            >
              Clear
            </Button>
          )}
        </form>
        <NativeSelect aria-label="Sort" value={sort} onChange={(e) => update({ sort: e.target.value === 'ending_soon' ? undefined : e.target.value })} className="h-9 w-48">
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
      </div>

      <nav aria-label="Auction status" className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MONITOR_TABS.map((t) => {
          const count = monitorTabCount(summary, t.value)
          return (
            <button
              key={t.value}
              type="button"
              aria-current={tab === t.value ? 'page' : undefined}
              onClick={() => update({ status: t.value === 'LIVE' ? undefined : t.value })}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                tab === t.value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {t.label}
              {count !== null && <span className="rounded-full bg-canvas px-1.5 text-xs text-muted tabular-nums">{count}</span>}
            </button>
          )
        })}
      </nav>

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
          title={search ? `No auctions match “${search}”` : `No ${MONITOR_TABS.find((t) => t.value === tab)?.label.toLowerCase()} auctions`}
          description={search ? 'Try another auction code or product name.' : 'Auctions in this status will show up here.'}
        />
      ) : (
        <>
          <p className="m-0 text-sm text-muted">
            {data.total.toLocaleString('en-US')} {data.total === 1 ? 'auction' : 'auctions'}
          </p>
          <div className={cn('overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">Auction</th>
                  <th className="px-4 py-3 font-semibold">Seller</th>
                  <th className="px-4 py-3 text-right font-semibold">Price</th>
                  <th className="px-4 py-3 font-semibold">Reserve</th>
                  <th className="px-4 py-3 font-semibold">Schedule</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.map((auction, idx) => (
                  <MonitorRow
                    key={auction.id}
                    auction={auction}
                    striped={idx % 2 === 1}
                    onInspect={() => setInspecting(auction.code ?? auction.id)}
                    onCancel={() => setCancelling(auction)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            meta={{ page: data.page, totalPages: data.totalPages, hasNextPage: data.page < data.totalPages }}
            onPageChange={(next) => update({ page: next > 1 ? String(next) : undefined })}
          />
        </>
      )}

      <AuctionInspectDialog idOrCode={inspecting} onClose={() => setInspecting(null)} onRequestCancel={(auction) => setCancelling(auction)} />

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

function MonitorRow({
  auction,
  striped,
  onInspect,
  onCancel,
}: {
  auction: AdminAuctionListItem
  striped: boolean
  onInspect: () => void
  onCancel: () => void
}) {
  const info = statusInfo(auction.status)
  const reserve = reserveState(auction)
  const extension = extensionState(auction.extensionCount, auction.maxExtensions)
  const settlement = settlementInfo(auction.settlementStatus)
  const flags = auction.suspiciousFlags.map(auctionFlagLabel)

  return (
    <tr className={cn('border-t border-line hover:bg-canvas/60', striped && 'bg-canvas/25')}>
      <td className="max-w-[240px] px-4 py-3">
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
            <p className="m-0 flex items-center gap-1 truncate font-mono text-xs text-muted">
              {auction.code ?? auction.id}
              {flags.length > 0 && (
                <span className="inline-flex items-center text-amber-on-white" title={flags.join(' · ')}>
                  <Icon name="warning" className="text-[15px]" label={`Warnings: ${flags.join(', ')}`} />
                </span>
              )}
            </p>
          </div>
        </div>
      </td>
      <td className="max-w-[170px] px-4 py-3">
        <p className="m-0 truncate font-medium text-ink">{auction.seller.shopName || '—'}</p>
        <p className="m-0 text-xs text-muted tabular-nums">Reputation {auction.seller.reputationScore}/100</p>
      </td>
      <td className="px-4 py-3 text-right">
        <p className="m-0 font-semibold text-ink tabular-nums">{formatMoney(auction.finalPrice ?? auction.currentPrice)}</p>
        <p className="m-0 text-xs text-muted tabular-nums">
          {auction.bidCount.toLocaleString('en-US')} {auction.bidCount === 1 ? 'bid' : 'bids'}
        </p>
      </td>
      <td className="px-4 py-3">
        <p className="m-0 text-ink tabular-nums">{auction.reservePrice ? formatMoney(auction.reservePrice) : '—'}</p>
        <TonePill tone={reserve.tone} className="mt-0.5">
          {reserve.label}
        </TonePill>
      </td>
      <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
        {auction.startTime && <p className="m-0">Starts {formatOrderDate(auction.startTime)}</p>}
        <p className="m-0">Ends {formatOrderDate(auction.endTime)}</p>
        <p className="m-0 mt-1 flex items-center gap-1.5">
          Anti-sniping <TonePill tone={extension.tone}>{extension.label}</TonePill>
        </p>
      </td>
      <td className="px-4 py-3">
        <div className="flex flex-col items-start gap-1">
          <span className={cn('inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', info.pill)}>{info.label}</span>
          {settlement && <TonePill tone={settlement.tone}>{settlement.label}</TonePill>}
        </div>
      </td>
      <td className="px-4 py-3">
        <div className="flex justify-end gap-2">
          {/* Trang công khai của phiên: nút "Open auction page" trong Inspect */}
          <Button variant="secondary" size="sm" onClick={onInspect} aria-label={`Inspect auction ${auction.product.name}`}>
            Inspect
          </Button>
          {canAdminCancel(auction.status) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onCancel}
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
}
