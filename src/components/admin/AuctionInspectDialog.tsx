import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { adminApi } from '@/api'
import type { AdminAuctionDetail } from '@/api/admin.api'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import {
  adminUserLabel,
  auctionCodeLabel,
  auctionFlagLabel,
  canAdminCancel,
  extensionState,
  formatExtension,
  reserveState,
  settlementInfo,
} from '@/utils/adminAuctions'
import TonePill from './TonePill'
import { currentIntlLocale, formatDateTime, formatMoney } from '@/utils/format'

interface AuctionInspectDialogProps {
  /** Mã hoặc id phiên đang xem; null = đóng */
  idOrCode: string | null
  onClose: () => void
  /** Bấm "Cancel auction" trong dialog: trang mở hộp nhập lý do */
  onRequestCancel: (auction: AdminAuctionDetail) => void
}

// Drawer "Inspect" của Admin Auction Monitor (FE-ADM-01): GET /admin/auctions/:idOrCode. Admin xem giá sàn, người đặt giá
// thật (không che tên), các lần gia hạn, lịch sử trạng thái, kết quả chốt phiên và cờ cảnh báo trước khi quyết định huỷ.
export default function AuctionInspectDialog({ idOrCode, onClose, onRequestCancel }: AuctionInspectDialogProps) {
  const { t } = useTranslation('admin')
  return (
    <Dialog open={idOrCode !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('inspect.title')}</DialogTitle>
          <DialogDescription>{t('inspect.description')}</DialogDescription>
        </DialogHeader>
        {idOrCode && <InspectBody key={idOrCode} idOrCode={idOrCode} onRequestCancel={onRequestCancel} />}
      </DialogContent>
    </Dialog>
  )
}

function InspectBody({ idOrCode, onRequestCancel }: { idOrCode: string; onRequestCancel: (auction: AdminAuctionDetail) => void }) {
  const { t } = useTranslation('admin')
  const result = useAsync(() => adminApi.getMonitorAuction(idOrCode), [idOrCode])

  if (result.error) return <SectionError error={result.error} onRetry={result.reload} />
  if (!result.data) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true">
        <div className="skeleton h-20" />
        <div className="skeleton h-28" />
        <div className="skeleton h-40" />
      </div>
    )
  }

  const a = result.data
  const reserve = reserveState(a)
  const extension = extensionState(a.extensionCount, a.maxExtensions)
  const settlement = a.settlement ? settlementInfo(a.settlement.status) : null

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-3">
        <span className="size-16 shrink-0 overflow-hidden rounded border border-line bg-canvas">
          {a.product.imageUrl ? (
            <img src={a.product.imageUrl} alt="" className="size-full object-cover" />
          ) : (
            <Icon name="image" className="m-4 text-[28px] text-muted" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 text-base font-semibold text-ink">{a.product.name}</p>
          <p className="m-0 font-mono text-xs text-muted">{a.code ?? a.id}</p>
          <p className="m-0 mt-1 text-xs text-muted">
            {t('inspect.seller')} <span className="font-medium text-ink">{a.seller.shopName || '—'}</span> · {t('inspect.reputation', { score: a.seller.reputationScore })}
          </p>
        </div>
        <TonePill tone="muted">{auctionCodeLabel('auctionStatus', a.status)}</TonePill>
      </div>

      {a.suspiciousFlags.length > 0 && (
        <div className="rounded border border-amber/40 bg-amber/10 p-3 text-sm text-amber-on-white" role="note">
          <p className="m-0 flex items-center gap-1.5 font-semibold">
            <Icon name="warning" className="text-[18px]" />
            {t('inspect.closerLook')}
          </p>
          <ul className="m-0 mt-1 list-disc pl-6">
            {a.suspiciousFlags.map((flag) => (
              <li key={flag}>{auctionFlagLabel(flag)}</li>
            ))}
          </ul>
        </div>
      )}

      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3 rounded border border-line p-3 text-sm sm:grid-cols-4">
        <Fact label={t('inspect.currentPrice')}>{formatMoney(a.currentPrice)}</Fact>
        <Fact label={t('inspect.startPrice')}>{formatMoney(a.startPrice)}</Fact>
        <Fact label={t('inspect.reservePrice')}>
          <span className="flex flex-col items-start gap-1">
            {a.reservePrice ? formatMoney(a.reservePrice) : '—'}
            <TonePill tone={reserve.tone}>{reserve.label}</TonePill>
          </span>
        </Fact>
        <Fact label={t('inspect.bidStep')}>{formatMoney(a.bidStep)}</Fact>
        <Fact label={t('inspect.bids')}>
          {t('inspect.bidsFrom', { count: a.bidderCount, bids: a.bidCount.toLocaleString(currentIntlLocale()), amount: a.bidderCount.toLocaleString(currentIntlLocale()) })}
        </Fact>
        <Fact label={t('inspect.antiSniping')}>
          <TonePill tone={extension.tone}>{extension.label}</TonePill>
        </Fact>
        <Fact label={t('inspect.starts')}>{formatDateTime(a.startTime)}</Fact>
        <Fact label={t('inspect.ends')}>{formatDateTime(a.endTime)}</Fact>
      </dl>

      {a.settlement && settlement && (
        <Block title={t('inspect.settlement')} icon="emoji_events">
          <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <Fact label={t('inspect.winner')}>{adminUserLabel(a.settlement.winnerFullName, a.settlement.winnerEmail, a.settlement.winnerId)}</Fact>
            <Fact label={t('inspect.finalPrice')}>{formatMoney(a.settlement.finalPrice)}</Fact>
            <Fact label={t('inspect.payment')}>
              <TonePill tone={settlement.tone}>{settlement.label}</TonePill>
            </Fact>
            <Fact label={t('inspect.payBy')}>{formatDateTime(a.settlement.paymentDeadlineAt)}</Fact>
            <Fact label={t('inspect.settled')}>{formatDateTime(a.settlement.settledAt)}</Fact>
            <Fact label={t('inspect.order')}>
              <span className="font-mono text-xs">{a.settlement.orderId ? a.settlement.orderId.slice(0, 8) : '—'}</span>
            </Fact>
          </dl>
        </Block>
      )}

      {a.cancelReason && (
        <Block title={t('inspect.cancellation')} icon="cancel">
          <p className="m-0 text-sm">
            {t('inspect.cancelledBy', { actor: auctionCodeLabel('actorType', a.cancelActorType).toLowerCase() })} <span className="text-ink">{a.cancelReason}</span>
          </p>
        </Block>
      )}

      <Block title={t('inspect.bidsTitle', { count: a.bids.length })} icon="gavel">
        {a.bids.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('inspect.noBids')}</p>
        ) : (
          <div className="max-h-64 overflow-auto rounded border border-line">
            <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
              <thead className="sticky top-0 bg-canvas text-xs text-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t('inspect.colTime')}</th>
                  <th className="px-3 py-2 font-semibold">{t('inspect.colBidder')}</th>
                  <th className="px-3 py-2 text-right font-semibold">{t('inspect.colAmount')}</th>
                  <th className="px-3 py-2 font-semibold">{t('inspect.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {a.bids.map((bid) => (
                  <tr key={bid.id} className="border-t border-line">
                    <td className="px-3 py-2 whitespace-nowrap text-muted">{formatDateTime(bid.bidTime)}</td>
                    <td className="px-3 py-2">
                      <p className="m-0 font-medium text-ink">{bid.bidderFullName || adminUserLabel(null, null, bid.bidderId)}</p>
                      {bid.bidderEmail && <p className="m-0 text-xs text-muted">{bid.bidderEmail}</p>}
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{formatMoney(bid.amount)}</td>
                    <td className="px-3 py-2">
                      <TonePill tone={bid.status === 'WINNING' ? 'ok' : 'muted'}>{auctionCodeLabel('bidStatus', bid.status)}</TonePill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Block>

      {a.extensions.length > 0 && (
        <Block title={t('inspect.antiSnipingTitle', { count: a.extensions.length })} icon="timer">
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
            {a.extensions.map((ext) => (
              <li key={ext.id} className="flex flex-wrap items-center gap-x-2 text-muted">
                <span className="font-semibold text-ink tabular-nums">{formatExtension(ext.extensionSeconds)}</span>
                <span>
                  {formatDateTime(ext.oldEndAt)} → {formatDateTime(ext.newEndAt)}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      )}

      <Block title={t('inspect.statusHistory')} icon="history">
        {a.statusHistory.length === 0 ? (
          <p className="m-0 text-sm text-muted">{t('inspect.noHistory')}</p>
        ) : (
          <ol className="m-0 flex list-none flex-col gap-2 p-0 text-sm">
            {a.statusHistory.map((h) => (
              <li key={h.id} className="flex flex-col gap-0.5 border-l-2 border-line pl-3">
                <span className="font-medium text-ink">
                  {h.fromStatus ? `${auctionCodeLabel('auctionStatus', h.fromStatus)} → ` : ''}
                  {auctionCodeLabel('auctionStatus', h.toStatus)}
                </span>
                <span className="text-xs text-muted">
                  {formatDateTime(h.createdAt)} · {t('inspect.by', { actor: auctionCodeLabel('actorType', h.actorType).toLowerCase() })}
                  {h.reason ? ` · ${h.reason}` : ''}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Block>

      <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
        <Button asChild variant="secondary" size="sm">
          <Link to={ROUTES.auction(a.code ?? a.id)}>{t('inspect.openPage')}</Link>
        </Button>
        {canAdminCancel(a.status) && (
          <Button variant="destructive" size="sm" onClick={() => onRequestCancel(a)}>
            {t('inspect.cancelAuction')}
          </Button>
        )}
      </div>
    </div>
  )
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="m-0 font-medium text-ink tabular-nums">{children}</dd>
    </div>
  )
}

function Block({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 flex items-center gap-1.5 text-sm font-semibold text-ink">
        <Icon name={icon} className="text-[18px] text-muted" />
        {title}
      </h3>
      {children}
    </section>
  )
}
