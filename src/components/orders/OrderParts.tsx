import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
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
  const { t } = useTranslation('orders')
  const meta = ORDER_STATUS[status]
  return (
    <span className={cn('inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-semibold whitespace-nowrap', meta.pill, className)}>
      <Icon name={meta.icon} className="text-[15px]" />
      {t(`status.${status}`)}
    </span>
  )
}

/** Đơn chờ thanh toán: BE giữ hàng 15 phút (NEX-301.3), quá hạn tự huỷ. Hết giờ thì báo đang chờ BE huỷ */
export function PaymentHoldBanner({ holdExpiresAt, className }: { holdExpiresAt: string | null; className?: string }) {
  const { t } = useTranslation('orders')
  const remaining = useCountdown(holdExpiresAt)
  if (!holdExpiresAt) return null
  return (
    <p className={cn('m-0 flex flex-wrap items-center gap-x-2 gap-y-1 bg-amber/10 px-4 py-2.5 text-[13px] text-ink', className)} role="status">
      <Icon name="timer" className="text-[18px] text-amber-on-white" />
      {remaining > 0 ? (
        <>
          <span>
            {t('parts.payWithinPrefix')}{' '}
            <b className="font-semibold tabular-nums text-amber-on-white">{formatCountdown(remaining).slice(3)}</b>{' '}
            {t('parts.payWithinSuffix')}
          </span>
          <span className="text-muted">{t('parts.unpaidAutoCancel')}</span>
        </>
      ) : (
        <span>{t('parts.paymentWindowEnded')}</span>
      )}
    </p>
  )
}

export function OrderItemRow({
  item,
  compact = false,
  action,
}: {
  item: OrderItem
  compact?: boolean
  action?: ReactNode
}) {
  const { t } = useTranslation('orders')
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
          {t('parts.qtyTimesPrice', { qty: item.quantity, price: formatMoney(item.unitPrice) })}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <p className="m-0 text-sm font-semibold tabular-nums">{formatMoney(item.lineTotal)}</p>
        {action}
      </div>
    </li>
  )
}

/** Nút "Pay now": sang trang thanh toán PayOS (FE-305). Số tiền, hạn giữ hàng trang đó tự lấy từ BE */
export function PayNowButton({ order, size = 'sm' }: { order: Order; size?: 'sm' | 'default' }) {
  const { t } = useTranslation('orders')
  return (
    <Button asChild size={size}>
      <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(order.id)}`}>
        <Icon name="qr_code_2" className="text-[18px]" />
        {t('parts.payNowAmount', { amount: formatMoney(order.totalAmount) })}
      </Link>
    </Button>
  )
}
