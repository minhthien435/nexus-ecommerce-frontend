import { useMemo, useRef } from 'react'
import { Field, Form, Formik, type FormikHelpers } from 'formik'
import { useTranslation } from 'react-i18next'
import * as Yup from 'yup'
import { sellerInventoryApi, toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { MAX_RESTOCK_QUANTITY } from '@/constants/seller'
import { useToast } from '@/hooks/useToast'
import type { InventoryItem, InventoryStock } from '@/types'
import { currentIntlLocale } from '@/utils/format'
import { numberField } from '@/utils/numberField'

interface RestockDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** SKU chọn được (các dòng đang hiện trên trang tồn kho) */
  items: InventoryItem[]
  /** Mở từ 1 dòng thì chọn sẵn SKU đó */
  skuId?: string
  onRestocked: (stock: InventoryStock) => void
}

interface Values {
  skuId: string
  quantity: string
}

const labelOf = (item: InventoryItem) => `${item.productName.slice(0, 60)}${item.variant ? ` · ${item.variant}` : ''} (${item.skuCode})`

// Nhập thêm hàng (STORY-SEL-02): cộng vào tồn kho của kho mặc định
export default function RestockDialog({ open, onOpenChange, items, skuId, onRestocked }: RestockDialogProps) {
  const { t } = useTranslation('seller')
  const { showToast } = useToast()
  // 1 lần nhập (cùng SKU, cùng số lượng) = 1 key: bấm 2 lần hay gửi lại sau lỗi mạng thì BE chỉ cộng 1 lần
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
            max: t('inventory.restockDialog.qtyMax', { max: MAX_RESTOCK_QUANTITY.toLocaleString('en-US') }),
          },
        })
          .required(t('inventory.restockDialog.qtyRequired'))
          .min(1, t('inventory.restockDialog.qtyMin')),
      }),
    [t],
  )

  const submit = async (values: Values, { setErrors }: FormikHelpers<Values>) => {
    if (submitting.current) return
    submitting.current = true
    const quantity = Number(values.quantity)
    const payload = `${values.skuId}:${quantity}`
    if (attempt.current?.payload !== payload) attempt.current = { payload, key: crypto.randomUUID() }
    try {
      const stock = await sellerInventoryApi.restock({ skuId: values.skuId, quantity, idempotencyKey: attempt.current.key })
      attempt.current = null
      const item = items.find((i) => i.skuId === values.skuId)
      const qtyStr = quantity.toLocaleString(currentIntlLocale())
      showToast({
        type: 'success',
        title: t('inventory.restockDialog.toastSuccessTitle'),
        message: item
          ? t('inventory.restockDialog.toastSuccessMsgWithItem', { qty: qtyStr, name: item.productName })
          : t('inventory.restockDialog.toastSuccessMsg', { qty: qtyStr }),
      })
      onRestocked(stock)
      onOpenChange(false)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: t('inventory.restockDialog.toastErrorTitle'), message: error.message })
    } finally {
      submitting.current = false
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('inventory.restockDialog.title')}</DialogTitle>
          <DialogDescription>{t('inventory.restockDialog.description')}</DialogDescription>
        </DialogHeader>
        <Formik<Values> initialValues={{ skuId: skuId ?? '', quantity: '' }} validationSchema={schema} onSubmit={submit}>
          {({ isSubmitting, errors, touched }) => (
            <Form noValidate className="flex flex-col gap-4">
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
              <FormField name="quantity" label={t('inventory.restockDialog.qtyLabel')} required inputMode="numeric" maxLength={6} />
              <DialogFooter>
                <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                  {t('inventory.restockDialog.cancel')}
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? t('inventory.restockDialog.saving') : t('inventory.restockDialog.submit')}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  )
}
