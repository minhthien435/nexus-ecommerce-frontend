import { Form, Formik, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { useToast } from '@/hooks/useToast'
import type { Category, CategoryBody } from '@/types'
import { MAX_CATEGORY_DEPTH as MAX_DEPTH, type CategoryRow } from '@/utils/category'

interface CategoryValues {
  name: string
  slug: string
  sortOrder: string
  parentId: string
}

interface CategoryFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Có thì đang sửa danh mục này */
  editing?: CategoryRow
  /** Thêm mới: danh mục cha mặc định (null = danh mục gốc) */
  defaultParentId?: string | null
  rows: CategoryRow[]
  onSubmit: (body: CategoryBody) => Promise<unknown>
}

const depthOf = (node: Category): number => 1 + Math.max(0, ...(node.children ?? []).map(depthOf))
const idsIn = (node: Category): string[] => [node.id, ...(node.children ?? []).flatMap(idsIn)]

const schema = Yup.object({
  name: Yup.string().trim().required('Please enter a category name').max(100),
  slug: Yup.string()
    .trim()
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Use lowercase letters, numbers and dashes, e.g. "audio-gear"', excludeEmptyString: true }),
  sortOrder: Yup.string().matches(/^\d*$/, 'Sort order must be 0 or a positive whole number'),
})

// Thêm / sửa danh mục (FE-216). Cha chỉ được chọn sao cho cây không vượt quá 3 cấp (NEX-201).
export default function CategoryFormDialog({ open, onOpenChange, editing, defaultParentId = null, rows, onSubmit }: CategoryFormDialogProps) {
  const { showToast } = useToast()
  const subtree = editing ? depthOf(editing.node) : 1
  const excluded = new Set(editing ? idsIn(editing.node) : [])
  // Cha hợp lệ: không phải chính nó / con cháu, và cấp của cha + độ sâu nhánh <= 3
  const parents = rows.filter((row) => !excluded.has(row.node.id) && row.depth + subtree <= MAX_DEPTH)

  const initial: CategoryValues = editing
    ? { name: editing.node.name, slug: editing.node.slug, sortOrder: editing.node.sortOrder != null ? String(editing.node.sortOrder) : '', parentId: editing.parentId ?? '' }
    : { name: '', slug: '', sortOrder: '', parentId: defaultParentId ?? '' }

  const submit = async (values: CategoryValues, { setErrors }: FormikHelpers<CategoryValues>) => {
    const body: CategoryBody = { name: values.name.trim() }
    if (values.slug.trim()) body.slug = values.slug.trim()
    if (values.sortOrder !== '') body.sortOrder = Number(values.sortOrder)
    const parentId = values.parentId || null
    if (!editing || parentId !== editing.parentId) body.parentId = parentId
    try {
      await onSubmit(body)
      onOpenChange(false)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: 'Could not save the category', message: error.message })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit category' : 'Add category'}</DialogTitle>
          <DialogDescription>Categories can be up to {MAX_DEPTH} levels deep.</DialogDescription>
        </DialogHeader>
        {open && (
          <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
            {({ isSubmitting, values, handleChange }) => (
              <Form className="flex flex-col gap-4" noValidate>
                <FormField name="name" label="Name" required />
                <FormField name="slug" label="Slug" placeholder="Created from the name if left empty" hint="Used in links, e.g. /search?category=audio-gear" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="field-parentId" className="text-[13px] font-semibold text-ink">
                      Parent category
                    </label>
                    <NativeSelect id="field-parentId" name="parentId" value={values.parentId} onChange={handleChange}>
                      <option value="">None (top level)</option>
                      {parents.map((row) => (
                        <option key={row.node.id} value={row.node.id}>
                          {'— '.repeat(row.depth - 1)}
                          {row.node.name}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  <FormField name="sortOrder" label="Sort order" inputMode="numeric" placeholder="0" hint="Smaller numbers come first." />
                </div>
                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={isSubmitting}>
                    {isSubmitting ? 'Saving…' : editing ? 'Save category' : 'Add category'}
                  </Button>
                </div>
              </Form>
            )}
          </Formik>
        )}
      </DialogContent>
    </Dialog>
  )
}
