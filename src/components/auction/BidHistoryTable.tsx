import { formatVND } from '@/utils/format'
import type { Bid } from '@/hooks/useAuctionRoom'
import Badge from '@/components/common/Badge'

function formatDateTime(iso: string) {
  try {
    const d = new Date(iso)
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  } catch {
    return iso
  }
}

interface BidHistoryTableProps {
  bids: Bid[]
}

export default function BidHistoryTable({ bids }: BidHistoryTableProps) {
  if (bids.length === 0) {
    return (
      <div className="rounded border border-line bg-surface p-6 text-center text-sm text-muted">
        <svg className="mx-auto mb-2 size-6 text-muted/60" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
          <path d="M12 7v5l4 2" />
        </svg>
        Chưa có lượt đặt giá nào. Hãy là người đầu tiên đưa ra mức giá!
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line bg-canvas/60 px-4 py-3">
        <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
          <svg className="size-4 text-action shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l4 2" />
          </svg>
          Lịch sử đặt giá ({bids.length})
        </h3>
        <span className="flex items-center gap-1.5 text-xs text-muted">
          <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
          Cập nhật trực tiếp
        </span>
      </div>

      <div className="max-h-72 overflow-y-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 bg-canvas text-xs text-muted border-b border-line">
            <tr>
              <th className="py-2.5 px-4 font-medium">Người đấu giá</th>
              <th className="py-2.5 px-4 font-medium text-right">Mức giá</th>
              <th className="py-2.5 px-4 font-medium text-right">Thời gian</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/60">
            {bids.map((bid, index) => {
              const isHighest = index === 0
              const isYou = bid.bidderMaskedName.includes('You') || bid.bidderMaskedName.includes('Bạn')
              const displayName = isYou ? 'Bạn' : bid.bidderMaskedName

              return (
                <tr
                  key={bid.id ?? `${bid.amount}-${bid.bidTime}-${index}`}
                  className={
                    isHighest
                      ? 'bg-amber-50/50 dark:bg-amber-950/20 font-medium'
                      : isYou
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'hover:bg-canvas/50'
                  }
                >
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-foreground font-medium">
                        {displayName}
                      </span>
                      {isHighest && (
                        <Badge variant="soft" className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                          Dẫn đầu
                        </Badge>
                      )}
                      {isYou && !isHighest && (
                        <Badge variant="soft" className="text-[10px] px-1.5 py-0 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
                          Bạn
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums">
                    <strong className={isHighest ? 'text-price font-bold' : 'text-foreground'}>
                      {formatVND(bid.amount)}
                    </strong>
                  </td>
                  <td className="py-2.5 px-4 text-right text-xs text-muted tabular-nums">
                    {formatDateTime(bid.bidTime)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
