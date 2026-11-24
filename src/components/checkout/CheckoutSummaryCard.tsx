import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import type { CoinWallet, PaymentMethod } from '@/types'
import { formatCoins, lockedCoins } from '@/utils/coin'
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
  wallet?: CoinWallet | null
  walletLoading?: boolean
  useCoinsEnabled?: boolean
  onToggleUseCoins?: (enabled: boolean) => void
  selectedCoins?: number
  maxCoins?: number
  onChangeCoins?: (coins: number) => void
  coinDiscountAmount?: number
  payableAmount?: number
}

function formatExpectedDelivery(iso: string | null | undefined, locale: string): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(locale === 'vi' ? 'vi-VN' : 'en-GB', {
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
  wallet = null,
  walletLoading = false,
  useCoinsEnabled = false,
  onToggleUseCoins,
  selectedCoins = 0,
  maxCoins = 0,
  onChangeCoins,
  coinDiscountAmount = 0,
  payableAmount,
}: CheckoutSummaryCardProps) {
  const { t, i18n } = useTranslation('checkout')
  const ctaButtonText =
    paymentMethod === 'PAYOS' ? t('summary.proceedPayment') : t('summary.confirmPlaceOrder')
  const expectedDateText = formatExpectedDelivery(expectedDeliveryTime, i18n.language)
  const effectivePayableAmount = payableAmount ?? totalAmount
  const locked = wallet ? lockedCoins(wallet) : 0
  const isPayos = paymentMethod === 'PAYOS'
  const canToggleCoins = Boolean(isPayos && wallet && maxCoins > 0 && onToggleUseCoins)

  return (
    <aside className="sticky top-20 rounded border border-line bg-surface p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <h2 className="text-base font-bold text-text">{t('summary.title')}</h2>
        <span className="text-xs text-text-secondary">
          {t('summary.itemCount', { count: itemsCount })}
          {totalWeightGrams > 0 ? ` • ${formatWeight(totalWeightGrams)}` : ''}
        </span>
      </div>

      {/* Hàng chỉ được giữ (15 phút) sau khi đặt đơn trả qua PayOS; COD không giữ chỗ */}
      {paymentMethod === 'PAYOS' && (
        <div className="rounded bg-amber-500/10 border border-amber-500/20 p-2.5 flex items-center gap-1.5 text-xs text-amber-800 dark:text-amber-300">
          <Icon name="timer" className="text-[16px] text-amber-600 shrink-0" />
          <span>{t('summary.holdNotice')}</span>
        </div>
      )}

      {/* Cost Breakdown */}
      <div className="space-y-2.5 text-xs sm:text-sm text-text-secondary py-2 border-b border-line">
        <div className="flex justify-between items-center">
          <span>{t('summary.itemsSubtotal')}</span>
          <span className="font-semibold text-text tabular-nums">{formatVND(subtotal)}</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex justify-between items-center gap-2">
            <span className="inline-flex items-center gap-1.5">
              <span>{t('summary.ghnShippingFee')}</span>
              <span className="rounded bg-brand/10 px-1.5 py-0.5 text-[10px] font-bold text-action">
                GHN
              </span>
            </span>

            {isCalculatingFee ? (
              <span
                aria-label={t('summary.calculatingFeeAria')}
                className="inline-block h-4 w-20 animate-pulse rounded bg-line"
              />
            ) : !hasAddress ? (
              <span className="text-xs text-text-secondary italic">{t('summary.selectAddress')}</span>
            ) : isLegacyAddress ? (
              <span className="text-xs font-semibold text-amber-700">{t('summary.addressUpdateRequired')}</span>
            ) : shippingFeeError ? (
              <span className="text-xs font-semibold text-danger">{t('summary.unavailable')}</span>
            ) : (
              <span className="font-semibold text-text tabular-nums">
                {shippingFee === 0 ? (
                  <span className="text-success font-bold">{t('summary.freeUpper')}</span>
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
                  <span>{t('summary.estimatedDelivery')}</span>
                </span>
                <span className="font-medium text-text">{expectedDateText}</span>
              </div>
            )
          )}

          {/* Legacy address reminder */}
          {!isCalculatingFee && isLegacyAddress && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-[11px] text-amber-900 leading-relaxed">
              {t('summary.legacyReminder')}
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
                  <span>{t('summary.retry')}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {coinDiscountAmount > 0 && (
          <div className="flex justify-between items-center text-success">
            <span>{t('summary.coinDiscount', { coins: formatCoins(selectedCoins) })}</span>
            <span className="font-semibold tabular-nums">−{formatVND(coinDiscountAmount)}</span>
          </div>
        )}
      </div>

      {/* Nexus Coins Redemption Box */}
      {(walletLoading || wallet) && (
        <div className="rounded border border-line bg-canvas/60 p-3 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 font-semibold text-text cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPayos && useCoinsEnabled && maxCoins > 0}
                disabled={!canToggleCoins || isSubmitting}
                onChange={(e) => onToggleUseCoins?.(e.target.checked)}
                className="size-4 accent-[var(--color-action)] disabled:cursor-not-allowed"
              />
              <span className="inline-flex items-center gap-1">
                <Icon name="monetization_on" className="text-[16px] text-amber-500" />
                {t('summary.useCoins')}
              </span>
            </label>
            {walletLoading ? (
              <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-line" />
            ) : wallet ? (
              <span className="text-text-secondary tabular-nums">
                {t('summary.availableCoins')}{' '}
                <strong className="text-text">{t('summary.coinsUnit', { coins: formatCoins(wallet.availableBalance) })}</strong>
              </span>
            ) : null}
          </div>

          {!isPayos ? (
            <p className="m-0 text-[11px] text-text-secondary">
              {t('summary.switchPayosForCoins')}
            </p>
          ) : wallet && locked > 0 ? (
            <p className="m-0 text-[11px] text-amber-800 dark:text-amber-300">
              {t('summary.lockedWelcomeCoins', { coins: formatCoins(locked) })}
            </p>
          ) : null}

          {isPayos && wallet && maxCoins === 0 && wallet.availableBalance > 0 && (
            <p className="m-0 text-[11px] text-text-secondary">
              {t('summary.minPayosCash', { amount: formatVND(wallet.minCashPayableVnd) })}
            </p>
          )}

          {isPayos && useCoinsEnabled && wallet && maxCoins > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-line/80">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={maxCoins}
                  step={1}
                  aria-label={t('summary.coinsToUseAria')}
                  disabled={isSubmitting}
                  value={selectedCoins}
                  onChange={(e) => {
                    const parsed = Number(e.target.value)
                    onChangeCoins?.(Number.isFinite(parsed) ? parsed : 0)
                  }}
                  className="h-8 min-w-0 flex-1 rounded border border-line bg-surface px-2.5 text-xs font-semibold text-text tabular-nums focus:border-action focus:outline-none"
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={isSubmitting || selectedCoins === maxCoins}
                  onClick={() => onChangeCoins?.(maxCoins)}
                  className="h-8 px-2.5 text-xs shrink-0"
                >
                  {t('summary.maxCoins', { coins: formatCoins(maxCoins) })}
                </Button>
              </div>
              <p className="m-0 text-[11px] text-text-secondary">
                {t('summary.coinPolicyHint', { percent: wallet.maxDiscountPercent, min: formatVND(wallet.minCashPayableVnd) })}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Total Amount */}
      <div className="flex justify-between items-baseline pt-1">
        <div>
          <span className="text-sm font-bold text-text block">{t('summary.totalAmount')}</span>
          <span className="text-[11px] text-text-secondary">{t('summary.vatAndShipping')}</span>
        </div>
        {isCalculatingFee ? (
          <span className="inline-block h-7 w-28 animate-pulse rounded bg-line" />
        ) : (
          <div className="text-right">
            {coinDiscountAmount > 0 && (
              <span className="block text-xs text-text-secondary line-through tabular-nums">
                {formatVND(totalAmount)}
              </span>
            )}
            <span className="text-xl sm:text-2xl font-bold text-price-red tabular-nums">
              {formatVND(effectivePayableAmount)}
            </span>
          </div>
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
            {t('summary.placingOrder')}
          </span>
        ) : isCalculatingFee ? (
          <span className="inline-flex items-center gap-2">
            <Icon name="progress_activity" className="animate-spin text-[18px]" />
            {t('summary.calculatingShipping')}
          </span>
        ) : (
          `${ctaButtonText} • ${formatVND(effectivePayableAmount)}`
        )}
      </Button>

      {/* Trust & Escrow Guarantee Badges */}
      <div className="pt-2 border-t border-line space-y-2 text-[11px] text-text-secondary">
        <div className="flex items-center gap-2">
          <Icon name="verified" className="text-success text-[14px]" />
          <span>{t('summary.badgeGenuine')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="shield" className="text-brand text-[14px]" />
          <span>{t('summary.badgeEscrow')}</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="sync" className="text-text-secondary text-[14px]" />
          <span>{t('summary.badgeReturns')}</span>
        </div>
      </div>
    </aside>
  )
}
