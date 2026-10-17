import { useState } from 'react'
import { useNavigate } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import { formatVND } from '@/utils/format'

interface CartSummaryProps {
  selectedCount: number
  selectedSubtotal: number
  hasOutOfStockSelected: boolean
}

export default function CartSummary({
  selectedCount,
  selectedSubtotal,
  hasOutOfStockSelected,
}: CartSummaryProps) {
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [couponCode, setCouponCode] = useState('')
  const [discountAmount, setDiscountAmount] = useState(0)
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null)

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = couponCode.trim().toUpperCase()
    if (!trimmed) {
      showToast({ type: 'error', title: 'Invalid code', message: 'Please enter a coupon code.' })
      return
    }

    // Supported promo codes for testing
    if (trimmed === 'NEXUS50' || trimmed === 'NEXUSNEW500') {
      const discount = Math.min(50000, selectedSubtotal)
      setDiscountAmount(discount)
      setAppliedCoupon(trimmed)
      showToast({
        type: 'success',
        title: 'Coupon applied',
        message: `Promo code ${trimmed} applied: -${formatVND(discount)}`,
      })
    } else {
      showToast({
        type: 'error',
        title: 'Coupon not found',
        message: 'This coupon code is invalid or has expired.',
      })
    }
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    setDiscountAmount(0)
    setCouponCode('')
    showToast({ type: 'info', title: 'Coupon removed', message: 'The coupon discount has been removed.' })
  }

  const grandTotal = Math.max(0, selectedSubtotal - discountAmount)

  const handleCheckout = () => {
    if (selectedCount === 0) {
      showToast({
        type: 'info',
        title: 'No items selected',
        message: 'Please select at least one item to proceed to checkout.',
      })
      return
    }

    if (hasOutOfStockSelected) {
      showToast({
        type: 'error',
        title: 'Out of stock item',
        message: 'Please uncheck or remove out-of-stock items before checkout.',
      })
      return
    }

    navigate(ROUTES.checkout)
  }

  return (
    <div className="rounded border border-line bg-surface p-5 sm:p-6 sticky top-24 shadow-2xs">
      <h2 className="text-base sm:text-lg font-bold text-text pb-3 border-b border-line flex items-center justify-between">
        <span>Order Summary</span>
        <span className="text-xs font-normal text-text-secondary">
          {selectedCount} item{selectedCount === 1 ? '' : 's'} selected
        </span>
      </h2>

      {/* Calculations */}
      <div className="py-4 flex flex-col gap-3 text-sm text-text-secondary border-b border-line">
        <div className="flex justify-between items-center">
          <span>Subtotal:</span>
          <span className="font-semibold text-text font-mono">
            {formatVND(selectedSubtotal)}
          </span>
        </div>

        {/* Voucher discount */}
        {appliedCoupon && discountAmount > 0 && (
          <div className="flex justify-between items-center text-success">
            <span className="flex items-center gap-1.5">
              <span>Voucher ({appliedCoupon}):</span>
              <button
                type="button"
                onClick={handleRemoveCoupon}
                className="text-text-secondary hover:text-danger text-xs cursor-pointer"
                title="Remove voucher"
              >
                (remove)
              </button>
            </span>
            <span className="font-semibold font-mono">
              -{formatVND(discountAmount)}
            </span>
          </div>
        )}

        {/* Shipping */}
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1">
            <span>Estimated Shipping:</span>
            <span title="Free standard delivery across Vietnam">
              <Icon name="help" className="text-[14px] text-text-secondary" />
            </span>
          </span>
          <div className="text-right">
            <span className="text-success font-semibold">Free</span>
          </div>
        </div>

        {/* Escrow Protection Fee */}
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1 text-text-secondary">
            <Icon name="shield" className="text-[15px] text-tertiary" />
            <span>Escrow Protection:</span>
          </span>
          <span className="font-medium text-xs text-text">0₫ (Included)</span>
        </div>
      </div>

      {/* Total Payment */}
      <div className="py-3 flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold text-sm text-text">Total Payment:</span>
          <span className="text-xl sm:text-2xl text-price-red font-bold font-mono">
            {formatVND(grandTotal)}
          </span>
        </div>
        <div className="text-right text-[11px] text-text-secondary">
          (VAT included where applicable)
        </div>
      </div>

      {/* Coupon form */}
      {!appliedCoupon && (
        <form onSubmit={handleApplyCoupon} className="my-3">
          <label htmlFor="coupon-input" className="block text-xs text-text-secondary mb-1.5">
            Have a voucher code? (Try: <span className="font-mono text-brand font-semibold">NEXUS50</span>)
          </label>
          <div className="flex gap-2">
            <input
              id="coupon-input"
              type="text"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value)}
              placeholder="Enter voucher code"
              className="flex-1 h-9 px-3 rounded border border-line text-xs uppercase focus:border-brand outline-none"
            />
            <button
              type="submit"
              className="px-3.5 h-9 bg-surface-container hover:bg-surface-container-high border border-line text-text text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              Apply
            </button>
          </div>
        </form>
      )}

      {/* Checkout CTA Button */}
      <button
        type="button"
        onClick={handleCheckout}
        disabled={selectedCount === 0 || hasOutOfStockSelected}
        className="w-full h-11 mt-3 bg-action hover:bg-action-active text-white font-semibold text-sm rounded flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <span>Proceed to Checkout ({selectedCount})</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </button>

      {hasOutOfStockSelected && (
        <p className="mt-2 text-center text-xs text-danger font-medium">
          Please remove or uncheck out-of-stock items to continue.
        </p>
      )}

      {/* Security & Guarantee Trust Badges */}
      <div className="mt-5 pt-4 border-t border-line flex flex-col gap-2.5 text-xs text-text-secondary">
        <div className="flex items-center gap-2">
          <Icon name="verified_user" className="text-[18px] text-success shrink-0" />
          <span>
            <strong className="text-text">100% Escrow Protection:</strong> Funds held safely until product delivery.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="replay" className="text-[18px] text-tertiary shrink-0" />
          <span>
            <strong className="text-text">7-Day Free Returns</strong> on all verified orders.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="lock" className="text-[18px] text-amber-600 shrink-0" />
          <span>Encrypted payment with 256-bit SSL protection.</span>
        </div>
      </div>
    </div>
  )
}
