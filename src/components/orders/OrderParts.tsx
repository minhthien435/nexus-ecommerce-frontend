import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { ORDER_STATUS } from '@/constants/orders'
import { ROUTES } from '@/constants/routes'
import { useCountdown } from '@/hooks/useCountdown'
import { cn } from '@/lib/utils'
import { formatCountdown, formatMoney } from '@/utils/format'
import type { Order, OrderItem, OrderStatus } from '@/types'

// Mảnh giao diện dùng chung cho trang Đơn hàng của tôi (FE-303) và Chi tiết đơn (FE-304).

export function OrderStatusPill({ status, className }: { status: OrderStatus; className?: string }) {
  const meta = ORDER_STATUS[status]
  return (
    <span className={cn('inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', meta.pill, className)}>
      <Icon name={meta.icon} className="text-[15px]" />
      {meta.label}
    </span>
  )
}

/** Đơn chờ thanh toán: BE giữ hàng 15 phút (NEX-301.3), quá hạn tự huỷ. Hết giờ thì báo đang chờ BE huỷ */
export function PaymentHoldBanner({ holdExpiresAt, className }: { holdExpiresAt: string | null; className?: string }) {
  const remaining = useCountdown(holdExpiresAt)
  if (!holdExpiresAt) return null
  return (
    <p className={cn('m-0 flex flex-wrap items-center gap-x-2 gap-y-1 bg-amber/10 px-4 py-2.5 text-[13px] text-ink', className)} role="status">
      <Icon name="timer" className="text-[18px] text-amber-on-white" />
      {remaining > 0 ? (
        <>
          <span>
            Pay within <b className="font-semibold tabular-nums text-amber-on-white">{formatCountdown(remaining).slice(3)}</b> to keep your items.
          </span>
          <span className="text-muted">Unpaid orders are cancelled automatically.</span>
        </>
      ) : (
        <span>The payment window has ended. This order will be cancelled shortly.</span>
      )}
    </p>
  )
}

export function OrderItemRow({ item, compact = false }: { item: OrderItem; compact?: boolean }) {
  return (
    <li className="flex gap-3 py-3 first:pt-0 last:pb-0">
      <img
        src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
        alt=""
        loading="lazy"
        className={cn('shrink-0 rounded border border-line bg-white object-cover', compact ? 'size-16' : 'size-20')}
        onError={(e) => {
          if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
        }}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p className="m-0 line-clamp-2 text-sm font-medium">{item.productName}</p>
        {item.variant && <p className="m-0 text-xs text-muted">{item.variant}</p>}
        <p className="m-0 text-xs text-muted tabular-nums">
          Qty {item.quantity} × {formatMoney(item.unitPrice)}
        </p>
      </div>
      <p className="m-0 shrink-0 text-sm font-semibold tabular-nums">{formatMoney(item.lineTotal)}</p>
    </li>
  )
}

/** Nút "Pay now": sang trang thanh toán Stripe của FE-302 (chưa làm thì trang đó hiện Coming soon) */
export function PayNowButton({ order, size = 'sm' }: { order: Order; size?: 'sm' | 'default' }) {
  return (
    <Button asChild size={size}>
      <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(order.id)}`}>
        <Icon name="credit_card" className="text-[18px]" />
        Pay now · {formatMoney(order.totalAmount)}
      </Link>
    </Button>
  )
}

/** Nhãn nhỏ báo đang xem dữ liệu mẫu (BE chưa có API, chỉ khi chạy dev) */
export function SampleDataNote() {
  return (
    <p className="m-0 flex items-center gap-2 rounded border border-dashed border-amber/60 bg-amber/10 px-3 py-2 text-[13px] text-ink">
      <Icon name="info" className="text-[18px] text-amber-on-white" />
      Sample data: the order API is not ready on the backend yet (shown in development only).
    </p>
  )
}
