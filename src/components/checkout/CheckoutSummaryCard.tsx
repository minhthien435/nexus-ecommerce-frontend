import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import type { PaymentMethod } from '@/types'
import { formatVND } from '@/utils/format'

interface CheckoutSummaryCardProps {
  itemsCount: number
  subtotal: number
  shippingFee: number
  totalAmount: number
  paymentMethod: PaymentMethod
  isSubmitting: boolean
  disabled: boolean
  onSubmit: () => void
}

export default function CheckoutSummaryCard({
  itemsCount,
  subtotal,
  shippingFee,
  totalAmount,
  paymentMethod,
  isSubmitting,
  disabled,
  onSubmit,
}: CheckoutSummaryCardProps) {
  const ctaButtonText =
    paymentMethod === 'PAYOS' ? 'Proceed to Payment' : 'Confirm & Place Order'

  return (
    <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <h2 className="text-base font-bold text-text">Order Summary</h2>
        <span className="text-xs text-text-secondary">
          {itemsCount} item{itemsCount === 1 ? '' : 's'}
        </span>
      </div>

      {/* Hàng chỉ được giữ (15 phút) sau khi đặt đơn trả qua PayOS; COD không giữ chỗ */}
      {paymentMethod === 'PAYOS' && (
        <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2.5 flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-300">
          <Icon name="timer" className="text-[16px] text-amber-600 shrink-0" />
          <span>After you place the order, your items are held for 15 minutes while you pay.</span>
        </div>
      )}

      {/* Cost Breakdown */}
      <div className="space-y-2.5 text-xs sm:text-sm text-text-secondary py-2 border-b border-line">
        <div className="flex justify-between items-center">
          <span>Items Subtotal:</span>
          <span className="font-semibold text-text tabular-nums">{formatVND(subtotal)}</span>
        </div>

        <div className="flex justify-between items-center">
          <span>Estimated Shipping:</span>
          <span className="font-semibold text-text tabular-nums">
            {shippingFee === 0 ? (
              <span className="text-success font-bold">FREE</span>
            ) : (
              formatVND(shippingFee)
            )}
          </span>
        </div>
      </div>

      {/* Total Amount */}
      <div className="flex justify-between items-baseline pt-1">
        <div>
          <span className="text-sm font-bold text-text block">Total Amount:</span>
          <span className="text-[11px] text-text-secondary">(VAT included)</span>
        </div>
        <span className="text-xl sm:text-2xl font-bold text-price-red tabular-nums">
          {formatVND(totalAmount)}
        </span>
      </div>

      {/* CTA Button */}
      <Button
        type="button"
        disabled={disabled || isSubmitting}
        aria-busy={isSubmitting}
        onClick={onSubmit}
        className="w-full py-5 text-sm font-bold uppercase tracking-wider bg-action hover:bg-action/90 text-white shadow-xs rounded cursor-pointer transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <span className="inline-flex items-center gap-2">
            <Icon name="progress_activity" className="animate-spin text-[18px]" />
            Placing order...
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

