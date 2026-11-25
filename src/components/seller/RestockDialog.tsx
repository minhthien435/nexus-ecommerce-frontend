import { useMemo, useRef } from 'react'
import { Field, Form, Formik, type FormikHelpers } from 'formik'
import { useTranslation } from 'react-i18next'
import * as Yup from 'yup'
import { sellerInventoryApi, toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { MAX_RESTOCK_QUANTITY, MAX_STOCK_NOTE_LENGTH } from '@/constants/seller'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { InventoryItem, InventoryStock } from '@/types'
import { currentIntlLocale } from '@/utils/format'
import { numberField } from '@/utils/numberField'

/** restock: nhập thêm (POST /adjust); decrease: giảm thủ công (POST /adjust/decrease, BE 032e993) */
export type StockAdjustMode = 'restock' | 'decrease'

interface RestockDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** SKU chọn được (các dòng đang hiện trên trang tồn kho) */
  items: InventoryItem[]
  /** Mở từ 1 dòng thì chọn sẵn SKU đó */
  skuId?: string
  /** Mặc định nhập thêm */
  mode?: StockAdjustMode
  onRestocked: (stock: InventoryStock) => void
}

interface Values {
  mode: StockAdjustMode
  skuId: string
  quantity: string
  note: string
}

const labelOf = (item: InventoryItem) => `${item.productName.slice(0, 60)}${item.variant ? ` · ${item.variant}` : ''} (${item.skuCode})`

// Điều chỉnh tồn kho (STORY-SEL-02, FE-INV-01): nhập thêm hàng, hoặc giảm bớt hàng hỏng / thất lạc.
// Mỗi lần đều vào lịch sử kho kèm ghi chú. Giảm không quá số đang bán được (phần giữ cho đơn thì không giảm được).
export default function RestockDialog({ open, onOpenChange, items, skuId, mode = 'restock', onRestocked }: RestockDialogProps) {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  // 1 lần điều chỉnh (cùng loại, SKU, số lượng, ghi chú) = 1 key: bấm 2 lần hay gửi lại sau lỗi mạng thì BE chỉ tính 1 lần
  const attempt = useRef<{ payload: string; key: string } | null>(null)
  // Khoá bấm lần 2 trước khi Formik kịp render nút disabled
  const submitting = useRef(false)

  const schema = useMemo(
    () =>
      Yup.object({
        skuId: Yup.string().required(t('inventory.restockDialog.skuRequired')),
        quantity: numberField('Units', MAX_RESTOCK_QUANTITY, {
          messages: {
            number: t('inventory.restockDialog.qtyNumber'),
            digits: t('inventory.restockDialog.qtyDigits'),
            max: t('inventory.restockDialog.qtyMax', { max: MAX_RESTOCK_QUANTITY.toLocaleString(currentIntlLocale()) }),
          },
        })
          .required(t('inventory.restockDialog.qtyRequired'))
          .min(1, t('inventory.restockDialog.qtyMin'))
          .test('available', function (value) {
            const { mode: current, skuId: selected } = this.parent as Values
            const item = items.find((i) => i.skuId === selected)
            if (current !== 'decrease' || !item || value === undefined || value <= item.available) return true
            return this.createError({
              message: t('inventory.restockDialog.qtyOverAvailable', { max: Math.max(0, item.available).toLocaleString(currentIntlLocale()) }),
            })
          }),
        note: Yup.string().max(MAX_STOCK_NOTE_LENGTH, t('inventory.restockDialog.noteMax', { max: MAX_STOCK_NOTE_LENGTH })),
      }),
    [t, items],
  )

  const submit = async (values: Values, { setErrors }: FormikHelpers<Values>) => {
    if (submitting.current) return
    submitting.current = true
    const quantity = Number(values.quantity)
    const note = values.note.trim() || undefined
    const payload = `${values.mode}:${values.skuId}:${quantity}:${note ?? ''}`
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() }
    const body = { skuId: values.skuId, quantity, idempotencyKey: attempt.current.key, ...(note && { note }) }
    try {
      const stock = values.mode === 'decrease' ? await sellerInventoryApi.decrease(body) : await sellerInventoryApi.restock(body)
      attempt.current = null
      const item = items.find((i) => i.skuId === values.skuId)
      const qty = quantity.toLocaleString(currentIntlLocale())
      const decreased = values.mode === 'decrease'
      showToast({
        type: 'success',
        title: t('inventory.restockDialog.toastSuccessTitle'),
        message: item
          ? t(decreased ? 'inventory.restockDialog.toastDecreaseMsgWithItem' : 'inventory.restockDialog.toastSuccessMsgWithItem', { qty, name: item.productName })
          : t(decreased ? 'inventory.restockDialog.toastDecreaseMsg' : 'inventory.restockDialog.toastSuccessMsg', { qty }),
      })
      onRestocked(stock)
      onOpenChange(false)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else
        showToast({
          type: 'error',
          title: t('inventory.restockDialog.toastErrorTitle'),
          // Số bán được vừa đổi (có đơn mới giữ hàng) nên BE từ chối: nói rõ lý do thay vì câu chung
          message: error.errorCode === 'INSUFFICIENT_STOCK' ? t('inventory.restockDialog.insufficient') : error.message,
        })
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <Formik<Values> initialValues={{ mode, skuId: skuId ?? '', quantity: '', note: '' }} validationSchema={schema} onSubmit={submit}>
          {({ isSubmitting, errors, touched, values }) => {
            const decreasing = values.mode === 'decrease'
            const selected = items.find((i) => i.skuId === values.skuId)
            return (
              <>
                <DialogHeader>
                  <DialogTitle>{decreasing ? t('inventory.restockDialog.titleDecrease') : t('inventory.restockDialog.title')}</DialogTitle>
                  <DialogDescription>{decreasing ? t('inventory.restockDialog.descriptionDecrease') : t('inventory.restockDialog.description')}</DialogDescription>
                </DialogHeader>
                <Form noValidate className="flex flex-col gap-4">
                  <fieldset className="m-0 grid grid-cols-2 gap-2 border-0 p-0">
                    <legend className="sr-only">{t('inventory.restockDialog.modeAria')}</legend>
                    {(['restock', 'decrease'] as const).map((option) => (
                      <label
                        key={option}
                        className={cn(
                          'flex cursor-pointer items-center justify-center gap-2 rounded border px-3 py-2 text-sm font-semibold transition-colors duration-200',
                          values.mode === option ? 'border-action bg-brand-tint/40 text-ink' : 'border-line text-muted hover:border-ink/30',
                        )}
                      >
                        <Field type="radio" name="mode" value={option} className="accent-action" />
                        {option === 'decrease' ? t('inventory.restockDialog.modeDecrease') : t('inventory.restockDialog.modeRestock')}
                      </label>
                    ))}
                  </fieldset>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="field-skuId" className="text-[13px] font-semibold text-ink">
                      {t('inventory.restockDialog.skuLabel')} <span className="text-danger">*</span>
                    </label>
                    <Field as={NativeSelect} id="field-skuId" name="skuId" aria-invalid={Boolean(touched.skuId && errors.skuId)}>
                      <option value="">{t('inventory.restockDialog.chooseSku')}</option>
                      {items.map((item) => (
                        <option key={item.skuId} value={item.skuId}>
                          {labelOf(item)}
                        </option>
                      ))}
                    </Field>
                    {touched.skuId && errors.skuId && <p className="m-0 text-xs font-medium text-danger">{errors.skuId}</p>}
                  </div>
                  <FormField
                    name="quantity"
                    label={decreasing ? t('inventory.restockDialog.qtyLabelDecrease') : t('inventory.restockDialog.qtyLabel')}
                    required
                    inputMode="numeric"
                    maxLength={6}
                    hint={
                      decreasing && selected
                        ? t('inventory.restockDialog.availableHint', { amount: Math.max(0, selected.available).toLocaleString(currentIntlLocale()) })
                        : undefined
                    }
                  />
                  <FormField
                    name="note"
                    label={t('inventory.restockDialog.noteLabel')}
                    maxLength={MAX_STOCK_NOTE_LENGTH}
                    placeholder={decreasing ? t('inventory.restockDialog.notePlaceholderDecrease') : t('inventory.restockDialog.notePlaceholderRestock')}
                  />
                  <DialogFooter>
                    <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                      {t('inventory.restockDialog.cancel')}
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting
                        ? t('inventory.restockDialog.saving')
                        : decreasing
                          ? t('inventory.restockDialog.submitDecrease')
                          : t('inventory.restockDialog.submit')}
                    </Button>
                  </DialogFooter>
                </Form>
              </>
            )
          }}
        </Formik>
      </DialogContent>
    </Dialog>
  )
}
