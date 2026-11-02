import { useRef, useState } from 'react'
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from '@stripe/react-stripe-js'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { getStripePromise } from '@/lib/stripe'
import { formatVND } from '@/utils/format'

interface StripePaymentFormProps {
  clientSecret: string
  amount: number
  returnUrl: string
  onMockSuccess: () => void
}

function RealStripeForm({
  amount,
  returnUrl,
}: {
  amount: number
  returnUrl: string
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [isProcessing, setIsProcessing] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // Khung nhập thẻ của Stripe đã hiện xong chưa / tải lỗi. Chưa xong mà bấm Pay thì Stripe báo
  // "elements should have a mounted Payment Element", nên nút chỉ bật khi khung đã sẵn sàng.
  const [elementReady, setElementReady] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)
  // Khoá đồng bộ chống bấm "Pay Now" 2 lần trước khi nút kịp disabled
  const submittingRef = useRef(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!stripe || !elements || !elementReady || submittingRef.current) return

    submittingRef.current = true
    setIsProcessing(true)
    setErrorMessage(null)

    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: returnUrl,
        },
      })

      if (result.error) {
        // Lỗi thẻ / thông tin nhập: Stripe viết sẵn câu cho người mua. Lỗi khác là lỗi kỹ thuật: chỉ ghi console
        const forBuyer = result.error.type === 'card_error' || result.error.type === 'validation_error'
        if (!forBuyer) console.error('[stripe] confirmPayment', result.error)
        setErrorMessage(
          (forBuyer && result.error.message) || 'Payment could not be completed. Please check your card information and try again.',
        )
      }
    } catch (error) {
      console.error('[stripe] confirmPayment', error)
      setErrorMessage('We could not reach the payment service. Please check your connection and try again.')
    } finally {
      setIsProcessing(false)
      submittingRef.current = false
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {!elementReady && !loadFailed && (
        <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading card form">
          <div className="skeleton h-10" />
          <div className="grid grid-cols-2 gap-2">
            <div className="skeleton h-10" />
            <div className="skeleton h-10" />
          </div>
        </div>
      )}
      <PaymentElement
        options={{
          layout: 'tabs',
        }}
        onReady={() => setElementReady(true)}
        onLoadError={(event) => {
          console.error('[stripe] Payment Element failed to load', event.error)
          setLoadFailed(true)
        }}
      />

      {loadFailed && (
        <div role="alert" className="flex items-start gap-2 rounded border border-danger/25 bg-danger/5 px-3 py-2.5 text-sm text-danger">
          <Icon name="error" className="mt-px shrink-0 text-[18px]" />
          <div className="flex flex-col gap-1.5">
            <p className="m-0">The card form could not load. Please reload the page. If it still fails, try another browser or turn off ad blockers for this site.</p>
            <button type="button" onClick={() => window.location.reload()} className="w-fit cursor-pointer border-0 bg-transparent p-0 text-sm font-semibold text-action underline">
              Reload page
            </button>
          </div>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded bg-danger/10 border border-danger/30 text-danger text-xs flex items-center gap-2">
          <Icon name="error" className="text-base shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <Button
        type="submit"
        disabled={!stripe || !elementReady || isProcessing}
        className="w-full py-5 text-sm font-bold uppercase tracking-wider bg-action hover:bg-action/90 text-white rounded shadow-xs cursor-pointer transition-all disabled:opacity-60"
      >
        {isProcessing ? (
          <span className="opacity-80 animate-pulse tracking-widest">
            Processing...
          </span>
        ) : !elementReady && !loadFailed ? (
          'Loading card form…'
        ) : (
          `Pay Now • ${formatVND(amount)}`
        )}
      </Button>
    </form>
  )
}

function MockStripeForm({
  amount,
  onMockSuccess,
}: {
  amount: number
  onMockSuccess: () => void
}) {
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [expiry, setExpiry] = useState('12/28')
  const [cvc, setCvc] = useState('123')
  const [cardHolder, setCardHolder] = useState('HAI NGUYEN')
  const [isProcessing, setIsProcessing] = useState(false)
  const [saveCard, setSaveCard] = useState(true)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setIsProcessing(true)

    // Simulate standard 1.2s bank network processing delay
    setTimeout(() => {
      setIsProcessing(false)
      onMockSuccess()
    }, 1200)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Sample Card Indicator Banner */}
      <div className="p-3 rounded bg-brand/5 border border-brand/20 flex items-center justify-between text-xs text-text">
        <div className="flex items-center gap-2">
          <Icon name="credit_card" className="text-action text-base" />
          <span className="font-semibold">Stripe Sandbox Test Environment</span>
        </div>
        <span className="tabular-nums text-[11px] bg-brand/10 text-action px-2 py-0.5 rounded font-bold">
          TEST MODE
        </span>
      </div>

      <div className="space-y-3">
        {/* Card Number */}
        <div>
          <label className="block text-xs font-semibold text-text mb-1">
            Card Number
          </label>
          <div className="relative">
            <input
              type="text"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              required
              placeholder="4242 4242 4242 4242"
              className="w-full px-3 py-2 text-sm rounded border border-line bg-surface focus:outline-none focus:border-brand tabular-nums"
            />
            <div className="absolute right-3 top-2.5 flex items-center gap-1 text-xs text-text-secondary">
              <span className="font-bold text-blue-600">VISA</span>
              <span className="font-bold text-amber-500">MC</span>
            </div>
          </div>
        </div>

        {/* Expiry & CVC */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-text mb-1">
              Expiration Date
            </label>
            <input
              type="text"
              value={expiry}
              onChange={(e) => setExpiry(e.target.value)}
              required
              placeholder="MM/YY"
              className="w-full px-3 py-2 text-sm rounded border border-line bg-surface focus:outline-none focus:border-brand tabular-nums"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-text mb-1">
              Security Code (CVC)
            </label>
            <input
              type="password"
              maxLength={4}
              value={cvc}
              onChange={(e) => setCvc(e.target.value)}
              required
              placeholder="123"
              className="w-full px-3 py-2 text-sm rounded border border-line bg-surface focus:outline-none focus:border-brand tabular-nums"
            />
          </div>
        </div>

        {/* Cardholder Name */}
        <div>
          <label className="block text-xs font-semibold text-text mb-1">
            Cardholder Name
          </label>
          <input
            type="text"
            value={cardHolder}
            onChange={(e) => setCardHolder(e.target.value)}
            required
            placeholder="FULL NAME ON CARD"
            className="w-full px-3 py-2 text-sm rounded border border-line bg-surface focus:outline-none focus:border-brand uppercase"
          />
        </div>

        {/* Save Card Checkbox */}
        <label className="flex items-center gap-2 cursor-pointer text-xs text-text-secondary select-none pt-1">
          <input
            type="checkbox"
            checked={saveCard}
            onChange={(e) => setSaveCard(e.target.checked)}
            className="w-3.5 h-3.5 rounded text-brand focus:ring-brand border-line"
          />
          <span>Save this card for 1-click future checkout (Nexus Escrow Tokenized)</span>
        </label>
      </div>

      <Button
        type="submit"
        disabled={isProcessing}
        className="w-full py-5 text-sm font-bold uppercase tracking-wider bg-action hover:bg-action/90 text-white rounded shadow-xs cursor-pointer transition-all disabled:opacity-60"
      >
        {isProcessing ? (
          <span className="opacity-80 animate-pulse tracking-widest">
            Processing...
          </span>
        ) : (
          `Pay Now • ${formatVND(amount)}`
        )}
      </Button>
    </form>
  )
}

export default function StripePaymentForm({
  clientSecret,
  amount,
  returnUrl,
  onMockSuccess,
}: StripePaymentFormProps) {
  const isMockSecret = clientSecret.startsWith('pi_mock_')
  const stripePromise = getStripePromise()

  return (
    <div className="rounded border border-line bg-surface p-5 sm:p-6 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <Icon name="credit_card" className="text-brand text-xl" />
          <h2 className="text-base font-bold text-text">Card Information</h2>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-text-secondary">
          <Icon name="lock" className="text-success text-[14px]" />
          <span>256-bit Encrypted</span>
        </div>
      </div>

      {isMockSecret ? (
        <MockStripeForm amount={amount} onMockSuccess={onMockSuccess} />
      ) : (
        <Elements
          stripe={stripePromise}
          options={{
            clientSecret,
            // Khung thẻ cùng ngôn ngữ với giao diện (không theo ngôn ngữ trình duyệt)
            locale: 'en',
            appearance: {
              theme: 'stripe',
              variables: {
                colorPrimary: '#C2410C',
                colorBackground: '#FFFFFF',
                colorText: '#111827',
                borderRadius: '4px',
              },
            },
          }}
        >
          <RealStripeForm amount={amount} returnUrl={returnUrl} />
        </Elements>
      )}

      {/* Security assurances */}
      <div className="pt-3 border-t border-line text-[11px] text-text-secondary space-y-1.5">
        <div className="flex items-center gap-2">
          <Icon name="verified_user" className="text-success text-[14px]" />
          <span>PCI-DSS Level 1 Certified: Your card number is never stored on our servers.</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-brand text-[14px]" />
          <span>Nexus Escrow: Payment is held securely until package delivery is verified.</span>
        </div>
      </div>
    </div>
  )
}

