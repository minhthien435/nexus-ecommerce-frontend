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
})

// Thêm / sửa danh mục (FE-216). Cha chỉ được chọn sao cho cây không vượt quá 3 cấp (NEX-201).
// Không cho nhập thứ tự (sortOrder): thêm mới thì BE để 0, sửa thì giữ nguyên thứ tự cũ.
export default function CategoryFormDialog({ open, onOpenChange, editing, defaultParentId = null, rows, onSubmit }: CategoryFormDialogProps) {
  const { showToast } = useToast()
  const subtree = editing ? depthOf(editing.node) : 1
  const excluded = new Set(editing ? idsIn(editing.node) : [])
  // Cha hợp lệ: không phải chính nó / con cháu, và cấp của cha + độ sâu nhánh <= 3
  const parents = rows.filter((row) => !excluded.has(row.node.id) && row.depth + subtree <= MAX_DEPTH)

  const initial: CategoryValues = editing
    ? { name: editing.node.name, slug: editing.node.slug, parentId: editing.parentId ?? '' }
    : { name: '', slug: '', parentId: defaultParentId ?? '' }

  const submit = async (values: CategoryValues, { setErrors }: FormikHelpers<CategoryValues>) => {
    const body: CategoryBody = { name: values.name.trim() }
    if (values.slug.trim()) body.slug = values.slug.trim()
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
