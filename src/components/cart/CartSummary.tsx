import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { useToast } from '@/hooks/useToast'
import type { CheckoutLocationState } from '@/types'
import { formatVND } from '@/utils/format'

interface CartSummaryProps {
  selectedCount: number
  selectedSubtotal: number
  /** id các dòng đã tick (cart items[].id): Checkout chỉ đặt đúng các món này */
  selectedItemIds: string[]
}

export default function CartSummary({
  selectedCount,
  selectedSubtotal,
  selectedItemIds,
}: CartSummaryProps) {
  const { t } = useTranslation('cart')
  const navigate = useNavigate()
  const { showToast } = useToast()
  const handleCheckout = () => {
    if (selectedCount === 0) {
      showToast({
        type: 'warning',
        title: t('toast.noItemsTitle'),
        message: t('toast.noItemsMessage'),
      })
      return
    }

    navigate(ROUTES.checkout, { state: { selectedItemIds } satisfies CheckoutLocationState })
  }

  return (
    <div className="rounded border border-line bg-surface p-5 sm:p-6 sticky top-24 shadow-2xs">
      <h2 className="text-base sm:text-lg font-bold text-text pb-3 border-b border-line flex items-center justify-between">
        <span>{t('summary.title')}</span>
        <span className="text-xs font-normal text-text-secondary">
          {t('summary.selectedCount', { count: selectedCount })}
        </span>
      </h2>

      {/* Calculations */}
      <div className="py-4 flex flex-col gap-3 text-sm text-text-secondary border-b border-line">
        <div className="flex justify-between items-center">
          <span>{t('summary.subtotal')}</span>
          <span className="font-semibold text-text tabular-nums">
            {formatVND(selectedSubtotal)}
          </span>
        </div>

        {/* Shipping */}
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1">
            <span>{t('summary.estimatedShipping')}</span>
            <span title={t('summary.shippingTooltip')}>
              <Icon name="help" className="text-[14px] text-text-secondary" />
            </span>
          </span>
          <div className="text-right">
            <span className="text-success font-semibold">{t('summary.free')}</span>
          </div>
        </div>

        {/* Escrow Protection Fee */}
        <div className="flex justify-between items-center">
          <span className="flex items-center gap-1 text-text-secondary">
            <Icon name="shield" className="text-[15px] text-tertiary" />
            <span>{t('summary.escrowProtection')}</span>
          </span>
          <span className="font-medium text-xs text-text">{t('summary.escrowIncluded')}</span>
        </div>
      </div>

      {/* Total Payment */}
      <div className="py-3 flex flex-col gap-0.5">
        <div className="flex items-baseline justify-between">
          <span className="font-semibold text-sm text-text">{t('summary.totalPayment')}</span>
          <span className="text-xl sm:text-2xl text-price-red font-bold tabular-nums">
            {formatVND(selectedSubtotal)}
          </span>
        </div>
        <div className="text-right text-[11px] text-text-secondary">
          {t('summary.vatIncluded')}
        </div>
      </div>

      {/* Checkout CTA Button */}
      <button
        type="button"
        onClick={handleCheckout}
        disabled={selectedCount === 0}
        className="w-full h-11 mt-3 bg-action hover:bg-action-active text-white font-semibold text-sm rounded flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        <span>{t('summary.proceedCheckout', { count: selectedCount })}</span>
        <Icon name="arrow_forward" className="text-[18px]" />
      </button>

      {/* Security & Guarantee Trust Badges */}
      <div className="mt-5 pt-4 border-t border-line flex flex-col gap-2.5 text-xs text-text-secondary">
        <div className="flex items-center gap-2">
          <Icon name="verified_user" className="text-[18px] text-success shrink-0" />
          <span>
            <strong className="text-text">{t('summary.escrowBadgeTitle')}</strong> {t('summary.escrowBadgeDesc')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="replay" className="text-[18px] text-tertiary shrink-0" />
          <span>
            <strong className="text-text">{t('summary.returnsBadgeTitle')}</strong> {t('summary.returnsBadgeDesc')}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="lock" className="text-[18px] text-amber-600 shrink-0" />
          <span>{t('summary.sslBadge')}</span>
        </div>
      </div>
    </div>
  )
}
