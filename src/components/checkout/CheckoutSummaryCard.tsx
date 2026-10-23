import { useEffect, useState } from 'react'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import type { PaymentMethod } from '@/types'
import { formatCountdown, formatVND } from '@/utils/format'

interface CheckoutSummaryCardProps {
  itemsCount: number
  subtotal: number
  shippingFee: number
  discountAmount: number
  totalAmount: number
  paymentMethod: PaymentMethod
  isSubmitting: boolean
  disabled: boolean
  onSubmit: () => void
}

const RESERVATION_SECONDS = 15 * 60 // 15 minutes hold guarantee

export default function CheckoutSummaryCard({
  itemsCount,
  subtotal,
  shippingFee,
  discountAmount,
  totalAmount,
  paymentMethod,
  isSubmitting,
  disabled,
  onSubmit,
}: CheckoutSummaryCardProps) {
  const [remainingSeconds, setRemainingSeconds] = useState(RESERVATION_SECONDS)

  useEffect(() => {
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0))
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  const ctaButtonText =
    paymentMethod === 'STRIPE' ? 'Proceed to Payment' : 'Confirm & Place Order'

  return (
    <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <h2 className="text-base font-bold text-text">Order Summary</h2>
        <span className="text-xs text-text-secondary">
          {itemsCount} item{itemsCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* 15-Minute Reservation Countdown */}
      <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2.5 flex items-center justify-between text-xs text-amber-800 dark:text-amber-300">
        <div className="flex items-center gap-1.5 font-medium">
          <Icon name="timer" className="text-[16px] text-amber-600" />
          <span>Items reserved for:</span>
        </div>
        <span className="font-mono font-bold text-sm tracking-wider">
          {formatCountdown(remainingSeconds)}
        </span>
      </div>

      {/* Cost Breakdown */}
      <div className="space-y-2.5 text-xs sm:text-sm text-text-secondary py-2 border-b border-line">
        <div className="flex justify-between items-center">
          <span>Items Subtotal:</span>
          <span className="font-semibold text-text font-mono">{formatVND(subtotal)}</span>
        </div>

        <div className="flex justify-between items-center">
          <span>Estimated Shipping:</span>
          <span className="font-semibold text-text font-mono">
            {shippingFee === 0 ? (
              <span className="text-success font-bold">FREE</span>
            ) : (
              formatVND(shippingFee)
            )}
          </span>
        </div>

        {discountAmount > 0 && (
          <div className="flex justify-between items-center text-price-red">
            <span>Voucher Discount:</span>
            <span className="font-semibold font-mono">-{formatVND(discountAmount)}</span>
          </div>
        )}
      </div>

      {/* Total Amount */}
      <div className="flex justify-between items-baseline pt-1">
        <div>
          <span className="text-sm font-bold text-text block">Total Amount:</span>
          <span className="text-[11px] text-text-secondary">(VAT included)</span>
        </div>
        <span className="text-xl sm:text-2xl font-bold text-price-red font-mono">
          {formatVND(totalAmount)}
        </span>
      </div>

      {/* CTA Button */}
      <Button
        type="button"
        disabled={disabled || isSubmitting}
        onClick={onSubmit}
        className="w-full py-5 text-sm font-bold uppercase tracking-wider bg-action hover:bg-action/90 text-white shadow-xs rounded cursor-pointer transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <span className="opacity-80 animate-pulse tracking-widest">
            Processing...
          </span>
        ) : (
          `${ctaButtonText} • ${formatVND(totalAmount)}`
        )}
      </Button>

      {/* Trust & Escrow Guarantee Badges */}
      <div className="pt-2 border-t border-line space-y-2 text-[11px] text-text-secondary">
        <div className="flex items-center gap-2">
          <Icon name="verified" className="text-success text-[14px]" />
          <span>100% Genuine and authentic merchandise</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-brand text-[14px]" />
          <span>Nexus Escrow: Funds released only after delivery</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="sync" className="text-text-secondary text-[14px]" />
          <span>7-day free replacement & return policy</span>
        </div>
      </div>
    </aside>
  )
}

