import { useState } from 'react'
import { adminApi, toApiError } from '@/api'
import CategoryFormDialog from '@/components/admin/CategoryFormDialog'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { CategoryBody } from '@/types'
import { flattenCategories, MAX_CATEGORY_DEPTH, type CategoryRow } from '@/utils/category'

// Hộp thoại đang mở: thêm (kèm cha) hoặc sửa
type FormState = { mode: 'create'; parentId: string | null } | { mode: 'edit'; row: CategoryRow } | null

// /admin/categories (FE-216): cây danh mục 3 cấp gồm cả danh mục đang ẩn; thêm / sửa / ẩn / hiện / xoá
// (GET, POST, PATCH, DELETE /admin/categories)
export default function AdminCategoriesPage() {
  const { showToast } = useToast()
  const tree = useAsync(() => adminApi.getCategoryTree(), [])
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(null)
  const [deleting, setDeleting] = useState<CategoryRow | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())

  const rows = flattenCategories(tree.data ?? [])
  // Ẩn con của danh mục đang thu gọn
  const hiddenBy = (row: CategoryRow): boolean => {
    const parent = rows.find((r) => r.node.id === row.parentId)
    return Boolean(parent && (collapsed.has(parent.node.id) || hiddenBy(parent)))
  }

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const save = async (body: CategoryBody) => {
    if (form?.mode === 'edit') await adminApi.updateCategory(form.row.node.id, body)
    else await adminApi.createCategory(body)
    showToast({ type: 'success', title: form?.mode === 'edit' ? 'Category updated' : 'Category added', message: body.name })
    tree.reload()
  }

  // Ẩn danh mục: người mua không thấy nó (và các danh mục con) ở Home / tìm kiếm; sản phẩm vẫn giữ nguyên
  const toggleActive = async (row: CategoryRow) => {
    const next = row.node.isActive === false
    setTogglingId(row.node.id)
    try {
      await adminApi.updateCategory(row.node.id, { isActive: next })
      showToast({ type: 'success', title: next ? 'Category is visible again' : 'Category hidden from buyers', message: row.node.name })
      tree.reload()
    } catch (e) {
      showToast({ type: 'error', title: 'Could not change the category', message: toApiError(e).message })
    } finally {
      setTogglingId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await adminApi.deleteCategory(deleting.node.id)
      showToast({ type: 'success', title: 'Category deleted', message: deleting.node.name })
      tree.reload()
    } catch (e) {
      showToast({ type: 'error', title: 'Could not delete the category', message: toApiError(e).message })
      throw e
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="m-0 text-xs text-muted">Admin console</p>
          <h1 className="m-0 text-2xl font-semibold">Categories</h1>
        </div>
        <Button onClick={() => setForm({ mode: 'create', parentId: null })}>
          <Icon name="add" className="text-[18px]" />
          Add top-level category
        </Button>
      </header>

      <div className="flex gap-2 rounded border border-line bg-surface px-4 py-3 text-[13px] text-muted">
        <Icon name="info" className="shrink-0 text-[18px] text-action" />
        <p className="m-0 max-w-[75ch]">
          Up to {MAX_CATEGORY_DEPTH} levels. Hidden categories (and their sub-categories) are not shown to buyers. A category that still has products or sub-categories cannot be deleted.
        </p>
      </div>

      {tree.error ? (
        <SectionError error={tree.error} onRetry={tree.reload} />
      ) : !tree.data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-10" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon="category"
          title="No categories yet"
          description="Add the first top-level category to start building the catalog."
          action={<Button onClick={() => setForm({ mode: 'create', parentId: null })}>Add category</Button>}
        />
      ) : (
        <ul role="tree" aria-label="Categories" className={cn('m-0 list-none overflow-hidden rounded border border-line bg-surface p-0 transition-opacity', tree.loading && 'opacity-60')}>
          {rows
            .filter((row) => !hiddenBy(row))
            .map((row) => {
              const childCount = row.node.children?.length ?? 0
              const open = !collapsed.has(row.node.id)
              const hidden = row.node.isActive === false
              return (
                <li
                  key={row.node.id}
                  role="treeitem"
                  aria-level={row.depth}
                  aria-expanded={childCount ? open : undefined}
                  className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2 last:border-b-0 hover:bg-canvas/60"
                  style={{ paddingLeft: 12 + (row.depth - 1) * 28 }}
                >
                  {childCount ? (
                    <button
                      type="button"
                      aria-label={`${open ? 'Collapse' : 'Expand'} ${row.node.name}`}
                      onClick={() => toggle(row.node.id)}
                      className="flex size-7 items-center justify-center rounded text-muted hover:text-action"
                    >
                      <Icon name="expand_more" className={cn('text-[20px] transition-transform', !open && '-rotate-90')} />
                    </button>
                  ) : (
                    <span className="size-7" aria-hidden="true" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className={cn('m-0 flex items-center gap-2 font-medium', hidden && 'text-muted')}>
                      <span className="truncate">{row.node.name}</span>
                      {hidden && <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 text-[11px] font-bold text-muted">Hidden</span>}
                    </p>
                    <p className="m-0 truncate text-xs text-muted">
                      /{row.node.slug} · Level {row.depth}
                      {childCount > 0 && ` · ${childCount} sub-categor${childCount === 1 ? 'y' : 'ies'}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {row.depth < MAX_CATEGORY_DEPTH && (
                      <Button variant="ghost" size="sm" onClick={() => setForm({ mode: 'create', parentId: row.node.id })} aria-label={`Add a sub-category to ${row.node.name}`}>
                        <Icon name="add" className="text-[16px]" />
                        Sub-category
                      </Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={() => setForm({ mode: 'edit', row })}>
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={togglingId === row.node.id}
                      onClick={() => toggleActive(row)}
                      aria-label={`${hidden ? 'Show' : 'Hide'} ${row.node.name}`}
                    >
                      {hidden ? 'Show' : 'Hide'}
                    </Button>
                    <Button variant="ghost" size="sm" className="text-danger" onClick={() => setDeleting(row)} aria-label={`Delete ${row.node.name}`}>
                      <Icon name="delete" className="text-[16px]" />
                    </Button>
                  </div>
                </li>
              )
            })}
        </ul>
      )}

      <CategoryFormDialog
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        editing={form?.mode === 'edit' ? form.row : undefined}
        defaultParentId={form?.mode === 'create' ? form.parentId : null}
        rows={rows}
        onSubmit={save}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete "${deleting?.node.name ?? ''}"?`}
        description="This cannot be undone. Categories with products or sub-categories cannot be deleted."
        confirmLabel="Delete"
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
