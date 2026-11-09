import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ordersApi } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { PAYMENT_METHOD_LABELS } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import type { Order } from '@/types'
import { orderIdOfPayosCode } from '@/utils/payosReturn'

type ResultStatus = 'SUCCESS' | 'FAILED' | 'PENDING'

// PayOS báo "PAID" ngay khi đưa người dùng quay về, nhưng đơn chỉ thành PAID khi webhook tới BE (có lúc trễ vài phút).
// Hỏi lại BE giãn dần, tổng khoảng 2 phút; hết lượt thì người mua tự bấm "Refresh status"
const POLL_DELAYS_MS = [3000, 3000, 5000, 5000, 10_000, 10_000, 15_000, 15_000, 20_000, 30_000]

/** Trạng thái thật lấy từ đơn trên BE. URL của PayOS chỉ để biết người mua đã bấm huỷ trên trang PayOS */
function resultOf(order: Order, payosCancelled: boolean): ResultStatus {
  if (order.status === 'CANCELLED') return 'FAILED'
  if (order.status !== 'PENDING_PAYMENT') return 'SUCCESS'
  return payosCancelled ? 'FAILED' : 'PENDING'
}

// 2 cách tới trang này: COD (?paymentMethod=COD&orderId=…) và PayOS quay về
// (/checkout/payment-result?code=00&id=…&cancel=false|true&status=PAID|CANCELLED|PENDING|PROCESSING&orderCode=…)
export default function PaymentResultPage() {
  const [searchParams] = useSearchParams()

  const payosCode = searchParams.get('orderCode')
  const isPayosReturn = payosCode !== null
  const payosCancelled = searchParams.get('cancel') === 'true' || searchParams.get('status') === 'CANCELLED'
  // PayOS không trả id đơn của Nexus: lấy từ orderCode đã ghi nhớ trước khi chuyển sang PayOS
  const orderId = searchParams.get('orderId') || orderIdOfPayosCode(payosCode) || ''

  const orderQuery = useAsync(() => (orderId ? ordersApi.getOrder(orderId) : Promise.resolve(null)), [orderId])
  const order = orderQuery.data ?? null
  const [polls, setPolls] = useState(0)

  // Có đơn thì theo trạng thái trên BE. Không biết đơn nào (mở ở máy khác) thì không tự báo thành công
  let effectiveStatus: ResultStatus = 'SUCCESS'
  if (order) {
    effectiveStatus = resultOf(order, payosCancelled)
  } else if (payosCancelled) {
    effectiveStatus = 'FAILED'
  } else if (orderId || isPayosReturn) {
    effectiveStatus = 'PENDING'
  }

  const shouldPoll = effectiveStatus === 'PENDING' && !!order && isPayosReturn && polls < POLL_DELAYS_MS.length
  const stillWaiting = effectiveStatus === 'PENDING' && !!order && isPayosReturn && !shouldPoll
  const { reload } = orderQuery
  useEffect(() => {
    if (!shouldPoll || orderQuery.loading) return undefined
    const timer = setTimeout(() => {
      setPolls((n) => n + 1)
      reload()
    }, POLL_DELAYS_MS[polls])
    return () => clearTimeout(timer)
  }, [shouldPoll, orderQuery.loading, reload, polls])

  // Hỏi lại ngay và bắt đầu lại lượt chờ
  const refreshStatus = () => {
    setPolls(0)
    reload()
  }

  const paymentMethod = order?.paymentMethod ?? (searchParams.get('paymentMethod') === 'COD' ? 'COD' : 'PAYOS')
  const isCOD = paymentMethod === 'COD'
  const canRetry = order?.status === 'PENDING_PAYMENT'

  if (orderId && !order && orderQuery.loading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8 max-w-4xl mx-auto">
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
        <span className="text-text font-semibold">Payment Result</span>
      </nav>

      {/* Stepper */}
      <CheckoutSteps currentStep="confirmation" complete={effectiveStatus === 'SUCCESS'} />

      {/* Main Status Showcase Card */}
      <div className="rounded border border-line bg-surface p-6 sm:p-10 shadow-2xs text-center mb-8">
        {effectiveStatus === 'SUCCESS' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Green Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-success/10 text-success border-2 border-success flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="check" className="text-3xl font-bold" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              {isCOD ? 'Order Placed Successfully!' : 'Payment Verified & Escrow Locked!'}
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {isCOD
                ? 'Your order has been recorded. Our seller is preparing your package. Please prepare cash upon delivery.'
                : 'Thank you! Your payment is securely held in Nexus Escrow. The seller will be notified to dispatch within 24 hours.'}
            </p>

            {/* Details Table */}
            <div className="p-4 rounded bg-surface-container-low border border-line text-left text-xs space-y-2">
              <div className="flex justify-between items-center py-1 border-b border-line">
                <span className="text-text-secondary">Payment Method:</span>
                <span className="font-semibold text-text">{PAYMENT_METHOD_LABELS[paymentMethod]}</span>
              </div>
              <div className="flex justify-between items-center py-1 border-b border-line">
                <span className="text-text-secondary">Reference Code:</span>
                <span className="tabular-nums font-semibold text-text">
                  {order?.orderCode || orderId}
                </span>
              </div>
              <div className="flex justify-between items-center py-1">
                <span className="text-text-secondary">Nexus Escrow Status:</span>
                <span className="text-success font-semibold flex items-center gap-1">
                  <Icon name="verified_user" className="text-[14px]" />
                  Protected
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to={ROUTES.account.orders} className="w-full sm:w-auto">
                <Button className="w-full sm:w-auto px-6 py-2.5 bg-action hover:bg-action/90 text-white font-semibold text-xs tracking-wide uppercase">
                  View My Orders
                </Button>
              </Link>
              <Link to={ROUTES.home} className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full sm:w-auto px-6 py-2.5 text-xs font-semibold">
                  Continue Shopping
                </Button>
              </Link>
            </div>
          </div>
        )}

        {effectiveStatus === 'FAILED' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Red Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-danger/10 text-danger border-2 border-danger flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="close" className="text-3xl font-bold" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              {canRetry ? 'Payment Cancelled' : 'Payment Not Completed'}
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {canRetry
                ? 'You left the PayOS page before paying. Nothing was charged, and your items are still held for this order until the hold ends.'
                : 'This order was cancelled or not paid in time, so nothing was charged. The items are back in your cart.'}
            </p>

            <div className="p-3.5 rounded bg-danger/5 border border-danger/20 text-xs text-danger text-left">
              <strong>Tip:</strong> {canRetry ? 'Pay again now, or cancel the order from My orders.' : 'Check out again, or choose Cash on Delivery (COD).'}
            </div>

            {/* Action Buttons */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
              {canRetry && (
                <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(orderId)}`} className="w-full sm:w-auto">
                  <Button className="w-full sm:w-auto px-6 py-2.5 bg-action hover:bg-action/90 text-white font-semibold text-xs tracking-wide uppercase">
                    Retry Payment
                  </Button>
                </Link>
              )}
              <Link to={ROUTES.cart} className="w-full sm:w-auto">
                <Button variant="secondary" className="w-full sm:w-auto px-6 py-2.5 text-xs font-semibold">
                  Return to Cart
                </Button>
              </Link>
            </div>
          </div>
        )}

        {effectiveStatus === 'PENDING' && (
          <div className="space-y-4 max-w-lg mx-auto">
            {/* Amber Icon Circle */}
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-600 border-2 border-amber-500 flex items-center justify-center mx-auto mb-2 shadow-xs">
              <Icon name="hourglass_top" className="text-3xl animate-pulse" />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold text-text">
              Payment Pending Confirmation
            </h1>

            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              {order
                ? 'We are waiting for the bank to confirm your transfer through PayOS. This usually takes under a minute.'
                : 'Open My orders to see whether the payment went through.'}
            </p>

            {shouldPoll && (
              <p role="status" className="m-0 flex items-center justify-center gap-1.5 text-xs text-text-secondary">
                <Icon name="autorenew" className="text-[16px] animate-spin" />
                Checking with the bank…
              </p>
            )}

            {/* Hết lượt tự hỏi: dặn không chuyển lần 2 (webhook có thể tới trễ) */}
            {stillWaiting && (
              <div role="status" className="p-3.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-ink text-left space-y-1">
                <p className="m-0 font-semibold">It is taking longer than usual.</p>
                <p className="m-0 leading-relaxed">
                  If you have already transferred the money, please do not pay again. The bank confirmation can take a few minutes. Your order
                  number is <strong className="tabular-nums">{order?.orderCode}</strong>; contact support with it if the order is still pending later.
                </p>
              </div>
            )}

            <div className="pt-4 flex justify-center gap-3">
              {canRetry && !isPayosReturn && (
                <Link to={`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(orderId)}`}>
                  <Button variant="secondary" className="px-6 py-2.5 text-xs font-semibold">
                    Go to Payment
                  </Button>
                </Link>
              )}
              {stillWaiting && (
                <Button variant="secondary" className="px-6 py-2.5 text-xs font-semibold" disabled={orderQuery.loading} onClick={refreshStatus}>
                  <Icon name="autorenew" className="text-[16px]" />
                  Refresh status
                </Button>
              )}
              <Link to={order?.orderCode || orderId ? ROUTES.account.order(order?.orderCode ?? orderId!) : ROUTES.account.orders}>
                <Button className="px-6 py-2.5 bg-brand hover:bg-brand/90 text-white font-semibold text-xs tracking-wide uppercase">
                  Check Order Status
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Frequently Asked Questions (FAQ) Section - Stitch Design */}
      <section className="rounded border border-line bg-surface p-6 shadow-2xs">
        <h2 className="text-sm font-bold text-text flex items-center gap-2 mb-4 pb-2 border-b border-line">
          <Icon name="help" className="text-brand text-base" />
          <span>Frequently Asked Questions Regarding Payment Processing</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-text-secondary">
          <div>
            <h3 className="font-semibold text-text mb-1">What happens if my payment was deducted but shows failed?</h3>
            <p className="leading-relaxed">
              In rare inter-bank latency cases, funds deducted are automatically reconciled within 15 minutes
              or returned to your original payment source via automated reversal.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-text mb-1">How does Nexus Escrow protect my order?</h3>
            <p className="leading-relaxed">
              Your money is held in our compliant escrow vault and is only released to the seller 3 days
              after tracking confirms successful physical delivery and buyer inspection.
            </p>
          </div>
          <div>
            <h3 className="font-semibold text-text mb-1">Can I cancel my order after paying?</h3>
            <p className="leading-relaxed">
              You can cancel pending orders directly in your account before the seller dispatches the items.
              A full refund will be credited back to your original payment method.
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}

