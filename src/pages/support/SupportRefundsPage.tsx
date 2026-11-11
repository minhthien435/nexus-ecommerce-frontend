import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { supportApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import ReasonDialog from '@/components/support/ReasonDialog'
import RefundPayee from '@/components/support/RefundPayee'
import RefundTransferDialog from '@/components/support/RefundTransferDialog'
import { Button } from '@/components/ui/button'
import { formatOrderDate } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { REFUND_STATUS } from '@/constants/support'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { ConfirmRefundBody, OrderRefund, OrderRefundStatus } from '@/types'
import { formatMoney } from '@/utils/format'
import { supportErrorText } from '@/utils/supportErrors'

const LIMIT = 20
const TABS: { status: OrderRefundStatus | null; label: string }[] = [
  { status: null, label: 'All' },
  { status: 'REQUESTED', label: 'Requested' },
  { status: 'PROCESSING', label: 'Processing' },
  { status: 'COMPLETED', label: 'Refunded' },
  { status: 'REJECTED', label: 'Rejected' },
]
const REJECT_REASONS = ['Buyer was already refunded', 'Payment never reached Nexus', 'Duplicate refund request']

// /support/refunds (FE-03): quy trình hoàn tiền của BE (OrderRefundService, Khoa). Đơn đã trả tiền bị huỷ → yêu cầu REQUESTED.
// Support bấm Start (→ PROCESSING), chuyển khoản xong thì Mark as transferred (mã giao dịch → COMPLETED, đơn REFUNDED),
// hoặc Reject (lý do → REJECTED). Mỗi thao tác 1 request, dùng luôn bản ghi BE trả để sửa đúng dòng đó.
export default function SupportRefundsPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [busyId, setBusyId] = useState<string | null>(null)
  const [transferring, setTransferring] = useState<OrderRefund | null>(null)
  const [rejecting, setRejecting] = useState<OrderRefund | null>(null)
  const status = (params.get('status') as OrderRefundStatus) || null
  const page = Number(params.get('page')) || 1
  const result = useAsync(
    () => supportApi.listRefunds({ status: status ?? undefined, page, limit: LIMIT }),
    [status, page],
  )

  const setQuery = (next: { status?: OrderRefundStatus | null; page?: number }) => {
    const search = new URLSearchParams()
    const nextStatus = 'status' in next ? next.status : status
    if (nextStatus) search.set('status', nextStatus)
    if (next.page && next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  // Sửa đúng dòng vừa đổi; đang lọc theo trạng thái mà dòng đó sang trạng thái khác thì bỏ khỏi danh sách
  const apply = (updated: OrderRefund) =>
    result.setData((current) => {
      if (!current) return current
      // Bản ghi BE trả sau thao tác không có orderNumber / buyerName / source: giữ lại từ dòng cũ
      if (!status || updated.status === status)
        return { ...current, items: current.items.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)) }
      const totalItems = Math.max(0, current.meta.totalItems - 1)
      return { items: current.items.filter((r) => r.id !== updated.id), meta: { ...current.meta, totalItems } }
    })

  const run = async (refund: OrderRefund, action: () => Promise<OrderRefund>, success: string, failure: string) => {
    setBusyId(refund.id)
    try {
      apply(await action())
      showToast({ type: 'success', title: success, message: refund.refundCode })
    } catch (error) {
      showToast({ type: 'error', title: failure, message: supportErrorText(error) })
      throw error
    } finally {
      setBusyId(null)
    }
  }

  const start = (refund: OrderRefund) =>
    run(refund, () => supportApi.processRefund(refund.id), 'Refund in progress', 'Could not start the refund').catch(
      () => {},
    )
  const confirm = (body: ConfirmRefundBody) =>
    transferring
      ? run(
          transferring,
          () => supportApi.confirmRefund(transferring.id, body),
          'Refund completed',
          'Could not complete the refund',
        )
      : Promise.resolve()
  const reject = (reason: string) =>
    rejecting
      ? run(
          rejecting,
          () => supportApi.rejectRefund(rejecting.id, { reason }),
          'Refund rejected',
          'Could not reject the refund',
        )
      : Promise.resolve()

  // BE trả kèm mã đơn (977e509): mở thẳng trang theo mã đơn, id truyền qua state. Thiếu mã đơn thì lấy chi tiết đơn trước
  const openOrder = async (refund: OrderRefund) => {
    if (refund.orderNumber) return navigate(ROUTES.supportOrder(refund.orderNumber), { state: { id: refund.orderId } })
    setBusyId(refund.id)
    try {
      const order = await supportApi.getOrder(refund.orderId)
      navigate(ROUTES.supportOrder(order.orderNumber), { state: { id: order.id } })
    } catch (error) {
      showToast({ type: 'error', title: 'Could not open the order', message: supportErrorText(error) })
      setBusyId(null)
    }
  }

  const data = result.data
  const items = data?.items ?? []

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="m-0 text-xs text-muted">Support desk</p>
        <h1 className="m-0 text-2xl font-semibold">Refunds</h1>
        <p className="m-0 mt-0.5 text-sm text-muted">
          Refund requests are created when a paid order is cancelled or a dispute is approved. Transfer the money to the
          buyer&apos;s account shown on each request, then record the bank reference.
        </p>
      </header>

      <nav aria-label="Refund status" className="flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((tab) => {
          const active = tab.status === status
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => setQuery({ status: tab.status, page: 1 })}
              aria-current={active ? 'page' : undefined}
              className={cn(
                '-mb-px cursor-pointer border-0 border-b-2 bg-transparent px-3 py-2 text-sm font-medium whitespace-nowrap',
                active ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              {tab.label}
            </button>
          )
        })}
      </nav>

      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="payments"
          title={status ? `No ${REFUND_STATUS[status].label.toLowerCase()} refunds` : 'No refund requests'}
          description="Refund requests appear here when a paid order is cancelled."
        />
      ) : (
        <>
          <ul
            className={cn('m-0 flex list-none flex-col gap-3 p-0 transition-opacity', result.loading && 'opacity-60')}
          >
            {items.map((refund) => {
              const info = REFUND_STATUS[refund.status]
              const open = refund.status === 'REQUESTED' || refund.status === 'PROCESSING'
              const busy = busyId === refund.id
              return (
                <li
                  key={refund.id}
                  className="flex flex-col gap-3 rounded border border-line bg-surface p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink">{refund.refundCode}</span>
                      <span className={cn('rounded-full border px-2 py-0.5 text-xs font-semibold', info.pill)}>
                        {info.label}
                      </span>
                      <span className="text-base font-semibold tabular-nums">
                        {formatMoney(refund.amount, refund.currency)}
                      </span>
                      {refund.source && (
                        <span className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[11px] font-semibold text-muted">
                          {refund.source === 'DISPUTE' ? 'From dispute' : 'From cancellation'}
                        </span>
                      )}
                    </div>
                    {(refund.orderNumber || refund.buyerName) && (
                      <p className="m-0 text-xs text-muted">
                        {refund.orderNumber && (
                          <span className="font-mono font-semibold text-ink">{refund.orderNumber}</span>
                        )}
                        {refund.orderNumber && refund.buyerName && ' · '}
                        {refund.buyerName}
                      </p>
                    )}
                    <p className="m-0 text-sm break-words text-ink">{refund.reason}</p>
                    <p className="m-0 text-xs text-muted">
                      Requested {formatOrderDate(refund.createdAt)} · Paid via {refund.paymentCarrier}
                      {refund.processedAt && ` · Updated ${formatOrderDate(refund.processedAt)}`}
                    </p>
                    {/* Còn phải chuyển tiền: hiện tài khoản người mua (hoặc đang chờ người mua nhập) */}
                    {open && <RefundPayee refund={refund} className="mt-1 max-w-md" />}
                    {refund.status === 'COMPLETED' && (
                      <p className="m-0 text-xs text-ink">
                        Bank reference <span className="font-mono font-semibold">{refund.bankReferenceCode}</span>
                        {refund.notes && <span className="text-muted"> · {refund.notes}</span>}
                      </p>
                    )}
                    {refund.status === 'REJECTED' && refund.notes && (
                      <p className="m-0 text-xs text-danger">Rejected: {refund.notes}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openOrder(refund)} disabled={busy}>
                      View order
                    </Button>
                    {refund.status === 'REQUESTED' && (
                      <Button variant="secondary" size="sm" onClick={() => start(refund)} disabled={busy}>
                        <Icon
                          name={busy ? 'progress_activity' : 'play_arrow'}
                          className={cn('text-[18px]', busy && 'animate-spin')}
                        />
                        Start
                      </Button>
                    )}
                    {open && (
                      <>
                        {/* Khiếu nại đã chấp thuận hoàn tiền: không reject được nữa, chỉ còn chuyển khoản */}
                        {refund.source !== 'DISPUTE' && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setRejecting(refund)}
                            disabled={busy}
                            className="text-danger hover:not-disabled:border-danger hover:not-disabled:text-danger"
                          >
                            Reject
                          </Button>
                        )}
                        <Button size="sm" onClick={() => setTransferring(refund)} disabled={busy}>
                          <Icon name="check_circle" className="text-[18px]" />
                          Mark as transferred
                        </Button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          <Pagination meta={data.meta} onPageChange={(next) => setQuery({ page: next })} />
        </>
      )}

      <RefundTransferDialog
        refund={transferring}
        onOpenChange={(open) => !open && setTransferring(null)}
        onSubmit={confirm}
      />
      <ReasonDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && setRejecting(null)}
        title={`Reject refund ${rejecting?.refundCode ?? ''}?`}
        description="The buyer will not receive this refund. Only reject when the money has already been returned or was never paid."
        label="Reason"
        presets={REJECT_REASONS}
        maxLength={500}
        confirmLabel="Reject refund"
        busyLabel="Rejecting…"
        icon="cancel"
        destructive
        onSubmit={reject}
      />
    </div>
  )
}
