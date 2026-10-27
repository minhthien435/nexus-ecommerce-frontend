import { Field, Form, Formik, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { sellerInventoryApi, toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { useToast } from '@/hooks/useToast'
import type { InventoryItem } from '@/types'

interface RestockDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** SKU chọn được (các dòng đang hiện trên trang tồn kho) */
  items: InventoryItem[]
  /** Mở từ 1 dòng thì chọn sẵn SKU đó */
  skuId?: string
  onRestocked: (item: InventoryItem) => void
}

interface Values {
  skuId: string
  quantity: string
  note: string
}

const schema = Yup.object({
  skuId: Yup.string().required('Choose a SKU'),
  quantity: Yup.number()
    .transform((v, raw) => (raw === '' ? undefined : v))
    .typeError('Enter a whole number')
    .required('Enter how many units arrived')
    .integer('Enter a whole number')
    .min(1, 'At least 1 unit')
    .max(100000, 'At most 100,000 units at a time'),
  note: Yup.string().trim().max(200, 'Note can be at most 200 characters'),
})

const labelOf = (item: InventoryItem) => `${item.productName.slice(0, 60)}${item.variant ? ` · ${item.variant}` : ''} (${item.warehouseName})`

// Nhập thêm hàng (STORY-SEL-02): cộng vào tồn kho, ghi 1 dòng RESTOCK vào lịch sử nhập / xuất
export default function RestockDialog({ open, onOpenChange, items, skuId, onRestocked }: RestockDialogProps) {
  const { showToast } = useToast()

  const submit = async (values: Values, { setErrors }: FormikHelpers<Values>) => {
    try {
      const item = await sellerInventoryApi.restock({ skuId: values.skuId, quantity: Number(values.quantity), note: values.note.trim() || undefined })
      showToast({ type: 'success', title: 'Stock updated', message: `+${Number(values.quantity).toLocaleString('en-US')} units · ${item.productName}` })
      onRestocked(item)
      onOpenChange(false)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not update stock', message: error.message })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Restock</DialogTitle>
          <DialogDescription>Add units that arrived at your warehouse. The change is recorded in the stock history.</DialogDescription>
        </DialogHeader>
        <Formik<Values> initialValues={{ skuId: skuId ?? '', quantity: '', note: '' }} validationSchema={schema} onSubmit={submit}>
          {({ isSubmitting, errors, touched }) => (
            <Form noValidate className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <label htmlFor="field-skuId" className="text-[13px] font-semibold text-ink">
                  SKU <span className="text-danger">*</span>
                </label>
                <Field as={NativeSelect} id="field-skuId" name="skuId" aria-invalid={Boolean(touched.skuId && errors.skuId)}>
                  <option value="">Choose a SKU</option>
                  {items.map((item) => (
                    <option key={`${item.skuId}-${item.warehouseName}`} value={item.skuId}>
                      {labelOf(item)}
                    </option>
                  ))}
                </Field>
                {touched.skuId && errors.skuId && <p className="m-0 text-xs font-medium text-danger">{errors.skuId}</p>}
              </div>
              <FormField name="quantity" label="Units received" required inputMode="numeric" />
              <FormField name="note" label="Note" placeholder="Optional, for example supplier or invoice number" />
              <DialogFooter>
                <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Saving…' : 'Add stock'}
                </Button>
              </DialogFooter>
            </Form>
          )}
        </Formik>
      </DialogContent>
    </Dialog>
  )
}
