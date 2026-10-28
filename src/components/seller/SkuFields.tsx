import { ErrorMessage, Field, FieldArray, getIn, useFormikContext } from 'formik'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { emptySku, type ProductFormValues } from './productForm'

const FieldError = ({ name }: { name: string }) => (
  <ErrorMessage name={name}>{(message) => (typeof message === 'string' ? <p className="m-0 text-xs font-medium text-danger">{message}</p> : null)}</ErrorMessage>
)

// Biến thể (SKU): mỗi thẻ là 1 SKU. Mã SKU do BE tự sinh từ tên + thuộc tính.
// Bỏ 1 SKU đã có trên BE = tắt SKU đó khi lưu (BE không xoá hẳn).
export default function SkuFields() {
  const { values, errors, touched } = useFormikContext<ProductFormValues>()
  const listError = touched.skus && typeof errors.skus === 'string' ? errors.skus : null

  return (
    <FieldArray name="skus">
      {(skus) => (
        <div className="flex flex-col gap-3">
          {values.skus.map((sku, i) => (
            <fieldset key={sku.id ?? `new-${i}`} className={cn('m-0 flex flex-col gap-3 rounded border border-line p-4', !sku.isActive && 'bg-canvas')}>
              <legend className="sr-only">Variant {i + 1}</legend>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="m-0 text-sm font-semibold">Variant {i + 1}</p>
                  <p className="m-0 truncate text-xs text-muted" title={sku.skuCode}>
                    {sku.skuCode ?? 'SKU code is created when you save'}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex cursor-pointer items-center gap-1.5 text-[13px] font-semibold">
                    <Field type="checkbox" name={`skus.${i}.isActive`} className="size-4 accent-[var(--color-action)]" />
                    On sale
                  </label>
                  {values.skus.length > 1 && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => skus.remove(i)} aria-label={`Remove variant ${i + 1}`}>
                      <Icon name="delete" className="text-[18px]" />
                    </Button>
                  )}
                </div>
              </div>

              <FieldArray name={`skus.${i}.attributes`}>
                {(attrs) => (
                  <div className="flex flex-col gap-2">
                    <p className="m-0 text-[13px] font-semibold">
                      Options <span className="text-danger">*</span>
                      <span className="ml-1 font-normal text-muted">for example Color: Black, Size: L</span>
                    </p>
                    {sku.attributes.map((_, a) => {
                      const invalid = Boolean(getIn(touched, `skus.${i}.attributes.${a}`) && getIn(errors, `skus.${i}.attributes.${a}`))
                      return (
                        <div key={a} className="flex items-start gap-2">
                          <Field as={Input} name={`skus.${i}.attributes.${a}.key`} placeholder="Option (Color)" aria-label={`Variant ${i + 1} option ${a + 1} name`} aria-invalid={invalid} className="w-36 sm:w-44" />
                          <Field as={Input} name={`skus.${i}.attributes.${a}.value`} placeholder="Value (Black)" aria-label={`Variant ${i + 1} option ${a + 1} value`} aria-invalid={invalid} />
                          {sku.attributes.length > 1 && (
                            <Button type="button" variant="ghost" size="icon" onClick={() => attrs.remove(a)} aria-label={`Remove option ${a + 1}`}>
                              <Icon name="close" className="text-[18px]" />
                            </Button>
                          )}
                        </div>
                      )
                    })}
                    <FieldError name={`skus.${i}.attributes`} />
                    <button type="button" onClick={() => attrs.push({ key: '', value: '' })} className="w-fit cursor-pointer text-[13px] font-semibold text-action hover:underline">
                      + Add option
                    </button>
                  </div>
                )}
              </FieldArray>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
                {/* maxLength vừa đủ cho số lớn nhất được phép (constants/seller), kể cả ".00" */}
                <FormField name={`skus.${i}.price`} label="Price (₫)" required inputMode="decimal" maxLength={13} className="md:col-span-2" />
                <FormField name={`skus.${i}.originalPrice`} label="Original price (₫)" inputMode="decimal" maxLength={13} hint="Shown crossed out" className="md:col-span-2" />
                <FormField name={`skus.${i}.weightGrams`} label="Weight (g)" required inputMode="numeric" maxLength={7} className="col-span-2 md:col-span-2" />
                <FormField name={`skus.${i}.lengthCm`} label="Length (cm)" required inputMode="decimal" maxLength={7} className="md:col-span-2" />
                <FormField name={`skus.${i}.widthCm`} label="Width (cm)" required inputMode="decimal" maxLength={7} className="md:col-span-2" />
                <FormField name={`skus.${i}.heightCm`} label="Height (cm)" required inputMode="decimal" maxLength={7} className="col-span-2 md:col-span-2" />
              </div>
            </fieldset>
          ))}
          {listError && <p className="m-0 text-xs font-medium text-danger">{listError}</p>}
          <Button type="button" variant="secondary" className="w-fit" onClick={() => skus.push({ ...emptySku(), attributes: [{ key: '', value: '' }] })}>
            <Icon name="add" className="text-[18px]" />
            Add variant
          </Button>
        </div>
      )}
    </FieldArray>
  )
}
