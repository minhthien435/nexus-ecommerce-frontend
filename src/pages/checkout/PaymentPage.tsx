import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ordersApi, paymentsApi, toApiError } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import StripePaymentForm from '@/components/checkout/StripePaymentForm'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { formatCountdown, formatVND } from '@/utils/format'

const DEFAULT_RESERVATION_SECONDS = 15 * 60

export default function PaymentPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const sessionId = searchParams.get('sessionId') || ''
  const orderId = searchParams.get('orderId') || ''
  const amountParam = Number(searchParams.get('amount') || 0)

  const isMissingParams = !sessionId && !orderId
  const [totalAmount, setTotalAmount] = useState(amountParam)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [isLoadingSecret, setIsLoadingSecret] = useState(!isMissingParams)
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(DEFAULT_RESERVATION_SECONDS)

  // Ensure 3D spinning logo displays gracefully on initial mount / reload
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false)
    }, 700)
    return () => clearTimeout(timer)
  }, [])

  // 15-minute hold timer
  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  // Fetch PaymentIntent
  useEffect(() => {
    if (!sessionId && !orderId) return

    let isMounted = true
    const fetchIntent = async () => {
      try {
        setIsLoadingSecret(true)
        setError(null)
        const body = sessionId ? { checkoutSessionId: sessionId } : { orderId }
        const res = await paymentsApi.createStripeIntent(body)
        if (isMounted) {
          setClientSecret(res.clientSecret)
        }

        if (orderId && !amountParam) {
          const order = await ordersApi.getOrder(orderId)
          if (isMounted && order) {
            setTotalAmount(order.totalAmount)
          }
        }
      } catch (err) {
        if (isMounted) {
          setError(toApiError(err).message || 'Failed to initialize payment session.')
        }
      } finally {
        if (isMounted) {
          setIsLoadingSecret(false)
        }
      }
    }

    fetchIntent()
    return () => {
      isMounted = false
    }
  }, [sessionId, orderId, amountParam])

  const handleMockSuccess = () => {
    const query = new URLSearchParams({
      status: 'success',
      sessionId,
      orderId,
      paymentMethod: 'STRIPE',
    })
    navigate(`${ROUTES.checkoutResult}?${query.toString()}`)
  }

  const returnUrl = `${window.location.origin}${ROUTES.checkoutResult}`

  if (isLoadingSecret || isInitialLoading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  if (isMissingParams || error || !clientSecret) {
    return (
      <main className="page-container py-16 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-danger/10 text-danger flex items-center justify-center mx-auto mb-4">
          <Icon name="error" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">Unable to load payment</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          {isMissingParams
            ? 'Missing checkout session or order identifier.'
            : error || 'Could not connect to payment gateway. Please try again.'}
        </p>
        <div className="flex justify-center gap-3">
          <Link to={ROUTES.account.orders}>
            <Button variant="secondary" size="sm" className="text-xs">
              View My Orders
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

      {/* Stepper */}
      <CheckoutSteps currentStep="payment" />

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Stripe Elements Form */}
        <div className="lg:col-span-8">
          <StripePaymentForm
            clientSecret={clientSecret}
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
              <span className="text-xs text-text-secondary font-mono">
                {sessionId ? `Session: ${sessionId.slice(0, 8)}...` : `Order: ${orderId}`}
              </span>
            </div>

            {/* Hold Guarantee Countdown */}
            <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
              <div className="flex items-center gap-1.5 font-medium">
                <Icon name="timer" className="text-[16px] text-amber-600" />
                <span>Price & Stock locked for:</span>
              </div>
              <span className="font-mono font-bold text-sm tracking-wider">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>

            {/* Total Display */}
            <div className="py-2 border-b border-line flex justify-between items-baseline">
              <div>
                <span className="text-sm font-bold text-text block">Total to Pay:</span>
                <span className="text-[11px] text-text-secondary">Including all taxes & fees</span>
              </div>
              <span className="text-2xl font-bold text-price-red font-mono">
                {formatVND(totalAmount)}
              </span>
            </div>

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
