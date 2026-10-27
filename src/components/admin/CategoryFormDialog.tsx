import { Form, Formik, type FormikHelpers } from 'formik'
import * as Yup from 'yup'
import { toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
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
  isActive: boolean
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

const toSlug = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '')

const schema = Yup.object({
  name: Yup.string().trim().required('Please enter a category name').max(100),
  slug: Yup.string()
    .trim()
    .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'Use lowercase letters, numbers and dashes, e.g. "audio-gear"', excludeEmptyString: true }),
  sortOrder: Yup.string().matches(/^\d*$/, 'Sort order must be 0 or a positive whole number'),
  isActive: Yup.boolean(),
})

// Thêm / sửa danh mục (FE-216, STORY-ADM-02).
// Cha chỉ được chọn sao cho cây không vượt quá 3 cấp (NEX-201: Root -> Sub -> Leaf).
export default function CategoryFormDialog({ open, onOpenChange, editing, defaultParentId = null, rows, onSubmit }: CategoryFormDialogProps) {
  const { showToast } = useToast()

  const subtree = editing ? depthOf(editing.node) : 1
  const excluded = new Set(editing ? idsIn(editing.node) : [])
  // Cha hợp lệ: không phải chính nó / con cháu, và cấp của cha + độ sâu nhánh <= 3 (chặn cấp 4)
  const parents = rows.filter((row) => !excluded.has(row.node.id) && row.depth + subtree <= MAX_DEPTH)

  const initial: CategoryValues = editing
    ? {
        name: editing.node.name,
        slug: editing.node.slug,
        sortOrder: editing.node.sortOrder != null ? String(editing.node.sortOrder) : '',
        parentId: editing.parentId ?? '',
        isActive: editing.node.isActive !== false,
      }
    : {
        name: '',
        slug: '',
        sortOrder: '',
        parentId: defaultParentId ?? '',
        isActive: true,
      }

  const submit = async (values: CategoryValues, { setErrors }: FormikHelpers<CategoryValues>) => {
    const body: CategoryBody = {
      name: values.name.trim(),
      isActive: values.isActive,
    }
    const finalSlug = values.slug.trim() || toSlug(values.name.trim())
    if (finalSlug) body.slug = finalSlug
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
          <DialogTitle>{editing ? 'Edit Category' : 'Add New Category'}</DialogTitle>
          <DialogDescription>
            Nexus enforces a strict 3-tier hierarchy: <strong>Root (L1)</strong> &rarr; <strong>Sub (L2)</strong> &rarr; <strong>Leaf (L3)</strong>.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <Formik initialValues={initial} validationSchema={schema} onSubmit={submit}>
            {({ isSubmitting, values, setFieldValue, handleChange }) => {
              // Calculate resulting level based on selected parent
              const selectedParent = rows.find((r) => r.node.id === values.parentId)
              const resultingLevel = selectedParent ? selectedParent.depth + 1 : 1

              return (
                <Form className="flex flex-col gap-4" noValidate>
                  {/* Category Name */}
                  <FormField
                    name="name"
                    label="Category Name"
                    placeholder="e.g. Mechanical Keyboards"
                    required
                  />

                  {/* Slug field with generate button in hint */}
                  <FormField
                    name="slug"
                    label="URL Slug"
                    placeholder="e.g. mechanical-keyboards (Auto-generated if left empty)"
                    hint={
                      <span className="flex items-center justify-between text-xs">
                        <span>Used in search URLs. Auto-generated if left empty.</span>
                        {values.name.trim() && (
                          <button
                            type="button"
                            onClick={() => setFieldValue('slug', toSlug(values.name.trim()))}
                            className="text-[11px] text-action hover:underline font-semibold cursor-pointer bg-transparent border-0 p-0 ml-2"
                          >
                            Generate from name
                          </button>
                        )}
                      </span>
                    }
                  />

                  {/* Parent Selector & Sort Order */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="field-parentId" className="text-[13px] font-semibold text-ink">
                        Parent Category
                      </label>
                      <NativeSelect id="field-parentId" name="parentId" value={values.parentId} onChange={handleChange}>
                        <option value="">None (Top-level Root)</option>
                        {parents.map((row) => (
                          <option key={row.node.id} value={row.node.id}>
                            {'— '.repeat(row.depth - 1)}
                            {row.node.name} (L{row.depth})
                          </option>
                        ))}
                      </NativeSelect>
                    </div>

                    <FormField
                      name="sortOrder"
                      label="Sort Order"
                      inputMode="numeric"
                      placeholder="0"
                      hint="Smaller numbers appear first."
                    />
                  </div>

                  {/* Level indicator pill */}
                  <div className="rounded-lg border border-line bg-canvas/40 px-3 py-2 text-xs flex items-center justify-between">
                    <span className="text-muted flex items-center gap-1.5">
                      <Icon name="info" className="text-[16px] text-action" />
                      Resulting Hierarchy Level:
                    </span>
                    <span className="font-bold text-ink">
                      {resultingLevel === 1 && <span className="text-blue-600 font-semibold">Level 1 (Root Category)</span>}
                      {resultingLevel === 2 && <span className="text-purple-600 font-semibold">Level 2 (Sub-Category)</span>}
                      {resultingLevel === 3 && <span className="text-emerald-600 font-semibold">Level 3 (Leaf - Products attach here)</span>}
                    </span>
                  </div>

                  {/* Active status checkbox */}
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="checkbox"
                      id="field-isActive"
                      name="isActive"
                      checked={values.isActive}
                      onChange={(e) => setFieldValue('isActive', e.target.checked)}
                      className="size-4 rounded border-line text-brand accent-brand cursor-pointer"
                    />
                    <label htmlFor="field-isActive" className="text-xs text-ink font-medium cursor-pointer select-none">
                      Active (visible to buyers in navigation and search)
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2 border-t border-line">
                    <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}
                    </Button>
                  </div>
                </Form>
              )
            }}
          </Formik>
        )}
      </DialogContent>
    </Dialog>
  )
}
