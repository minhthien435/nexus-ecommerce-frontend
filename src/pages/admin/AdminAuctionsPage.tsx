import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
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
  auctionCodeLabel,
  auctionFlagLabel,
  canAdminCancel,
  extensionState,
  isMonitorTab,
  MONITOR_TABS,
  monitorTabCount,
  monitorTabLabel,
  reserveState,
  settlementInfo,
  type MonitorTab,
} from '@/utils/adminAuctions'
import { currentIntlLocale, formatMoney } from '@/utils/format'

const LIMIT = 20

// Nhãn: admin.json auctions.sort.<giá trị>. extensions_desc hiển thị "Most anti-sniping" theo góp ý mentor (M1)
const SORTS = ['ending_soon', 'newest', 'popular', 'price_desc', 'price_asc', 'extensions_desc'] as const satisfies readonly NonNullable<
  AdminAuctionQuery['sort']
>[]
const isSort = (value: string | null): value is NonNullable<AdminAuctionQuery['sort']> => SORTS.some((s) => s === value)
const fmt = (n: number) => n.toLocaleString(currentIntlLocale())

// Nhãn: admin.json auctions.status.<trạng thái>; trạng thái khác dùng codes.auctionStatus
const STATUS_PILL: Partial<Record<AuctionStatus, string>> = {
  LIVE: 'border-danger/30 bg-danger/10 text-danger',
  SCHEDULED: 'border-tertiary/30 bg-tertiary/10 text-tertiary',
  ENDED: 'border-amber/40 bg-amber/10 text-amber-on-white',
  SETTLED: 'border-success/30 bg-success/10 text-success',
  FAILED: 'border-line bg-canvas text-muted',
  CANCELLED: 'border-line bg-canvas text-muted line-through',
}
type ListedStatus = 'LIVE' | 'SCHEDULED' | 'ENDED' | 'SETTLED' | 'FAILED' | 'CANCELLED'

/** 4 ô KPI đầu trang; bấm vào để lọc đúng tab đó */
const KPIS = [
  { tab: 'LIVE', key: 'liveCount', icon: 'gavel', tone: 'text-danger' },
  { tab: 'UPCOMING', key: 'upcomingCount', icon: 'schedule', tone: 'text-tertiary' },
  { tab: 'SETTLED', key: 'settledCount', icon: 'emoji_events', tone: 'text-success' },
  { tab: 'PAYMENT_TIMEOUT', key: 'paymentTimeoutCount', icon: 'event_busy', tone: 'text-amber-on-white' },
] as const satisfies readonly { tab: MonitorTab; key: keyof AdminAuctionSummary; icon: string; tone: string }[]

const CANCEL_REASONS = ['counterfeit', 'sellerWithdraw', 'suspicious', 'rules'] as const

type CancelTarget = Pick<AdminAuctionListItem, 'id' | 'code' | 'bidCount'> & { product: { name: string } }

// /admin/auctions (FE-ADM-01, Admin Auction Monitor): GET /admin/auctions (quyền AUCTION.ADMIN_LIST). KPI theo summary,
// tìm theo mã / tên sản phẩm, lọc trạng thái, sắp xếp; cột giá sàn, số lần gia hạn, kết quả chốt phiên, cờ cảnh báo.
// "Inspect" mở chi tiết (người đặt giá thật, gia hạn, lịch sử, settlement). Huỷ phiên: POST /admin/auctions/:id/cancel.
export default function AdminAuctionsPage() {
  const { t } = useTranslation('admin')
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
      showToast({ type: 'success', title: t('auctions.cancelled'), message: cancelling.product.name })
      setInspecting(null)
      // Số đếm KPI và tab đều đổi: tải lại cả trang danh sách
      result.reload()
    } catch (error) {
      showToast({ type: 'error', title: t('auctions.cancelFailed'), message: toApiError(error).message })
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
          <p className="m-0 text-xs text-muted">{t('console')}</p>
          <h1 className="m-0 text-2xl font-semibold">{t('auctions.title')}</h1>
          <p className="m-0 mt-0.5 text-sm text-muted">
            {t('auctions.subtitle')}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" role="group" aria-label={t('auctions.summaryAria')}>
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
                {t(`auctions.kpi.${kpi.tab}`)}
              </span>
              <span className="text-2xl font-bold text-ink tabular-nums">
                {summary ? fmt(summary[kpi.key]) : <span className="skeleton inline-block h-7 w-10 align-middle" />}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={submitSearch} className="flex min-w-0 flex-1 gap-2" role="search">
          <label htmlFor="auction-monitor-search" className="sr-only">
            {t('auctions.searchLabel')}
          </label>
          <Input
            id="auction-monitor-search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder={t('auctions.searchPlaceholder')}
            className="h-9 min-w-0 flex-1 sm:max-w-sm"
            maxLength={120}
          />
          <Button type="submit" variant="secondary" size="sm" className="h-9">
            {t('auctions.search')}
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
              {t('auctions.clear')}
            </Button>
          )}
        </form>
        <NativeSelect aria-label={t('auctions.sortAria')} value={sort} onChange={(e) => update({ sort: e.target.value === 'ending_soon' ? undefined : e.target.value })} className="h-9 w-48">
          {SORTS.map((s) => (
            <option key={s} value={s}>
              {t(`auctions.sort.${s}`)}
            </option>
          ))}
        </NativeSelect>
      </div>

      <nav aria-label={t('auctions.statusNavAria')} className="flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MONITOR_TABS.map((item) => {
          const count = monitorTabCount(summary, item.value)
          return (
            <button
              key={item.value}
              type="button"
              aria-current={tab === item.value ? 'page' : undefined}
              onClick={() => update({ status: item.value === 'LIVE' ? undefined : item.value })}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                tab === item.value ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {monitorTabLabel(item.value)}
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
          title={search ? t('auctions.emptySearch', { search }) : t('auctions.emptyTab', { tab: monitorTabLabel(tab) })}
          description={search ? t('auctions.emptySearchDesc') : t('auctions.emptyTabDesc')}
        />
      ) : (
        <>
          <p className="m-0 text-sm text-muted">
            {t('auctions.count', { count: data.total, amount: fmt(data.total) })}
          </p>
          {/* relative: chữ sr-only (absolute) trong bảng không thoát ra ngoài khung cuộn làm trang tràn ngang trên điện thoại */}
          <div className={cn('relative overflow-x-auto rounded border border-line bg-surface transition-opacity', result.loading && 'opacity-60')}>
            <table className="w-full min-w-[980px] border-collapse text-left text-[13px]">
              <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">{t('auctions.colAuction')}</th>
                  <th className="px-4 py-3 font-semibold">{t('auctions.colSeller')}</th>
                  <th className="px-4 py-3 text-right font-semibold">{t('auctions.colPrice')}</th>
                  <th className="px-4 py-3 font-semibold">{t('auctions.colReserve')}</th>
                  <th className="px-4 py-3 font-semibold">{t('auctions.colSchedule')}</th>
                  <th className="px-4 py-3 font-semibold">{t('auctions.colStatus')}</th>
                  <th className="px-4 py-3 font-semibold">
                    <span className="sr-only">{t('auctions.colActions')}</span>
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
        title={t('auctions.cancelTitle', { name: cancelling?.product.name ?? t('auctions.thisAuction') })}
        description={
          cancelling && cancelling.bidCount > 0
            ? t('auctions.cancelWithBids', { count: cancelling.bidCount })
            : t('auctions.cancelNoBids')
        }
        label={t('auctions.reason')}
        presets={CANCEL_REASONS.map((key) => t(`auctions.reasons.${key}`))}
        minLength={5}
        maxLength={500}
        confirmLabel={t('auctions.cancelConfirm')}
        busyLabel={t('auctions.cancelling')}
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
  const { t } = useTranslation('admin')
  const listed = auction.status in STATUS_PILL
  const info = {
    label: listed ? t(`auctions.status.${auction.status as ListedStatus}`) : auctionCodeLabel('auctionStatus', auction.status),
    pill: STATUS_PILL[auction.status] ?? 'border-line bg-canvas text-muted',
  }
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
                  <Icon name="warning" className="text-[15px]" label={t('auctions.warnings', { list: flags.join(', ') })} />
                </span>
              )}
            </p>
          </div>
        </div>
      </td>
      <td className="max-w-[170px] px-4 py-3">
        <p className="m-0 truncate font-medium text-ink">{auction.seller.shopName || '—'}</p>
        <p className="m-0 text-xs text-muted tabular-nums">{t('auctions.reputation', { score: auction.seller.reputationScore })}</p>
      </td>
      <td className="px-4 py-3 text-right">
        <p className="m-0 font-semibold text-ink tabular-nums">{formatMoney(auction.finalPrice ?? auction.currentPrice)}</p>
        <p className="m-0 text-xs text-muted tabular-nums">
          {t('auctions.bids', { count: auction.bidCount, amount: fmt(auction.bidCount) })}
        </p>
      </td>
      <td className="px-4 py-3">
        <p className="m-0 text-ink tabular-nums">{auction.reservePrice ? formatMoney(auction.reservePrice) : '—'}</p>
        <TonePill tone={reserve.tone} className="mt-0.5">
          {reserve.label}
        </TonePill>
      </td>
      <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
        {auction.startTime && <p className="m-0">{t('auctions.starts', { date: formatOrderDate(auction.startTime) })}</p>}
        <p className="m-0">{t('auctions.ends', { date: formatOrderDate(auction.endTime) })}</p>
        <p className="m-0 mt-1 flex items-center gap-1.5">
          {t('auctions.antiSniping')} <TonePill tone={extension.tone}>{extension.label}</TonePill>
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
          <Button variant="secondary" size="sm" onClick={onInspect} aria-label={t('auctions.inspectAria', { name: auction.product.name })}>
            {t('auctions.inspect')}
          </Button>
          {canAdminCancel(auction.status) && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onCancel}
              className="text-danger hover:not-disabled:border-danger hover:not-disabled:text-danger"
              aria-label={t('auctions.cancelAria', { name: auction.product.name })}
            >
              {t('auctions.cancel')}
            </Button>
          )}
        </div>
      </td>
    </tr>
  )
}
