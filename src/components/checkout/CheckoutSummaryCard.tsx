import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import type { PaymentMethod } from '@/types'
import { formatVND } from '@/utils/format'

interface CheckoutSummaryCardProps {
  itemsCount: number
  totalWeightGrams?: number
  subtotal: number
  shippingFee: number
  expectedDeliveryTime?: string | null
  isCalculatingFee?: boolean
  shippingFeeError?: string | null
  isLegacyAddress?: boolean
  onRetryFee?: () => void
  hasAddress?: boolean
  totalAmount: number
  paymentMethod: PaymentMethod
  isSubmitting: boolean
  disabled: boolean
  onSubmit: () => void
}

function formatExpectedDelivery(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatWeight(grams: number): string {
  if (grams >= 1000) {
    return `${(grams / 1000).toFixed(grams % 1000 === 0 ? 0 : 1)} kg`
  }
  return `${grams} g`
}

export default function CheckoutSummaryCard({
  itemsCount,
  totalWeightGrams = 0,
  subtotal,
  shippingFee,
  expectedDeliveryTime = null,
  isCalculatingFee = false,
  shippingFeeError = null,
  isLegacyAddress = false,
  onRetryFee,
  hasAddress = true,
  totalAmount,
  paymentMethod,
  isSubmitting,
  disabled,
  onSubmit,
}: CheckoutSummaryCardProps) {
  const ctaButtonText =
    paymentMethod === 'PAYOS' ? 'Proceed to Payment' : 'Confirm & Place Order'
  const expectedDateText = formatExpectedDelivery(expectedDeliveryTime)

  return (
    <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <h2 className="text-base font-bold text-text">Order Summary</h2>
        <span className="text-xs text-text-secondary">
          {itemsCount} item{itemsCount === 1 ? '' : 's'}
          {totalWeightGrams > 0 ? ` • ${formatWeight(totalWeightGrams)}` : ''}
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

        <div className="space-y-1.5">
          <div className="flex justify-between items-center gap-2">
            <span className="inline-flex items-center gap-1.5">
              <span>GHN Shipping Fee:</span>
              <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-action">
                GHN
              </span>
            </span>

            {isCalculatingFee ? (
              <span
                aria-label="Calculating shipping fee"
                className="inline-block h-4 w-20 animate-pulse rounded bg-line"
              />
            ) : !hasAddress ? (
              <span className="text-xs text-text-secondary italic">Select address</span>
            ) : isLegacyAddress ? (
              <span className="text-xs font-semibold text-amber-700">Address update required</span>
            ) : shippingFeeError ? (
              <span className="text-xs font-semibold text-danger">Unavailable</span>
            ) : (
              <span className="font-semibold text-text tabular-nums">
                {shippingFee === 0 ? (
                  <span className="text-success font-bold">FREE</span>
                ) : (
                  formatVND(shippingFee)
                )}
              </span>
            )}
          </div>

          {/* Expected delivery date or skeleton */}
          {isCalculatingFee ? (
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-block h-3 w-28 animate-pulse rounded bg-line/70" />
              <span className="inline-block h-3 w-24 animate-pulse rounded bg-line/70" />
            </div>
          ) : (
            !isLegacyAddress &&
            !shippingFeeError &&
            expectedDateText && (
              <div className="flex items-center justify-between text-[11px] text-text-secondary">
                <span className="inline-flex items-center gap-1">
                  <Icon name="local_shipping" className="text-[14px] text-action" />
                  <span>Estimated delivery:</span>
                </span>
                <span className="font-medium text-text">{expectedDateText}</span>
              </div>
            )
          )}

          {/* Legacy address reminder */}
          {!isCalculatingFee && isLegacyAddress && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-900 leading-relaxed">
              Your selected address uses an older area code. Please update its province, district, and ward in the Delivery Address section to calculate GHN shipping.
            </div>
          )}

          {/* Error state + retry */}
          {!isCalculatingFee && !isLegacyAddress && shippingFeeError && (
            <div className="rounded border border-danger/30 bg-danger/5 p-2 flex items-center justify-between gap-2 text-[11px] text-danger">
              <span>{shippingFeeError}</span>
              {onRetryFee && (
                <button
                  type="button"
                  onClick={onRetryFee}
                  className="inline-flex items-center gap-1 rounded border border-danger/30 bg-surface px-2 py-0.5 font-semibold text-danger hover:bg-danger/10 shrink-0 cursor-pointer"
                >
                  <Icon name="refresh" className="text-[13px]" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Total Amount */}
      <div className="flex justify-between items-baseline pt-1">
        <div>
          <span className="text-sm font-bold text-text block">Total Amount:</span>
          <span className="text-[11px] text-text-secondary">(VAT & GHN shipping included)</span>
        </div>
        {isCalculatingFee ? (
          <span className="inline-block h-7 w-28 animate-pulse rounded bg-line" />
        ) : (
          <span className="text-xl sm:text-2xl font-bold text-price-red tabular-nums">
            {formatVND(totalAmount)}
          </span>
        )}
      </div>

      {/* CTA Button */}
      <Button
        type="button"
        disabled={disabled || isSubmitting || isCalculatingFee || isLegacyAddress || Boolean(shippingFeeError)}
        aria-busy={isSubmitting}
        onClick={onSubmit}
        className="w-full py-5 text-sm font-bold uppercase tracking-wider bg-action hover:bg-action/90 text-white shadow-xs rounded cursor-pointer transition-all disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {isSubmitting ? (
          <span className="inline-flex items-center gap-2">
            <Icon name="progress_activity" className="animate-spin text-[18px]" />
            Placing order...
          </span>
        ) : isCalculatingFee ? (
          <span className="inline-flex items-center gap-2">
            <Icon name="progress_activity" className="animate-spin text-[18px]" />
            Calculating shipping...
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

