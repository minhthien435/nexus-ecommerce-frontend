import { useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { ApiError, supportApi } from '@/api'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import ShipmentCard from '@/components/orders/ShipmentCard'
import ReasonDialog from '@/components/support/ReasonDialog'
import { Button } from '@/components/ui/button'
import { PAYMENT_METHOD_LABELS } from '@/constants/business'
import { formatOrderDate, ORDER_STATUS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShippingAddressText } from '@/hooks/useShippingAddressText'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { OrderStatus, SupportOrderDetail, SupportOrderHistoryEntry } from '@/types'
import { formatMoney } from '@/utils/format'
import { supportErrorText } from '@/utils/supportErrors'

/** BE chỉ cho Support huỷ đơn ở 3 trạng thái này (OrderCancelService) */
const CANCELLABLE: OrderStatus[] = ['PENDING_PAYMENT', 'PAID', 'PROCESSING']
const DELIVER_REASONS = ['Buyer confirmed by phone that the parcel arrived', 'GHN driver confirmed delivery, tracking was not updated', 'Proof of delivery photo received from GHN']
const CANCEL_REASONS = ['Shop is out of stock', 'Buyer asked to cancel', 'Item lost or damaged before shipping', 'Suspected fraud', 'Duplicate order']

/** Lý do BE ghi bằng mã → câu cho nhân viên; câu do người dùng nhập giữ nguyên */
const REASON_CODES: Record<string, string> = {
  PAYMENT_HOLD_EXPIRED: 'Not paid within 15 minutes',
  CANCELLED_BY_BUYER: 'Cancelled by the buyer',
  CHECKOUT_CANCELLED_BY_BUYER: 'Cancelled by the buyer before paying',
  CANCELLED_BY_SELLER: 'Cancelled by the shop',
}
const reasonText = (reason: string | null) => {
  if (!reason) return null
  if (reason.startsWith('REFUND_COMPLETED')) return 'Refund transferred to the buyer'
  // Khiếu nại (BE ghi "DISPUTE_ACCEPTED:<id dispute>"): không hiện id
  if (reason.startsWith('DISPUTE_ACCEPTED')) return 'Dispute approved: the buyer will be refunded'
  if (reason.startsWith('DISPUTE_REJECTED')) return 'Dispute rejected: payment released to the shop'
  return REASON_CODES[reason] ?? (/^[A-Z0-9_]+$/.test(reason) ? null : reason)
}

interface LocationState {
  id?: string
}

// /support/orders/:code (FE-03): chi tiết 1 đơn cho Support. URL là mã đơn (không lộ id): mở từ danh sách thì id có sẵn
// trong state (1 request); mở thẳng link / tải lại trang thì tìm id theo mã đơn trước (GET danh sách q=mã) rồi mới lấy chi tiết.
export default function SupportOrderDetailPage() {
  const { code = '' } = useParams()
  const state = useLocation().state as LocationState | null
  const result = useAsync(async () => {
    if (state?.id) return supportApi.getOrder(state.id)
    const { items } = await supportApi.listOrders({ q: code, limit: 5 })
    const match = items.find((o) => o.orderNumber === code)
    if (!match) throw new ApiError({ statusCode: 404, errorCode: 'ORDER_NOT_FOUND', message: `We could not find order ${code}.` })
    return supportApi.getOrder(match.id)
  }, [code])

  return (
    <div className="flex flex-col gap-4">
      <Link to={ROUTES.supportOrders} className="inline-flex w-fit items-center gap-1 text-sm text-muted no-underline hover:text-action">
        <Icon name="chevron_left" className="text-[18px]" />
        All orders
      </Link>
      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !result.data ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <div className="skeleton h-20 rounded" />
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="skeleton h-80 rounded" />
            <div className="skeleton h-80 rounded" />
          </div>
        </div>
      ) : (
        <OrderView order={result.data} onChange={(next) => result.setData(() => next)} />
      )}
    </div>
  )
}

function OrderView({ order, onChange }: { order: SupportOrderDetail; onChange: (next: SupportOrderDetail) => void }) {
  const { showToast } = useToast()
  const [cancelKey, setCancelKey] = useState<string | null>(null)
  const [delivering, setDelivering] = useState(false)
  const [refundCreated, setRefundCreated] = useState(false)
  const status = ORDER_STATUS[order.status]
  const canCancel = CANCELLABLE.includes(order.status)
  const address = order.shippingAddress
  const addressText = useShippingAddressText(
    address
      ? {
          recipientName: address.recipientName,
          recipientPhone: address.recipientPhone,
          fullAddress: address.addressLine,
          provinceCode: address.provinceCode,
          districtCode: address.districtCode,
          wardCode: address.wardCode,
        }
      : null,
  )

  // 1 request: dùng luôn kết quả BE trả (trạng thái + giờ huỷ), thêm dòng lịch sử tại chỗ, không tải lại đơn
  // GHN không báo về (sandbox / sự cố): Support xác nhận đã giao, bắt đầu 72 giờ khiếu nại. 1 request, dùng luôn kết quả BE
  const markDelivered = async (reason: string) => {
    try {
      const result = await supportApi.markDelivered(order.id, { reason })
      onChange({
        ...order,
        status: result.status,
        updatedAt: result.updatedAt,
        statusHistory: [...order.statusHistory, { fromStatus: order.status, toStatus: result.status, reason, changedBy: 'support', createdAt: result.deliveredAt }],
      })
      showToast({ type: 'success', title: 'Marked as delivered', message: 'The buyer now has 72 hours to report a problem.' })
    } catch (error) {
      showToast({ type: 'error', title: 'Could not mark the order as delivered', message: supportErrorText(error) })
      throw error
    }
  }

  const cancel = async (reason: string) => {
    try {
      const result = await supportApi.cancelOrder(order.id, { reason, idempotencyKey: cancelKey ?? crypto.randomUUID() })
      onChange({
        ...order,
        status: result.status,
        updatedAt: result.cancelledAt,
        statusHistory: [...order.statusHistory, { fromStatus: result.previousStatus, toStatus: result.status, reason: result.reason, changedBy: 'support', createdAt: result.cancelledAt }],
      })
      setRefundCreated(Boolean(result.refund))
      showToast({
        type: 'success',
        title: 'Order cancelled',
        message: result.refund ? 'Items went back to stock and a refund request was created.' : 'Items went back to stock.',
      })
    } catch (error) {
      showToast({ type: 'error', title: 'Could not cancel the order', message: supportErrorText(error) })
      throw error
    }
  }

  // Bước khiếu nại / hoàn tiền luôn do nhân viên làm (tài khoản test có thể vừa là shop vừa là Admin)
  const actor = (entry: SupportOrderHistoryEntry) =>
    /^(DISPUTE_|REFUND_)/.test(entry.reason ?? '')
      ? 'Nexus staff'
      : !entry.changedBy
        ? 'System'
        : entry.changedBy === order.buyerId
          ? 'Buyer'
          : entry.changedBy === order.sellerId
            ? 'Shop'
            : 'Nexus staff'

  return (
    <>
      <header className="flex flex-wrap items-start justify-between gap-3 rounded border border-line bg-surface p-4 sm:p-5">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="m-0 text-xs text-muted">Order</p>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="m-0 font-mono text-xl font-semibold sm:text-2xl">{order.orderNumber}</h1>
            <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold', status.pill)}>
              <Icon name={status.icon} className="text-[14px]" />
              {status.label}
            </span>
          </div>
          <p className="m-0 text-sm text-muted">
            Placed {formatOrderDate(order.createdAt)} · Updated {formatOrderDate(order.updatedAt)}
          </p>
        </div>
        {order.status === 'SHIPPED' && (
          <Button onClick={() => setDelivering(true)}>
            <Icon name="check_circle" className="text-[18px]" />
            Mark as delivered
          </Button>
        )}
        {canCancel && (
          <Button variant="secondary" onClick={() => setCancelKey(crypto.randomUUID())} className="text-danger hover:not-disabled:border-danger hover:not-disabled:text-danger">
            <Icon name="cancel" className="text-[18px]" />
            Cancel order
          </Button>
        )}
      </header>

      {refundCreated && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded border border-amber/40 bg-amber/10 px-4 py-3 text-sm">
          <span className="flex items-center gap-2 text-ink">
            <Icon name="replay" className="text-[18px] text-amber-on-white" />
            The buyer had already paid, so a full refund request was created.
          </span>
          <Button asChild size="sm" variant="secondary">
            <Link to={ROUTES.supportRefunds}>Go to refunds</Link>
          </Button>
        </div>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Items" icon="inventory_2">
            <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
              {order.items.map((item) => {
                const variant = Object.entries(item.skuAttributes ?? {})
                  .filter(([key]) => key !== 'variant')
                  .map(([, value]) => value)
                  .join(' / ')
                return (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-medium text-ink">{item.productName}</p>
                      <p className="m-0 text-xs text-muted">
                        {variant && `${variant} · `}
                        {formatMoney(item.unitPrice, order.currency)} × {item.quantity}
                      </p>
                    </div>
                    <p className="m-0 text-sm font-semibold tabular-nums">{formatMoney(item.lineTotal, order.currency)}</p>
                  </li>
                )
              })}
            </ul>
            <dl className="m-0 mt-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
              <dt className="text-muted">Subtotal</dt>
              <dd className="m-0 text-right tabular-nums">{formatMoney(order.subtotal, order.currency)}</dd>
              <dt className="text-muted">Shipping</dt>
              <dd className="m-0 text-right tabular-nums">{formatMoney(order.shippingFee, order.currency)}</dd>
              {order.discountAmount > 0 && (
                <>
                  <dt className="text-muted">Discount</dt>
                  <dd className="m-0 text-right tabular-nums">−{formatMoney(order.discountAmount, order.currency)}</dd>
                </>
              )}
              {order.tax > 0 && (
                <>
                  <dt className="text-muted">Tax</dt>
                  <dd className="m-0 text-right tabular-nums">{formatMoney(order.tax, order.currency)}</dd>
                </>
              )}
              <dt className="font-semibold text-ink">Total</dt>
              <dd className="m-0 text-right font-semibold tabular-nums">{formatMoney(order.total, order.currency)}</dd>
            </dl>
          </Card>

          <Card title="Status history" icon="history">
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {[...order.statusHistory].reverse().map((entry, i) => {
                const info = ORDER_STATUS[entry.toStatus]
                const reason = reasonText(entry.reason)
                return (
                  <li key={`${entry.createdAt}-${i}`} className="flex gap-3">
                    <span className={cn('mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border', info.pill)}>
                      <Icon name={info.icon} className="text-[16px]" />
                    </span>
                    <div className="min-w-0">
                      <p className="m-0 text-sm font-semibold text-ink">{info.label}</p>
                      <p className="m-0 text-xs text-muted">
                        {formatOrderDate(entry.createdAt)} · {actor(entry)}
                      </p>
                      {reason && <p className="m-0 mt-0.5 text-sm break-words text-ink">{reason}</p>}
                    </div>
                  </li>
                )
              })}
              <li className="flex gap-3">
                <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full border border-line bg-canvas text-muted">
                  <Icon name="receipt_long" className="text-[16px]" />
                </span>
                <div>
                  <p className="m-0 text-sm font-semibold text-ink">Order placed</p>
                  <p className="m-0 text-xs text-muted">{formatOrderDate(order.createdAt)} · Buyer</p>
                </div>
              </li>
            </ol>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          <Card title="Buyer" icon="person">
            {order.buyer ? (
              <Lines
                rows={[
                  [order.buyer.fullName, 'font-semibold'],
                  [order.buyer.email],
                  [order.buyer.phone ?? 'No phone number'],
                  order.buyer.status !== 'ACTIVE' ? [`Account ${order.buyer.status.toLowerCase()}`, 'text-danger font-medium'] : null,
                ]}
              />
            ) : (
              <p className="m-0 text-sm text-muted">This account was deleted.</p>
            )}
          </Card>

          <Card title="Shop" icon="storefront">
            {order.sellerShop ? (
              <Lines rows={[[order.sellerShop.name, 'font-semibold'], order.sellerShop.status !== 'ACTIVE' ? [`Shop ${order.sellerShop.status.toLowerCase()}`, 'text-danger font-medium'] : null]} />
            ) : (
              <p className="m-0 text-sm text-muted">This shop is no longer available.</p>
            )}
          </Card>

          <Card title="Payment" icon="payments">
            <Lines
              rows={[
                [order.paymentMethod ? PAYMENT_METHOD_LABELS[order.paymentMethod] : 'Unknown method', 'font-semibold'],
                order.payment ? [`${order.payment.provider} · ${order.payment.status.toLowerCase()} · ${formatMoney(order.payment.amount, order.payment.currency)}`] : ['No online payment'],
                order.payment ? [`Updated ${formatOrderDate(order.payment.updatedAt)}`, 'text-xs text-muted'] : null,
              ]}
            />
          </Card>

          <Card title="Delivery" icon="location_on">
            {address ? (
              <Lines rows={[[address.recipientName, 'font-semibold'], [address.recipientPhone], [addressText ?? address.addressLine, 'text-muted']]} />
            ) : (
              <p className="m-0 text-sm text-muted">No delivery address.</p>
            )}
            <ShipmentCard
              shipment={{ carrierName: order.carrierName, trackingCode: order.trackingCode, note: null }}
              status={order.status}
              paymentMethod={order.paymentMethod}
              history={order.statusHistory}
              createdAt={order.createdAt}
              updatedAt={order.updatedAt}
              shippedAt={order.statusHistory.findLast((h) => h.toStatus === 'SHIPPED')?.createdAt}
              className="mt-3"
            />
          </Card>
        </aside>
      </div>

      <ReasonDialog
        open={delivering}
        onOpenChange={setDelivering}
        title={`Mark ${order.orderNumber} as delivered?`}
        description="Use this only when the parcel has reached the buyer but GHN did not update the tracking. The 72-hour return window starts now."
        label="How did you confirm the delivery?"
        presets={DELIVER_REASONS}
        minLength={5}
        maxLength={500}
        confirmLabel="Mark as delivered"
        busyLabel="Saving…"
        icon="check_circle"
        onSubmit={markDelivered}
      />

      <ReasonDialog
        open={Boolean(cancelKey)}
        onOpenChange={(open) => !open && setCancelKey(null)}
        title={`Cancel order ${order.orderNumber}?`}
        description={
          order.status === 'PENDING_PAYMENT'
            ? 'The items go back on sale. The buyer has not paid yet, so no refund is needed.'
            : 'The items go back on sale. If the buyer has paid online, a full refund request is created for the refunds team.'
        }
        label="Reason (the buyer and the shop can see this)"
        presets={CANCEL_REASONS}
        maxLength={1000}
        confirmLabel="Cancel order"
        busyLabel="Cancelling…"
        icon="cancel"
        destructive
        onSubmit={cancel}
      />
    </>
  )
}

function Card({ title, icon, children }: { title: string; icon: string; children: ReactNode }) {
  return (
    <section className="rounded border border-line bg-surface p-4">
      <h2 className="m-0 mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
        <Icon name={icon} className="text-[18px] text-muted" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Lines({ rows }: { rows: ([string] | [string, string] | null)[] }) {
  return (
    <div className="flex flex-col gap-0.5 text-sm">
      {rows.filter((row) => row !== null).map(([text, className], i) => (
        <p key={i} className={cn('m-0 break-words text-ink', className)}>
          {text}
        </p>
      ))}
    </div>
  )
}
