import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { isApiError, sellerOrdersApi, toApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { OrderStatusPill } from '@/components/orders/OrderParts'
import ShipmentCard from '@/components/orders/ShipmentCard'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import ShipOrderModal from '@/components/seller/ShipOrderModal'
import { Button } from '@/components/ui/button'
import { PAYMENT_METHOD_LABELS } from '@/constants/business'
import { formatOrderDate } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShippingAddressText } from '@/hooks/useShippingAddressText'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { OrderStatus, SellerOrderDetail, SellerOrderHistoryEntry, SellerOrderItem, SellerOrderStatusUpdate } from '@/types'
import { formatMoney } from '@/utils/format'
import { buildShipmentReason, parseShipmentReason, shipmentOf } from '@/utils/shipment'

const CARD = 'rounded border border-line bg-surface'

/**
 * FE-FAST-03: chi tiết 1 đơn của shop (/seller/orders/:id) (Nguyên).
 *
 * API (sellerOrdersApi, src/api/sellerOrders.api.ts):
 * - Vào trang: 1 request GET /commerce/seller/orders/:id (getOrder) qua useAsync
 * - Confirm (PAID → PROCESSING): PATCH /commerce/seller/orders/:id/confirm (confirmOrder)
 * - Ship (PROCESSING → SHIPPED): PATCH /commerce/seller/orders/:id/ship, gọi trong ShipOrderModal (FE-FAST-04, Thảo)
 * Sau Confirm / Ship dùng luôn response để sửa đơn đang hiện (setData của useAsync), không GET lại.
 */
export default function SellerOrderDetailPage() {
  const { id = '' } = useParams()
  const { showToast } = useToast()
  const order = useAsync(() => sellerOrdersApi.getOrder(id), [id])
  const [confirming, setConfirming] = useState(false)
  const [shipOpen, setShipOpen] = useState(false)

  // Thêm 1 dòng lịch sử + đổi trạng thái tại chỗ (BE chỉ trả { orderId, status, updatedAt, ... })
  const applyUpdate = (result: SellerOrderStatusUpdate, reason: string | null) =>
    order.setData((current) =>
      current
        ? {
            ...current,
            status: result.status,
            updatedAt: result.updatedAt,
            // Ship trả đơn vị + mã vận đơn vừa lưu vào đơn (BE 8a53c4a); confirm thì không có
            ...(result.trackingCode !== undefined && { trackingCode: result.trackingCode }),
            ...(result.carrierName !== undefined && { carrierName: result.carrierName }),
            history: [...current.history, { fromStatus: current.status, toStatus: result.status, reason, createdAt: result.updatedAt }],
          }
        : current,
    )

  const confirm = async () => {
    const current = order.data
    if (!current || confirming) return
    setConfirming(true)
    try {
      const result = await sellerOrdersApi.confirmOrder(current.id)
      applyUpdate(result, null)
      showToast({ type: 'success', title: 'Order confirmed', message: `Order #${current.orderCode} moved to Processing. Pack the items next.` })
    } catch (e) {
      showToast({ type: 'error', title: 'Could not confirm the order', message: toApiError(e).message })
    } finally {
      setConfirming(false)
    }
  }

  // ShipOrderModal đã gọi API và hiện toast, ở đây chỉ cập nhật màn hình
  const onShipped = (result: SellerOrderStatusUpdate) =>
    applyUpdate(result, buildShipmentReason({ carrierName: result.carrierName, trackingCode: result.trackingCode }))

  const data = order.data
  const notFound = order.error && isApiError(order.error) && (order.error.statusCode === 404 || order.error.statusCode === 400)

  return (
    <div className="flex flex-col gap-4 pb-12">
      <Link
        to={ROUTES.sellerOrders}
        className="inline-flex w-fit items-center gap-1.5 text-xs sm:text-sm font-medium text-muted transition-colors hover:text-action cursor-pointer"
      >
        <ArrowLeft className="size-4" />
        Back to orders
      </Link>

      {notFound ? (
        <div className={cn(CARD, 'p-8')}>
          <EmptyState
            icon="receipt_long"
            title="Order not found"
            description="This order does not exist or belongs to another shop."
            action={
              <Button asChild>
                <Link to={ROUTES.sellerOrders}>Back to orders</Link>
              </Button>
            }
          />
        </div>
      ) : order.error ? (
        <SectionError error={order.error} onRetry={order.reload} />
      ) : !data ? (
        <DetailSkeleton />
      ) : (
        <>
          <OrderHeader order={data} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-4">
              <ProgressCard order={data} confirming={confirming} onConfirm={confirm} onShip={() => setShipOpen(true)} />
              <ItemsCard items={data.items} />
              <PaymentCard order={data} />
            </div>
            <div className="flex min-w-0 flex-col gap-4">
              <CustomerCard order={data} />
              <HistoryCard order={data} />
            </div>
          </div>

          <ShipOrderModal
            order={{
              id: data.id,
              orderCode: data.orderCode,
              buyerName: data.shippingAddress?.recipientName,
              recipientPhone: data.shippingAddress?.recipientPhone,
              recipientAddress: data.shippingAddress?.addressLine,
              totalAmount: data.totalAmount,
              currency: data.currency,
            }}
            open={shipOpen}
            onOpenChange={setShipOpen}
            onShipped={onShipped}
          />
        </>
      )}
    </div>
  )
}

interface ActionProps {
  order: SellerOrderDetail
  confirming: boolean
  onConfirm: () => void
  onShip: () => void
}

/** Nút chính theo trạng thái: PAID → Confirm, PROCESSING → Ship. Trạng thái khác không có nút */
function PrimaryAction({ order, confirming, onConfirm, onShip, className }: ActionProps & { className?: string }) {
  if (order.status === 'PAID') {
    return (
      <Button onClick={onConfirm} disabled={confirming} className={className}>
        <Icon name={confirming ? 'progress_activity' : 'task_alt'} className={cn('text-[18px]', confirming && 'animate-spin')} />
        {confirming ? 'Confirming...' : 'Confirm order'}
      </Button>
    )
  }
  if (order.status === 'PROCESSING') {
    return (
      <Button onClick={onShip} className={className}>
        <Icon name="local_shipping" className="text-[18px]" />
        Ship order
      </Button>
    )
  }
  return null
}

function OrderHeader({ order }: { order: SellerOrderDetail }) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="m-0 font-mono text-xl font-bold tracking-tight text-ink sm:text-2xl">Order #{order.orderCode}</h1>
          <OrderStatusPill status={order.status} />
        </div>
        <p className="m-0 text-[13px] text-muted">
          Placed <span className="text-ink tabular-nums">{formatOrderDate(order.createdAt)}</span>
          {order.paymentMethod && (
            <>
              {' · '}
              <span className="text-ink">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</span>
            </>
          )}
        </p>
      </div>
    </header>
  )
}

// ---- Tiến trình (stepper ngang) + ô vận chuyển ----

interface Step {
  status: OrderStatus
  title: string
}

const SELLER_FLOW: Step[] = [
  { status: 'PENDING_PAYMENT', title: 'Order placed' },
  { status: 'PAID', title: 'Paid' },
  { status: 'PROCESSING', title: 'Confirmed' },
  { status: 'SHIPPED', title: 'Shipped' },
  { status: 'DELIVERED', title: 'Delivered' },
]

/** Câu hướng dẫn seller ở từng trạng thái */
const NEXT_STEP: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Waiting for the buyer to pay. You can confirm once the payment arrives.',
  PAID: 'Payment received. Confirm the order to start packing.',
  PROCESSING: 'Pack the items, then hand the parcel over to a carrier and enter the tracking code.',
  SHIPPED: 'The parcel is on its way. The buyer can see the carrier and tracking code.',
  DELIVERED: 'The parcel has been delivered to the buyer.',
  COMPLETED: 'The order is complete and the payment has been released to your shop.',
  PAYMENT_FAILED: 'The payment failed. No action is needed.',
  CANCELLED: 'This order was cancelled. No action is needed.',
  REFUND_REQUESTED: 'This order was cancelled and Nexus Support is refunding the buyer.',
  REFUNDED: 'This order was cancelled and the buyer has been refunded.',
}

const shippedEntry = (history: SellerOrderHistoryEntry[]) => history.findLast((h) => h.toStatus === 'SHIPPED')

function ProgressCard(props: ActionProps) {
  const { order } = props
  // COD: BE tạo đơn thẳng ở PROCESSING, không có bước Paid
  const flow = order.paymentMethod === 'COD' ? SELLER_FLOW.filter((s) => s.status !== 'PAID') : SELLER_FLOW
  const timeOf = (status: OrderStatus) =>
    order.history.findLast((h) => h.toStatus === status)?.createdAt ?? (status === 'PENDING_PAYMENT' ? order.createdAt : undefined)
  const cancelled = order.status === 'CANCELLED'
  const currentIndex = flow.findIndex((s) => s.status === order.status)
  const shipped = shippedEntry(order.history)
  const shipment = shipmentOf(order, shipped?.reason)

  return (
    <section aria-labelledby="progress-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="progress-title" className="m-0 text-base font-semibold text-ink">
            Order progress
          </h2>
          <p className="m-0 text-[13px] text-muted">{NEXT_STEP[order.status]}</p>
        </div>
        <PrimaryAction {...props} className="max-sm:w-full" />
      </div>

      {cancelled ? (
        <div className="mt-4 flex items-center gap-2 rounded border border-danger/30 bg-danger/5 px-3 py-2.5 text-sm text-danger">
          <Icon name="cancel" className="text-[18px]" />
          Cancelled {timeOf('CANCELLED') ? `on ${formatOrderDate(timeOf('CANCELLED')!)}` : ''}
        </div>
      ) : (
        <ol className="m-0 mt-5 grid list-none p-0" style={{ gridTemplateColumns: `repeat(${flow.length}, minmax(0, 1fr))` }}>
          {flow.map((step, i) => {
            const state = i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming'
            const time = state === 'upcoming' ? undefined : timeOf(step.status)
            return (
              <li key={step.status} className="relative flex flex-col items-center gap-1.5 text-center" aria-current={state === 'current' ? 'step' : undefined}>
                {i > 0 && (
                  <span
                    className={cn('absolute top-3.5 right-1/2 h-0.5 w-full -translate-x-3.5', i <= currentIndex ? 'bg-success/60' : 'bg-line')}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={cn(
                    'relative z-[1] flex size-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                    state === 'done' && 'bg-success text-white',
                    state === 'current' && 'bg-action text-white ring-4 ring-brand-tint',
                    state === 'upcoming' && 'border-2 border-line bg-surface text-muted',
                  )}
                  aria-hidden="true"
                >
                  {state === 'done' ? <Icon name="check" className="text-[16px]" /> : i + 1}
                </span>
                <span className={cn('text-[11px] font-semibold uppercase tracking-wide sm:text-xs', state === 'upcoming' ? 'text-muted' : 'text-ink', state === 'current' && 'text-action')}>
                  {step.title}
                </span>
                {time && <span className="hidden text-[11px] text-muted tabular-nums sm:block">{formatOrderDate(time)}</span>}
              </li>
            )
          })}
        </ol>
      )}

      {(order.status === 'SHIPPED' || order.status === 'DELIVERED') && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="m-0 mb-3 text-sm font-semibold text-ink">Shipping</h3>
          {shipment ? (
            <ShipmentCard shipment={shipment} shippedAt={shipped?.createdAt} showNote />
          ) : (
            <p className="m-0 text-sm text-muted">Handed over to the carrier without a tracking code.</p>
          )}
        </div>
      )}
    </section>
  )
}

// ---- Món hàng ----

/** "Color: Black · Size: L"; bỏ biến thể mặc định ("variant: Default") */
function attributesText(attrs: Record<string, string> | null) {
  if (!attrs) return ''
  return Object.entries(attrs)
    .filter(([key, value]) => !(key.toLowerCase() === 'variant' && value.toLowerCase() === 'default'))
    .map(([key, value]) => `${key}: ${value}`)
    .join(' · ')
}

function ItemsCard({ items }: { items: SellerOrderItem[] }) {
  const count = items.reduce((sum, item) => sum + item.quantity, 0)
  return (
    <section aria-labelledby="items-title" className={CARD}>
      <h2 id="items-title" className="m-0 flex items-center gap-2 border-b border-line px-4 py-3 text-base font-semibold sm:px-6">
        <Icon name="inventory_2" className="text-[20px] text-action" />
        Items
        <span className="text-[13px] font-normal text-muted">
          · {count} unit{count === 1 ? '' : 's'}
        </span>
      </h2>
      <div className="hidden grid-cols-[minmax(0,1fr)_110px_60px_120px] gap-3 border-b border-line px-6 py-2 text-xs font-medium text-muted sm:grid">
        <span>Item</span>
        <span className="text-right">Price</span>
        <span className="text-right">Qty</span>
        <span className="text-right">Subtotal</span>
      </div>
      <ul className="m-0 list-none divide-y divide-line p-0">
        {items.map((item) => {
          const attrs = attributesText(item.skuAttributesSnapshot)
          return (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_110px_60px_120px] sm:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <img
                  src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
                  alt=""
                  loading="lazy"
                  className="size-14 shrink-0 rounded border border-line bg-canvas object-cover"
                  onError={(e) => {
                    if (!e.currentTarget.src.endsWith(FALLBACK_PRODUCT_IMAGE)) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                  }}
                />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <p className="m-0 line-clamp-2 text-sm font-medium text-ink">{item.productNameSnapshot}</p>
                  {attrs && <p className="m-0 truncate text-xs text-muted">{attrs}</p>}
                  {/* Màn nhỏ: gộp giá × số lượng dưới tên */}
                  <p className="m-0 text-xs text-muted tabular-nums sm:hidden">
                    {formatMoney(item.unitPrice)} × {item.quantity}
                  </p>
                </div>
              </div>
              <span className="hidden text-right text-sm tabular-nums sm:block">{formatMoney(item.unitPrice)}</span>
              <span className="hidden text-right text-sm tabular-nums sm:block">{item.quantity}</span>
              <div className="flex flex-col items-end">
                <span className="text-sm font-semibold tabular-nums">{formatMoney(item.lineTotal)}</span>
                {item.discountAmount > 0 && <span className="text-[11px] text-success tabular-nums">−{formatMoney(item.discountAmount)}</span>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

// ---- Tiền ----

function PaymentCard({ order }: { order: SellerOrderDetail }) {
  return (
    <section aria-labelledby="payment-title" className={cn(CARD, 'p-4 sm:p-6')}>
      <h2 id="payment-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <Icon name="receipt_long" className="text-[20px] text-action" />
        Payment details
      </h2>
      <dl className="m-0 mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-y-2 text-sm">
        {order.paymentMethod && (
          <>
            <dt className="text-muted">Payment method</dt>
            <dd className="m-0 pl-4 text-right">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
          </>
        )}
        <dt className="text-muted">Items subtotal</dt>
        <dd className="m-0 pl-4 text-right tabular-nums">{formatMoney(order.subtotal)}</dd>
        <dt className="text-muted">Shipping fee</dt>
        <dd className="m-0 pl-4 text-right tabular-nums">{order.shippingFee > 0 ? formatMoney(order.shippingFee) : <span className="text-success">Free</span>}</dd>
        {order.discountAmount > 0 && (
          <>
            <dt className="text-muted">Discount</dt>
            <dd className="m-0 pl-4 text-right text-success tabular-nums">−{formatMoney(order.discountAmount)}</dd>
          </>
        )}
        {order.tax > 0 && (
          <>
            <dt className="text-muted">Tax</dt>
            <dd className="m-0 pl-4 text-right tabular-nums">{formatMoney(order.tax)}</dd>
          </>
        )}
        <dt className="border-t border-line pt-3 text-base font-semibold">Total</dt>
        <dd className="m-0 border-t border-line pt-3 pl-4 text-right text-xl font-bold text-price tabular-nums">{formatMoney(order.totalAmount)}</dd>
      </dl>
    </section>
  )
}

// ---- Cột phải: người nhận + lịch sử ----

function CustomerCard({ order }: { order: SellerOrderDetail }) {
  const address = order.shippingAddress
  // useShippingAddressText ghép tên phường / quận / tỉnh từ mã (file tĩnh, không gọi BE)
  const fullAddress = useShippingAddressText(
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

  return (
    <section aria-labelledby="customer-title" className={cn(CARD, 'divide-y divide-line')}>
      <div className="p-4 sm:p-5">
        <h2 id="customer-title" className="m-0 flex items-center gap-2 text-base font-semibold">
          <Icon name="person" className="text-[20px] text-action" />
          Customer
        </h2>
        {address ? (
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-tint text-sm font-semibold text-action" aria-hidden="true">
              {address.recipientName.trim().charAt(0).toUpperCase() || '?'}
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <p className="m-0 truncate text-sm font-semibold text-ink">{address.recipientName}</p>
              {address.recipientPhone && (
                <a
                  href={`tel:${address.recipientPhone}`}
                  className="inline-flex w-fit items-center gap-1 rounded border border-line px-2 py-0.5 text-xs text-ink tabular-nums hover:border-action hover:text-action"
                >
                  <Icon name="call" className="text-[14px]" />
                  {address.recipientPhone}
                </a>
              )}
            </div>
          </div>
        ) : (
          <p className="m-0 mt-3 text-sm text-muted">No recipient on this order.</p>
        )}
      </div>
      <div className="p-4 sm:p-5">
        <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-ink">
          <Icon name="location_on" className="text-[18px] text-action" />
          Shipping address
        </h3>
        <p className="m-0 mt-2 text-sm text-ink">{fullAddress ?? <span className="text-muted">No delivery address on this order.</span>}</p>
      </div>
    </section>
  )
}

/** Lý do huỷ BE ghi bằng mã → câu cho seller. Mã lạ / câu tiếng Việt của BE thì không hiện */
const CANCEL_TEXT: Record<string, string> = {
  PAYMENT_HOLD_EXPIRED: 'The buyer did not pay in time.',
  CANCELLED_BY_BUYER: 'Cancelled by the buyer.',
  CHECKOUT_CANCELLED_BY_BUYER: 'Cancelled by the buyer before paying.',
  CANCELLED_BY_SELLER: 'Cancelled by your shop.',
}

const HISTORY_TITLE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Order placed',
  PAID: 'Payment received',
  PROCESSING: 'Order confirmed',
  SHIPPED: 'Handed over to carrier',
  DELIVERED: 'Delivered',
  COMPLETED: 'Order completed',
  PAYMENT_FAILED: 'Payment failed',
  CANCELLED: 'Order cancelled',
  REFUND_REQUESTED: 'Refund requested',
  REFUNDED: 'Buyer refunded',
}

function historyDetail(entry: SellerOrderHistoryEntry): string | undefined {
  if (entry.toStatus === 'SHIPPED') {
    const shipment = parseShipmentReason(entry.reason)
    return shipment ? [shipment.carrierName, shipment.trackingCode && `#${shipment.trackingCode}`].filter(Boolean).join(' · ') : undefined
  }
  if (entry.toStatus === 'CANCELLED') return entry.reason ? CANCEL_TEXT[entry.reason] : undefined
  return undefined
}

function HistoryCard({ order }: { order: SellerOrderDetail }) {
  // Mới nhất lên trên; đơn không có dòng lúc tạo thì thêm "Order placed" từ createdAt
  const entries: SellerOrderHistoryEntry[] = [
    ...(order.history.some((h) => h.toStatus === 'PENDING_PAYMENT') ? [] : [{ fromStatus: null, toStatus: 'PENDING_PAYMENT' as const, reason: null, createdAt: order.createdAt }]),
    ...order.history,
  ].reverse()

  return (
    <section aria-labelledby="history-title" className={cn(CARD, 'p-4 sm:p-5')}>
      <h2 id="history-title" className="m-0 flex items-center gap-2 text-base font-semibold">
        <Icon name="history" className="text-[20px] text-action" />
        Activity
      </h2>
      <ol className="m-0 mt-4 list-none p-0">
        {entries.map((entry, i) => {
          const detail = historyDetail(entry)
          const latest = i === 0
          return (
            <li key={`${entry.toStatus}-${entry.createdAt}`} className="relative flex gap-3 pb-4 last:pb-0">
              {i < entries.length - 1 && <span className="absolute top-4 bottom-0 left-[5px] w-0.5 bg-line" aria-hidden="true" />}
              <span
                className={cn('relative mt-1 size-3 shrink-0 rounded-full', latest ? (entry.toStatus === 'CANCELLED' ? 'bg-danger' : 'bg-action') : 'bg-line')}
                aria-hidden="true"
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className={cn('m-0 text-sm', latest ? 'font-semibold text-ink' : 'text-ink')}>{HISTORY_TITLE[entry.toStatus]}</p>
                {detail && <p className="m-0 break-words text-xs text-muted">{detail}</p>}
                <p className="m-0 text-xs text-muted tabular-nums">{formatOrderDate(entry.createdAt)}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="skeleton h-7 w-1/3" />
        <div className="skeleton h-4 w-1/4" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-4">
          <div className="skeleton h-40" />
          <div className="skeleton h-56" />
        </div>
        <div className="skeleton h-72" />
      </div>
    </div>
  )
}
