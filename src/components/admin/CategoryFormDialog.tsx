import { useMemo } from 'react'
import { Form, Formik, type FormikHelpers } from 'formik'
import { Trans, useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import * as Yup from 'yup'
import { toApiError } from '@/api'
import FormField from '@/components/common/FormField'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { NativeSelect } from '@/components/ui/native-select'
import { useToast } from '@/hooks/useToast'
import type { Category, CategoryBody } from '@/types'
import { localizedCategoryName, MAX_CATEGORY_DEPTH as MAX_DEPTH, type CategoryRow } from '@/utils/category'

interface CategoryValues {
  name: string
  nameVi: string
  slug: string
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

const NAME_MAX = 100
const NAME_VI_MAX = 255

// Câu báo lỗi theo ngôn ngữ đang chọn
const schemaFor = (t: TFunction<'admin'>) =>
  Yup.object({
    name: Yup.string().trim().required(t('categoryForm.nameRequired')).max(NAME_MAX, t('categoryForm.nameMax', { max: NAME_MAX })),
    nameVi: Yup.string().trim().max(NAME_VI_MAX, t('categoryForm.nameMax', { max: NAME_VI_MAX })),
    slug: Yup.string()
      .trim()
      .matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: t('categoryForm.slugPattern'), excludeEmptyString: true }),
    isActive: Yup.boolean(),
  })

// Thêm / sửa danh mục (FE-216, STORY-ADM-02).
// Cha chỉ được chọn sao cho cây không vượt quá 3 cấp (NEX-201: Root -> Sub -> Leaf).
// Đã bỏ trường sortOrder theo yêu cầu thiết kế mới.
export default function CategoryFormDialog({ open, onOpenChange, editing, defaultParentId = null, rows, onSubmit }: CategoryFormDialogProps) {
  const { t, i18n } = useTranslation('admin')
  const { showToast } = useToast()
  const schema = useMemo(() => schemaFor(t), [t])

  const subtree = editing ? depthOf(editing.node) : 1
  const excluded = new Set(editing ? idsIn(editing.node) : [])
  // Cha hợp lệ: không phải chính nó / con cháu, và cấp của cha + độ sâu nhánh <= 3 (chặn cấp 4)
  const parents = rows.filter((row) => !excluded.has(row.node.id) && row.depth + subtree <= MAX_DEPTH)

  const initial: CategoryValues = editing
    ? {
        name: editing.node.name,
        nameVi: editing.node.nameVi ?? '',
        slug: editing.node.slug,
        parentId: editing.parentId ?? '',
        isActive: editing.node.isActive !== false,
      }
    : {
        name: '',
        nameVi: '',
        slug: '',
        parentId: defaultParentId ?? '',
        isActive: true,
      }

  const submit = async (values: CategoryValues, { setErrors }: FormikHelpers<CategoryValues>) => {
    const body: CategoryBody = {
      name: values.name.trim(),
      isActive: values.isActive,
    }
    const trimmedVi = values.nameVi.trim()
    if (editing) {
      if (trimmedVi !== (editing.node.nameVi ?? '')) body.nameVi = trimmedVi || null
    } else if (trimmedVi) {
      body.nameVi = trimmedVi
    }
    const finalSlug = values.slug.trim() || toSlug(values.name.trim())
    if (finalSlug) body.slug = finalSlug
    const parentId = values.parentId || null
    if (!editing || parentId !== editing.parentId) body.parentId = parentId

    try {
      await onSubmit(body)
      onOpenChange(false)
    } catch (e) {
      const error = toApiError(e)
      if (Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors)
      else showToast({ type: 'error', title: t('categoryForm.saveFailed'), message: error.message })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? t('categoryForm.editTitle') : t('categoryForm.addTitle')}</DialogTitle>
          <DialogDescription>
            <Trans t={t} i18nKey="categoryForm.hierarchyIntro" components={{ strong: <strong /> }} />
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
                    label={t('categoryForm.name')}
                    placeholder={t('categoryForm.namePlaceholder')}
                    required
                  />

                  {/* Optional Vietnamese Name */}
                  <FormField
                    name="nameVi"
                    label={t('categoryForm.nameVi')}
                    placeholder={t('categoryForm.nameViPlaceholder')}
                    hint={t('categoryForm.nameViHint')}
                  />

                  {/* Slug field with generate button in hint */}
                  <FormField
                    name="slug"
                    label={t('categoryForm.slug')}
                    placeholder={t('categoryForm.slugPlaceholder')}
                    hint={
                      <span className="flex items-center justify-between text-xs">
                        <span>{t('categoryForm.slugHint')}</span>
                        {values.name.trim() && (
                          <button
                            type="button"
                            onClick={() => setFieldValue('slug', toSlug(values.name.trim()))}
                            className="text-[11px] text-action hover:underline font-semibold cursor-pointer bg-transparent border-0 p-0 ml-2"
                          >
                            {t('categoryForm.generate')}
                          </button>
                        )}
                      </span>
                    }
                  />

                  {/* Parent Selector */}
                  <div className="flex flex-col gap-1">
                    <label htmlFor="field-parentId" className="text-[13px] font-semibold text-ink">
                      {t('categoryForm.parent')}
                    </label>
                    <NativeSelect id="field-parentId" name="parentId" value={values.parentId} onChange={handleChange}>
                      <option value="">{t('categoryForm.noParent')}</option>
                      {parents.map((row) => (
                        <option key={row.node.id} value={row.node.id}>
                          {'— '.repeat(row.depth - 1)}
                          {localizedCategoryName(row.node, i18n.language)} (L{row.depth})
                        </option>
                      ))}
                    </NativeSelect>
                    <p className="text-xs text-muted">{t('categoryForm.parentHint')}</p>
                  </div>

                  {/* Level indicator pill */}
                  <div className="rounded-lg border border-line bg-canvas/40 px-3 py-2 text-xs flex items-center justify-between">
                    <span className="text-muted flex items-center gap-1.5">
                      <Icon name="info" className="text-[16px] text-action" />
                      {t('categoryForm.resultingLevel')}
                    </span>
                    <span className="font-bold text-ink">
                      {resultingLevel === 1 && <span className="text-blue-600 font-semibold">{t('categoryForm.level1')}</span>}
                      {resultingLevel === 2 && <span className="text-purple-600 font-semibold">{t('categoryForm.level2')}</span>}
                      {resultingLevel === 3 && <span className="text-emerald-600 font-semibold">{t('categoryForm.level3')}</span>}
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
                      {t('categoryForm.active')}
                    </label>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end pt-2 border-t border-line">
                    <Button type="button" variant="secondary" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
                      {t('categoryForm.cancel')}
                    </Button>
                    <Button type="submit" disabled={isSubmitting}>
                      {isSubmitting ? t('categoryForm.saving') : editing ? t('categoryForm.save') : t('categoryForm.create')}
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
