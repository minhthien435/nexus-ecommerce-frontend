import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ordersApi, paymentsApi } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import ReviewOrderPanel from '@/components/checkout/ReviewOrderPanel'
import StripePaymentForm from '@/components/checkout/StripePaymentForm'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { STRIPE_MIN_ORDER_VND } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import { formatCountdown, formatVND } from '@/utils/format'

export default function PaymentPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const orderId = searchParams.get('orderId') || ''
  const [reviewOpen, setReviewOpen] = useState(false)

  // Đọc đơn trước: số tiền và hạn giữ hàng lấy từ BE (không tin URL). Đơn không còn chờ thanh toán
  // (đã trả, đã huỷ, hết hạn) thì không tạo PaymentIntent. Gọi lại create-intent khi F5: BE trả lại intent cũ
  const payment = useAsync(async () => {
    if (!orderId) return null
    const order = await ordersApi.getOrder(orderId)
    if (order.status !== 'PENDING_PAYMENT') return { order, intent: null, tooSmall: false }
    // Dưới mức tối thiểu của Stripe: không gọi create-intent (BE sẽ lỗi 500), báo rõ lý do
    if (order.totalAmount < STRIPE_MIN_ORDER_VND) return { order, intent: null, tooSmall: true }
    const intent = await paymentsApi.createStripeIntent({ orderId })
    return { order, intent, tooSmall: false }
  }, [orderId])

  const order = payment.data?.order
  const intent = payment.data?.intent
  const tooSmall = payment.data?.tooSmall ?? false
  const remainingSeconds = useCountdown(order?.holdExpiresAt)
  const totalAmount = intent?.amount || order?.totalAmount || 0

  const handleMockSuccess = () => {
    const query = new URLSearchParams({ status: 'success', orderId, paymentMethod: 'STRIPE' })
    navigate(`${ROUTES.checkoutResult}?${query.toString()}`, { replace: true })
  }

  // Stripe tự thêm ?payment_intent=…&redirect_status=… vào sau. orderId để trang kết quả hỏi lại BE
  const returnUrl = `${window.location.origin}${ROUTES.checkoutResult}?${new URLSearchParams({ orderId, paymentMethod: 'STRIPE' })}`

  if (orderId && payment.loading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  // Đơn quá nhỏ để trả bằng thẻ (thường là 1 đơn con khi giỏ có hàng của nhiều shop)
  if (order && tooSmall) {
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 bg-amber-500/10 text-amber-600">
          <Icon name="credit_card" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">This order is too small to pay by card</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          Card payments need at least {formatVND(STRIPE_MIN_ORDER_VND)} per order, and this order is {formatVND(order.totalAmount)}. Cancel it from the
          order page (the items go back to your cart), then check out again with Cash on Delivery or add more items.
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.order(order.id)}>
            <Button size="sm" className="text-xs">
              Open order
            </Button>
          </Link>
          <Link to={ROUTES.cart}>
            <Button variant="secondary" size="sm" className="text-xs">
              Back to Cart
            </Button>
          </Link>
        </div>
      </main>
    )
  }

  // Đơn đã trả / đã huỷ, hoặc hết 15 phút giữ hàng ngay trên trang này
  if (order && (!intent || (order.holdExpiresAt && remainingSeconds <= 0))) {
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

  if (!orderId || payment.error || !intent) {
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-4">
          <Icon name="error" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">Unable to load payment</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {!orderId
            ? 'We could not find which order to pay. Open it from My orders to pay.'
            : 'Could not connect to payment gateway. Please try again.'}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.orders}>
            <Button variant="secondary" size="sm" className="text-xs">
              View My Orders
            </Button>
          </Link>
          {orderId && (
            <Button size="sm" className="bg-brand hover:bg-brand/90 text-white text-xs" onClick={payment.reload}>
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
        <Link to={ROUTES.checkout} className="hover:text-action transition-colors">
          Checkout
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">Payment</span>
      </nav>

      {/* Stepper. "Back to review": xem lại địa chỉ / món của đơn đã tạo ngay trên trang này (không quay lại form, tránh đặt trùng) */}
      <CheckoutSteps currentStep="payment" back={{ label: 'Back to review', onClick: () => setReviewOpen(true) }} />

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Stripe Elements Form */}
        <div className="flex flex-col gap-4 lg:col-span-8">
          {reviewOpen && order && <ReviewOrderPanel order={order} onClose={() => setReviewOpen(false)} />}
          <StripePaymentForm
            clientSecret={intent.clientSecret}
            amount={totalAmount}
            returnUrl={returnUrl}
            onMockSuccess={handleMockSuccess}
          />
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
                <span>Encrypted via Stripe 256-bit SSL</span>
              </div>
              <div className="flex items-center gap-2">
                <Icon name="security" className="text-brand text-[14px]" />
                <span>Nexus Escrow: 100% Protection Guaranteed</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}
