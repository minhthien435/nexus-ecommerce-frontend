import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { ordersApi, toApiError } from '@/api'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Icon from '@/components/common/Icon'
import { OrderItemRow } from '@/components/orders/OrderParts'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useCart } from '@/hooks/useCart'
import { useShippingAddressText } from '@/hooks/useShippingAddressText'
import { useToast } from '@/hooks/useToast'
import type { CheckoutLocationState, Order } from '@/types'
import { formatVND } from '@/utils/format'

interface ReviewOrderPanelProps {
  order: Order
  onClose: () => void
}

// Trang thanh toán: xem lại thông tin bước "Review & Shipping" (địa chỉ, món, tổng tiền) của đơn đã tạo.
// Đơn đã tạo nên không quay lại form đặt hàng (sẽ đặt trùng đơn); sai thì huỷ đơn, món về giỏ, đặt lại.
// Dữ liệu lấy từ đơn trang thanh toán đã tải, không gọi thêm API.
export default function ReviewOrderPanel({ order, onClose }: ReviewOrderPanelProps) {
  const { t } = useTranslation('checkout')
  const navigate = useNavigate()
  const { showToast } = useToast()
  const { refresh: refreshCart } = useCart()
  const [confirmCancel, setConfirmCancel] = useState(false)
  const address = order.shippingAddress
  const fullAddress = useShippingAddressText(address)

  const cancelAndEdit = async () => {
    try {
      await ordersApi.cancelOrder(order.id)
    } catch (e) {
      showToast({ type: 'error', title: t('reviewPanel.cancelFailedTitle'), message: toApiError(e).message })
      throw e
    }
    // Món của đơn trở lại giỏ: tải lại giỏ rồi mở Checkout với đúng các món đó (chọn theo skuId)
    await refreshCart()
    showToast({ type: 'success', title: t('payment.toasts.cancelledTitle'), message: t('payment.toasts.cancelledMessage') })
    const state: CheckoutLocationState = { selectedItemIds: order.items.map((item) => item.skuId) }
    navigate(ROUTES.checkout, { replace: true, state })
  }

  return (
    <section aria-labelledby="review-order-title" className="rounded border border-line bg-surface p-5 shadow-2xs sm:p-6">
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3">
        <h2 id="review-order-title" className="m-0 flex items-center gap-2 text-base font-bold text-text">
          <Icon name="receipt_long" className="text-[20px] text-action" />
          {t('reviewPanel.title')}
        </h2>
        <button type="button" onClick={onClose} aria-label={t('reviewPanel.closeAria')} className="cursor-pointer rounded border-0 bg-transparent p-1 text-muted hover:bg-canvas hover:text-ink">
          <Icon name="close" className="text-[20px]" />
        </button>
      </div>

      <div className="mt-4 flex flex-col gap-4 text-sm">
        <div>
          <p className="m-0 mb-1 text-xs font-semibold tracking-wide text-muted uppercase">{t('reviewPanel.shipTo')}</p>
          {address ? (
            <>
              <p className="m-0 font-semibold">
                {address.recipientName} <span className="font-normal text-muted">{address.recipientPhone}</span>
              </p>
              <p className="m-0 text-ink">{fullAddress}</p>
            </>
          ) : (
            <p className="m-0 text-muted">{t('reviewPanel.noAddress')}</p>
          )}
        </div>

        <div>
          <p className="m-0 mb-1 text-xs font-semibold tracking-wide text-muted uppercase">
            {t('reviewPanel.items', { count: order.itemsCount || order.items.length })}
          </p>
          <ul className="m-0 list-none divide-y divide-line p-0">
            {order.items.map((item) => (
              <OrderItemRow key={item.id} item={item} compact />
            ))}
          </ul>
        </div>

        <dl className="m-0 flex flex-col gap-1 border-t border-line pt-3">
          <div className="flex justify-between">
            <dt className="text-muted">{t('reviewPanel.subtotal')}</dt>
            <dd className="m-0 tabular-nums">{formatVND(order.subtotal)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted">{t('reviewPanel.shipping')}</dt>
            <dd className="m-0 tabular-nums">{order.shippingFee > 0 ? formatVND(order.shippingFee) : t('reviewPanel.free')}</dd>
          </div>
          {(order.discountAmount ?? 0) > 0 && (
            <div className="flex justify-between text-success">
              <dt>{t('reviewPanel.coinDiscount')}</dt>
              <dd className="m-0 font-semibold tabular-nums">−{formatVND(order.discountAmount ?? 0)}</dd>
            </div>
          )}
          <div className="flex justify-between font-semibold">
            <dt>{t('reviewPanel.total')}</dt>
            <dd className="m-0 text-price-red tabular-nums">{formatVND(order.payableAmount ?? order.totalAmount)}</dd>
          </div>
        </dl>

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <Button type="button" variant="secondary" size="sm" onClick={() => setConfirmCancel(true)}>
            <Icon name="edit" className="text-[16px]" />
            {t('reviewPanel.cancelAndEditBtn')}
          </Button>
          <Button type="button" size="sm" onClick={onClose}>
            {t('reviewPanel.continueBtn')}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t('reviewPanel.confirmTitle')}
        description={t('reviewPanel.confirmDesc')}
        confirmLabel={t('reviewPanel.confirmLabel')}
        onConfirm={cancelAndEdit}
      />
    </section>
  )
}
