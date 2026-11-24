import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ProductSku } from '@/types'
import { attributeKeys, attributeLabel, attributeValues, isValueAvailable, selectValue, type SkuSelection } from '@/utils/sku'

interface VariantPickerProps {
  skus: ProductSku[]
  selection: SkuSelection
  onChange: (selection: SkuSelection) => void
}

// Chọn biến thể theo từng thuộc tính của SKU (NEX-203: { color, storage, size... }).
// Ẩn khi chỉ có 1 SKU hoặc chỉ có 1 biến thể mặc định ("default").
export default function VariantPicker({ skus, selection, onChange }: VariantPickerProps) {
  const { t } = useTranslation('catalog')
  const keys = attributeKeys(skus)
  if (keys.length === 0 || skus.length <= 1) return null

  // Ẩn ô chọn nếu tất cả SKU chỉ mang giá trị thuộc tính mặc định ("default")
  const isOnlyDefault = skus.every((sku) =>
    Object.values(sku.attributes).every((val) => !val || val.trim().toLowerCase() === 'default'),
  )
  if (isOnlyDefault) return null

  return (
    <div className="flex flex-col gap-3">
      {keys.map((key) => (
        <fieldset key={key} className="m-0 border-0 p-0">
          <legend className="mb-1.5 p-0 text-[13px] text-muted">
            {attributeLabel(key)}: <span className="font-semibold text-ink">{selection[key] ?? t('variant.chooseOne')}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {attributeValues(skus, key).map((value) => {
              const active = selection[key] === value
              const available = isValueAvailable(skus, {}, key, value)
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={active}
                  disabled={!available}
                  onClick={() => onChange(selectValue(skus, selection, key, value))}
                  title={available ? undefined : t('variant.outOfStock')}
                  className={cn(
                    'h-9 rounded border px-3 text-[13px] transition-colors',
                    active ? 'border-action bg-brand-tint font-semibold text-action' : 'border-line bg-surface text-ink',
                    available ? 'hover:border-action' : 'cursor-not-allowed text-muted line-through opacity-60',
                  )}
                >
                  {value}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
