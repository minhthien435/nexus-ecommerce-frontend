import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import type { PaymentMethod } from '@/types'

interface CheckoutPaymentMethodProps {
  selectedMethod: PaymentMethod
  onChangeMethod: (method: PaymentMethod) => void
}

interface PaymentOption {
  id: PaymentMethod
  iconName: string
  recommended?: boolean
}

const PAYMENT_OPTIONS: readonly PaymentOption[] = [
  { id: 'PAYOS', iconName: 'qr_code_2', recommended: true },
  { id: 'COD', iconName: 'payments' },
] as const

export default function CheckoutPaymentMethod({ selectedMethod, onChangeMethod }: CheckoutPaymentMethodProps) {
  const { t } = useTranslation('checkout')

  return (
    <section className="rounded border border-line bg-surface p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-text text-surface flex items-center justify-center text-xs font-bold">
            3
          </span>
          <h2 className="text-base font-bold text-text">{t('paymentMethod.title')}</h2>
        </div>

        <div className="flex items-center gap-1 text-xs text-text-secondary">
          <Icon name="lock" className="text-[14px] text-success" />
          <span>{t('paymentMethod.securePayment')}</span>
        </div>
      </div>

      <div className="space-y-3">
        {PAYMENT_OPTIONS.map((option) => {
          const isSelected = selectedMethod === option.id

          return (
            <label
              key={option.id}
              className={`flex items-start gap-3.5 p-3.5 sm:p-4 rounded border transition-all cursor-pointer ${
                isSelected ? 'border-brand bg-brand/5 ring-1 ring-brand' : 'border-line hover:border-text-secondary/50 bg-surface'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value={option.id}
                checked={isSelected}
                onChange={() => onChangeMethod(option.id)}
                className="mt-1 text-brand focus:ring-brand cursor-pointer"
              />

              <div className="flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-xs sm:text-sm text-text">
                    {t(`paymentMethod.methods.${option.id}.title`)}
                  </span>
                  {option.recommended && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-brand text-white uppercase tracking-wider">
                      {t('paymentMethod.recommended')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {t(`paymentMethod.methods.${option.id}.description`)}
                </p>
                {option.id === 'PAYOS' && isSelected && (
                  <p className="m-0 pt-1 flex items-center gap-1 text-[11px] text-text-secondary">
                    <Icon name="open_in_new" className="text-[13px]" />
                    {t('paymentMethod.payosRedirectHint')}
                  </p>
                )}
              </div>

              <div className="w-8 h-8 rounded bg-surface-container flex items-center justify-center text-text-secondary shrink-0">
                <Icon name={option.iconName} className="text-[18px]" />
              </div>
            </label>
          )
        })}
      </div>
    </section>
  )
}
