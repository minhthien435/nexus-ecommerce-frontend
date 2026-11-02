import { useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ordersApi, paymentsApi, toApiError } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import ReviewOrderPanel from '@/components/checkout/ReviewOrderPanel'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import type { CheckoutLocationState } from '@/types'
import { formatCountdown, formatVND } from '@/utils/format'
import { rememberPayosOrder } from '@/utils/payosReturn'

const PAYOS_STEPS = [
  'Continue to PayOS, the secure payment page of our partner.',
  'Scan the VietQR code with your banking app, or transfer to the account shown.',
  'Once the bank confirms, you come back here and your order is marked as paid.',
]

export default function PaymentPage() {
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const orderId = searchParams.get('orderId') || ''
  const [reviewOpen, setReviewOpen] = useState(false)
  const [redirecting, setRedirecting] = useState(false)
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const { refresh: refreshCart } = useCart()

  const cancelAndReturnToCheckout = async () => {
    if (!order) return
    setIsCancelling(true)
    try {
      if (order.status === 'PENDING_PAYMENT') {
        await ordersApi.cancelOrder(order.id)
      }
      await refreshCart()
      showToast({
        type: 'success',
        title: 'Order cancelled',
        message: 'Your items are back in checkout. Make your changes and place the order again.',
      })
      const state: CheckoutLocationState = {
        selectedItemIds: order.items.map((item) => item.skuId),
      }
      navigate(ROUTES.checkout, { replace: true, state })
    } catch (e) {
      setIsCancelling(false)
      showToast({
        type: 'error',
        title: 'Could not return to checkout',
        message: toApiError(e).message,
      })
    }
  }
  // Khoá bấm 2 lần trước khi nút kịp khoá (mỗi lần bấm là 1 lần xin link)
  const requesting = useRef(false)

  // Số tiền và hạn giữ hàng lấy từ đơn trên BE (không tin URL). Link PayOS chỉ xin khi người mua bấm nút
  const orderQuery = useAsync(() => (orderId ? ordersApi.getOrder(orderId) : Promise.resolve(null)), [orderId])
  const order = orderQuery.data ?? null
  const remainingSeconds = useCountdown(order?.holdExpiresAt)
  const totalAmount = order?.totalAmount ?? 0

  // Đơn đang có link còn hiệu lực thì BE trả lại link cũ, nên bấm lại (hoặc F5 rồi bấm) không tạo thêm giao dịch
  const goToPayos = async () => {
    if (!order || requesting.current) return
    requesting.current = true
    setRedirecting(true)
    try {
      const link = await paymentsApi.createPayosLink({ orderId: order.id })
      rememberPayosOrder(link.orderCode, order.id)
      // Bản mock trả link về chính trang kết quả của FE: chuyển trong app để không mất đơn mẫu (lưu trong bộ nhớ)
      const url = new URL(link.checkoutUrl)
      if (url.origin === window.location.origin) navigate(url.pathname + url.search, { replace: true })
      else window.location.assign(link.checkoutUrl)
    } catch (e) {
      requesting.current = false
      setRedirecting(false)
      const error = toApiError(e)
      // Đơn vừa được trả / huỷ ở tab khác: tải lại để hiện đúng trạng thái
      if (error.statusCode === 409 || error.statusCode === 400) orderQuery.reload()
      showToast({ type: 'error', title: 'Could not open PayOS', message: error.message })
    }
  }

  if (orderId && orderQuery.loading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  // Đơn đã trả / đã huỷ, hoặc hết 15 phút giữ hàng ngay trên trang này
  if (order && (order.status !== 'PENDING_PAYMENT' || (order.holdExpiresAt && remainingSeconds <= 0))) {
    const isPaid = order.status !== 'PENDING_PAYMENT' && order.status !== 'CANCELLED'
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${isPaid ? 'bg-success/10 text-success' : 'bg-amber-500/10 text-amber-600'}`}>
          <Icon name={isPaid ? 'check_circle' : 'timer'} className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">
          {isPaid ? 'This order is already paid' : 'This order can no longer be paid'}
        </h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {isPaid
            ? 'There is nothing left to pay for this order.'
            : 'It was cancelled or not paid within 15 minutes. The items are back in your cart, so you can check out again.'}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.order(order.id)}>
            <Button variant="secondary" size="sm" className="text-xs">
              View order
            </Button>
          </Link>
          <Link to={ROUTES.cart}>
            <Button size="sm" className="bg-brand hover:bg-brand/90 text-white text-xs">
              Back to Cart
            </Button>
          </Link>
        </div>
      </main>
    )
  }

  if (!orderId || orderQuery.error || !order) {
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-4">
          <Icon name="error" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">Unable to load payment</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {!orderId
            ? 'We could not find which order to pay. Open it from My orders to pay.'
            : 'We could not load this order. Please try again.'}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.orders}>
            <Button variant="secondary" size="sm" className="text-xs">
              View My Orders
            </Button>
          </Link>
          {orderId && (
            <Button size="sm" className="bg-brand hover:bg-brand/90 text-white text-xs" onClick={orderQuery.reload}>
              Try again
            </Button>
          )}
        </div>
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-secondary mb-4">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          Home
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <button
          type="button"
          onClick={() => setConfirmCancel(true)}
          className="cursor-pointer border-0 bg-transparent p-0 text-xs text-text-secondary hover:text-action transition-colors"
        >
          Checkout
        </button>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">Payment</span>
      </nav>

      {/* Stepper: click quay lại bước Review & Shipping hoặc nút back sẽ huỷ đơn tạm và đưa món về form Checkout */}
      <CheckoutSteps
        currentStep="payment"
        back={{
          label: 'Back to review & shipping',
          onClick: () => setConfirmCancel(true),
        }}
        onStepClick={{
          shipping: () => setConfirmCancel(true),
        }}
      />

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Cột trái: trả qua PayOS (chuyển sang trang PayOS, quét VietQR / chuyển khoản) */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {reviewOpen && <ReviewOrderPanel order={order} onClose={() => setReviewOpen(false)} />}
          <section aria-labelledby="payos-title" className="rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-line">
              <div className="w-10 h-10 rounded bg-brand/10 text-brand flex items-center justify-center shrink-0">
                <Icon name="qr_code_2" className="text-[22px]" />
              </div>
              <div>
                <h2 id="payos-title" className="m-0 text-base font-bold text-text">
                  Bank transfer / VietQR via PayOS
                </h2>
                <p className="m-0 text-xs text-text-secondary">Works with every Vietnamese banking app. No card needed.</p>
              </div>
            </div>
            <ol className="m-0 space-y-2 pl-0 list-none text-sm text-text-secondary">
              {PAYOS_STEPS.map((step, i) => (
                <li key={step} className="flex gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-surface-container text-text text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
            <Button type="button" className="w-full sm:w-auto" disabled={redirecting} onClick={goToPayos}>
              <Icon name="open_in_new" className="text-[18px]" />
              {redirecting ? 'Opening PayOS…' : `Continue to PayOS · ${formatVND(totalAmount)}`}
            </Button>
          </section>
        </div>

        {/* Right Column: Order Summary & Countdown */}
        <div className="lg:col-span-4">
          <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <h2 className="text-base font-bold text-text">Payment Details</h2>
              <span className="text-xs text-text-secondary tabular-nums">
                {order?.orderCode}
              </span>
            </div>

            {/* Hold Guarantee Countdown */}
            <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-1.5 font-medium">
                <Icon name="timer" className="text-[16px] text-amber-600" />
                <span>Price & Stock locked for:</span>
              </div>
              <span className="tabular-nums font-bold text-sm tracking-wider">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>

            {/* Total Display */}
            <div className="py-2 border-b border-line flex justify-between items-baseline">
              <div>
                <span className="text-sm font-bold text-text block">Total to Pay:</span>
                <span className="text-[11px] text-text-secondary">Including all taxes & fees</span>
              </div>
              <span className="text-2xl font-bold text-price-red tabular-nums">
                {formatVND(totalAmount)}
              </span>
            </div>

            {/* Đơn đã tạo: để thanh toán sau ở trang đơn (vẫn giữ hàng tới hết 15 phút) */}
            <Link to={ROUTES.account.order(orderId)} className="flex items-center justify-center gap-1 text-xs font-semibold text-text-secondary hover:text-action">
              <Icon name="schedule" className="text-[16px]" />
              Pay later from My orders
            </Link>

            {/* Trust Badges */}
            <div className="pt-2 space-y-2 text-[11px] text-text-secondary">
              <div className="flex items-center gap-2">
                <Icon name="lock" className="text-success text-[14px]" />
                <span>Paid on PayOS: Nexus never sees your bank details</span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="security" className="text-brand text-[14px]" />
                <span>Nexus Escrow: 100% Protection Guaranteed</span>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel order and return to Review & Shipping?"
        description="This temporary pending order will be cancelled and your items returned to checkout, where you can change the address or items and place the order again."
        confirmLabel={isCancelling ? 'Returning...' : 'Cancel order & edit'}
        onConfirm={cancelAndReturnToCheckout}
      />
    </main>
  )
}
