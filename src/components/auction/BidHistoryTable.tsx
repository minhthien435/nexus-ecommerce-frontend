import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useParams } from 'react-router'
import { auctionApi, toApiError } from '@/api'
import type { BidRecord } from '@/api/auction.api'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Bid } from '@/hooks/useAuctionRoom'
import type { Paginated } from '@/types'
import { currentIntlLocale, formatVND } from '@/utils/format'

const RECENT_LIMIT = 10
const ALL_BIDS_PAGE_SIZE = 20

function formatBidTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString(currentIntlLocale(), {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

function formatFullBidTime(iso: string) {
  try {
    return new Date(iso).toLocaleString(currentIntlLocale(), {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return iso
  }
}

function isSelfBidder(name: string) {
  return name.includes('You') || name.includes('Bạn')
}

interface BidHistoryTableProps {
  bids: Bid[]
  auctionId?: string
  totalBids?: number
}

export default function BidHistoryTable({ bids, auctionId, totalBids }: BidHistoryTableProps) {
  const { t } = useTranslation('auction')
  const { id: routeAuctionId = '' } = useParams<{ id: string }>()
  const resolvedAuctionId = auctionId || routeAuctionId

  const [allBidsOpen, setAllBidsOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [pagedBids, setPagedBids] = useState<Paginated<BidRecord> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestIdRef = useRef(0)

  const recentBids = bids.slice(0, RECENT_LIMIT)
  const displayTotal = Math.max(totalBids ?? 0, bids.length)

  useEffect(() => {
    const ref = requestIdRef
    return () => {
      ref.current += 1
    }
  }, [])

  const loadBidsPage = useCallback(
    (targetPage: number) => {
      if (!resolvedAuctionId) return
      const reqId = ++requestIdRef.current
      setPage(targetPage)
      setLoading(true)
      setError(null)

      auctionApi
        .getBidHistory(resolvedAuctionId, targetPage, ALL_BIDS_PAGE_SIZE)
        .then((result) => {
          if (requestIdRef.current === reqId) setPagedBids(result)
        })
        .catch((err) => {
          if (requestIdRef.current === reqId) setError(toApiError(err).message)
        })
        .finally(() => {
          if (requestIdRef.current === reqId) setLoading(false)
        })
    },
    [resolvedAuctionId],
  )

  const openAllBids = useCallback(() => {
    setAllBidsOpen(true)
    loadBidsPage(1)
  }, [loadBidsPage])

  const handleDialogOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) requestIdRef.current += 1
    setAllBidsOpen(nextOpen)
  }, [])

  if (bids.length === 0) {
    return (
      <div className="rounded border border-line bg-surface p-6 text-center text-sm text-muted">
        <svg
          className="mx-auto mb-2 size-6 text-muted/60"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        </svg>
        {t('history.empty')}
      </div>
    )
  }

  return (
    <>
      <div className="overflow-hidden rounded border border-line bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-line bg-canvas/60 px-4 py-3">
          <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
            <svg
              className="size-4 shrink-0 text-action"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M12 7v5l4 2" />
            </svg>
            {t('history.title', { count: displayTotal })}
          </h3>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" />
            {t('history.liveUpdates')}
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 border-b border-line bg-canvas text-xs text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t('history.colBidder')}</th>
                <th className="px-4 py-2.5 text-right font-medium">{t('history.colAmount')}</th>
                <th className="px-4 py-2.5 text-right font-medium">{t('history.colTime')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {recentBids.map((bid, index) => {
                const isHighest = index === 0
                const isYou = isSelfBidder(bid.bidderMaskedName)
                const displayName = isYou ? t('history.you') : bid.bidderMaskedName

                return (
                  <tr
                    key={bid.id ?? `${bid.amount}-${bid.bidTime}-${index}`}
                    className={
                      isHighest
                        ? 'bg-amber-50/50 font-medium'
                        : isYou
                          ? 'bg-emerald-50/40'
                          : 'hover:bg-canvas/50'
                    }
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-foreground">{displayName}</span>
                        {isHighest && (
                          <Badge
                            variant="soft"
                            className="bg-amber-100 px-1.5 py-0 text-[10px] text-amber-800"
                          >
                            {t('history.leadingBadge')}
                          </Badge>
                        )}
                        {isYou && !isHighest && (
                          <Badge
                            variant="soft"
                            className="bg-emerald-100 px-1.5 py-0 text-[10px] text-emerald-800"
                          >
                            {t('history.you')}
                          </Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">
                      <strong className={isHighest ? 'font-bold text-price' : 'text-foreground'}>
                        {formatVND(bid.amount)}
                      </strong>
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs text-muted tabular-nums">
                      {formatBidTime(bid.bidTime)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {resolvedAuctionId && (
          <div className="flex items-center justify-between gap-2 border-t border-line bg-canvas/40 px-4 py-2.5">
            <span className="text-xs text-muted">
              {t('history.showingLatest', { count: displayTotal, shown: recentBids.length, total: displayTotal })}
            </span>
            <Button type="button" variant="secondary" size="sm" onClick={openAllBids}>
              <Icon name="history" className="text-[16px]" />
              {t('history.viewAllBids')}
            </Button>
          </div>
        )}
      </div>

      <AllBidsDialog
        open={allBidsOpen}
        onOpenChange={handleDialogOpenChange}
        data={pagedBids}
        loading={loading}
        error={error}
        page={page}
        onPageChange={loadBidsPage}
        onRetry={() => loadBidsPage(page)}
      />
    </>
  )
}

function AllBidsDialog({
  open,
  onOpenChange,
  data,
  loading,
  error,
  page,
  onPageChange,
  onRetry,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  data: Paginated<BidRecord> | null
  loading: boolean
  error: string | null
  page: number
  onPageChange: (page: number) => void
  onRetry: () => void
}) {
  const { t } = useTranslation('auction')
  const meta = data?.meta
  const totalItems = meta?.totalItems ?? data?.items.length ?? 0
  const startRank = (page - 1) * ALL_BIDS_PAGE_SIZE + 1
  const endRank = Math.min(totalItems, startRank + (data?.items.length ?? 0) - 1)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle>{t('history.allDialogTitle')}</DialogTitle>
              <DialogDescription>
                {loading && !data
                  ? t('history.loadingAll')
                  : error
                    ? t('history.loadErrorAll')
                    : totalItems > 0
                      ? t('history.allRangeSummary', { count: totalItems, start: startRank, end: endRank, total: totalItems })
                      : t('history.noAcceptedBids')}
              </DialogDescription>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={onRetry} disabled={loading}>
              <Icon name={loading ? 'progress_activity' : 'refresh'} className={loading ? 'animate-spin text-[16px]' : 'text-[16px]'} />
              {t('history.refresh')}
            </Button>
          </div>
        </DialogHeader>

        <div className="max-h-[60vh] overflow-y-auto rounded border border-line">
          {loading && !data ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="h-9 animate-pulse rounded bg-line/60" />
              ))}
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 p-8 text-center">
              <Icon name="error" className="text-3xl text-danger" />
              <p className="m-0 text-sm text-ink">{error}</p>
              <Button type="button" size="sm" onClick={onRetry}>
                {t('history.retry')}
              </Button>
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">{t('history.emptyDialog')}</div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 border-b border-line bg-canvas text-xs text-muted">
                <tr>
                  <th className="w-12 px-4 py-2.5 font-medium">#</th>
                  <th className="px-4 py-2.5 font-medium">{t('history.colBidder')}</th>
                  <th className="px-4 py-2.5 font-medium">{t('history.colStatus')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('history.colAmount')}</th>
                  <th className="px-4 py-2.5 text-right font-medium">{t('history.colTime')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {data.items.map((bid, idx) => {
                  const rowNumber = startRank + idx
                  const isLeading = bid.status === 'WINNING' || (bid.status == null && page === 1 && idx === 0)
                  const isYou = isSelfBidder(bid.bidderMaskedName)
                  const displayName = isYou ? t('history.you') : bid.bidderMaskedName

                  return (
                    <tr
                      key={bid.id ?? `${bid.amount}-${bid.bidTime}-${idx}`}
                      className={isLeading ? 'bg-amber-50/50 font-medium' : 'hover:bg-canvas/50'}
                    >
                      <td className="px-4 py-2.5 text-xs text-muted tabular-nums">{rowNumber}</td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-medium text-foreground">{displayName}</span>
                          {isYou && (
                            <Badge
                              variant="soft"
                              className="bg-emerald-100 px-1.5 py-0 text-[10px] text-emerald-800"
                            >
                              {t('history.you')}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        {isLeading ? (
                          <Badge
                            variant="soft"
                            className="bg-amber-100 px-1.5 py-0 text-[10px] text-amber-800"
                          >
                            {t('history.leadingBadge')}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted">{t('history.outbidLabel')}</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">
                        <strong className={isLeading ? 'font-bold text-price' : 'text-foreground'}>
                          {formatVND(bid.amount)}
                        </strong>
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs text-muted tabular-nums">
                        {formatFullBidTime(bid.bidTime)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>

        {meta && meta.totalPages > 1 && (
          <div className="flex justify-center pt-1">
            <Pagination meta={meta} onPageChange={onPageChange} />
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {t('history.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
