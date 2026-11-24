import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'

interface QuantityInputProps {
  value: number
  /** Tồn kho khả dụng của SKU đang chọn: không cho chọn quá số này */
  max: number
  onChange: (value: number) => void
  disabled?: boolean
}

const STEP_BUTTON =
  'flex size-9 items-center justify-center text-ink transition-colors hover:text-action disabled:cursor-not-allowed disabled:text-muted disabled:opacity-50'

// Ô số lượng có nút -/+ (FE-206: số lượng không vượt tồn kho khả dụng)
export default function QuantityInput({ value, max, onChange, disabled }: QuantityInputProps) {
  const { t } = useTranslation('catalog')
  const clamp = (n: number) => Math.min(Math.max(1, Math.floor(n) || 1), Math.max(1, max))
  return (
    <div className="inline-flex items-center rounded border border-line bg-surface">
      <button type="button" aria-label={t('quantity.decrease')} className={STEP_BUTTON} disabled={disabled || value <= 1} onClick={() => onChange(clamp(value - 1))}>
        <Icon name="remove" className="text-[18px]" />
      </button>
      <input
        type="number"
        inputMode="numeric"
        aria-label={t('quantity.label')}
        min={1}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
        className="h-9 w-12 border-x border-y-0 border-line bg-transparent text-center font-sans text-sm tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <button type="button" aria-label={t('quantity.increase')} className={STEP_BUTTON} disabled={disabled || value >= max} onClick={() => onChange(clamp(value + 1))}>
        <Icon name="add" className="text-[18px]" />
      </button>
    </div>
  )
}
