import { useState, useMemo } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { adminApi, toApiError } from '@/api'
import CategoryFormDialog from '@/components/admin/CategoryFormDialog'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { CategoryBody } from '@/types'
import {
  flattenCategories,
  localizedCategoryName,
  MAX_CATEGORY_DEPTH,
  removeCategoryNode,
  upsertCategoryNode,
  type CategoryRow,
} from '@/utils/category'

type FormState = { mode: 'create'; parentId: string | null } | { mode: 'edit'; row: CategoryRow } | null

// /admin/categories (STORY-ADM-02): Quản lý cây danh mục 3 cấp (Root -> Sub -> Leaf).
// Hỗ trợ thêm, sửa, ẩn/hiện, xoá (chặn xoá khi có danh mục con hoặc sản phẩm), tìm kiếm nhanh.
export default function AdminCategoriesPage() {
  const { t, i18n } = useTranslation('admin')
  const { showToast } = useToast()
  const tree = useAsync(() => adminApi.getCategoryTree(), [])
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormState>(null)
  const [deleting, setDeleting] = useState<CategoryRow | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [searchQuery, setSearchQuery] = useState('')

  const allRows = useMemo(() => flattenCategories(tree.data ?? []), [tree.data])

  // Summary counts
  const summary = useMemo(() => {
    const total = allRows.length
    const rootCount = allRows.filter((r) => r.depth === 1).length
    const subCount = allRows.filter((r) => r.depth === 2).length
    const leafCount = allRows.filter((r) => r.depth === 3).length
    const hiddenCount = allRows.filter((r) => r.node.isActive === false).length
    return { total, rootCount, subCount, leafCount, hiddenCount }
  }, [allRows])

  // Filter rows based on search query
  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return allRows

    // If search active: find matching IDs and their ancestors
    const matchedIds = new Set<string>()
    for (const r of allRows) {
      if (
        r.node.name.toLowerCase().includes(q) ||
        (r.node.nameVi ?? '').toLowerCase().includes(q) ||
        r.node.slug.toLowerCase().includes(q)
      ) {
        matchedIds.add(r.node.id)
        // Also add ancestors
        let parentId = r.parentId
        while (parentId) {
          matchedIds.add(parentId)
          const p = allRows.find((x) => x.node.id === parentId)
          parentId = p?.parentId || null
        }
      }
    }

    return allRows.filter((r) => matchedIds.has(r.node.id))
  }, [allRows, searchQuery])

  // Check if a row is hidden by a collapsed parent (only if not searching)
  const hiddenBy = (row: CategoryRow): boolean => {
    if (searchQuery.trim()) return false // Show all matching results when searching
    const parent = allRows.find((r) => r.node.id === row.parentId)
    return Boolean(parent && (collapsed.has(parent.node.id) || hiddenBy(parent)))
  }

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const expandAll = () => setCollapsed(new Set())
  const collapseAll = () => {
    const withChildren = allRows.filter((r) => (r.node.children?.length ?? 0) > 0).map((r) => r.node.id)
    setCollapsed(new Set(withChildren))
  }

  // Mỗi thao tác chỉ 1 request: BE trả lại danh mục (200 / 201), FE đặt đúng chỗ trong cây, không GET lại cả cây
  const save = async (body: CategoryBody) => {
    const saved = form?.mode === 'edit' ? await adminApi.updateCategory(form.row.node.id, body) : await adminApi.createCategory(body)
    tree.setData((nodes) => nodes && upsertCategoryNode(nodes, saved))
    showToast({
      type: 'success',
      title: form?.mode === 'edit' ? t('categories.updated') : t('categories.added'),
      message: localizedCategoryName(saved, i18n.language),
    })
  }

  // Ẩn danh mục: người mua không thấy nó (và các danh mục con) ở Home / tìm kiếm
  const toggleActive = async (row: CategoryRow) => {
    const next = row.node.isActive === false
    setTogglingId(row.node.id)
    try {
      const saved = await adminApi.updateCategory(row.node.id, { isActive: next })
      tree.setData((nodes) => nodes && upsertCategoryNode(nodes, saved))
      showToast({
        type: 'success',
        title: next ? t('categories.nowActive') : t('categories.nowHidden'),
        message: localizedCategoryName(saved, i18n.language),
      })
    } catch (e) {
      showToast({ type: 'error', title: t('categories.statusFailed'), message: toApiError(e).message })
    } finally {
      setTogglingId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await adminApi.deleteCategory(deleting.node.id)
      const removedId = deleting.node.id
      tree.setData((nodes) => nodes && removeCategoryNode(nodes, removedId))
      showToast({ type: 'success', title: t('categories.deleted'), message: localizedCategoryName(deleting.node, i18n.language) })
    } catch (e) {
      const err = toApiError(e)
      showToast({
        type: 'error',
        title: t('categories.deleteFailed'),
        message: err.message || t('categories.deleteFailedMsg'),
      })
      throw e
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Page Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 text-xs font-medium text-muted uppercase tracking-wider">{t('console')}</p>
          <h1 className="m-0 text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t('categories.title')}</h1>
        </div>

        <div className="flex items-center gap-2">
          <Button onClick={() => setForm({ mode: 'create', parentId: null })} className="gap-1.5 shadow-2xs">
            <Icon name="add" className="text-[18px]" />
            <span>{t('categories.addRoot')}</span>
          </Button>
        </div>
      </header>

      {/* 4 Summary Stats Pills */}
      <section aria-label={t('categories.summaryAria')} className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <div className="rounded-xl border border-line bg-surface p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-muted uppercase tracking-wider block">{t('categories.total')}</span>
          <span className="text-xl font-bold text-ink mt-0.5 block">{summary.total}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-blue-600 uppercase tracking-wider block">{t('categories.level1')}</span>
          <span className="text-xl font-bold text-ink mt-0.5 block">{summary.rootCount}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-purple-600 uppercase tracking-wider block">{t('categories.level2')}</span>
          <span className="text-xl font-bold text-ink mt-0.5 block">{summary.subCount}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 shadow-2xs">
          <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider block">{t('categories.level3')}</span>
          <span className="text-xl font-bold text-ink mt-0.5 block">{summary.leafCount}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface p-3 shadow-2xs col-span-2 sm:col-span-1">
          <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider block">{t('categories.hidden')}</span>
          <span className="text-xl font-bold text-ink mt-0.5 block">{summary.hiddenCount}</span>
        </div>
      </section>

      {/* Hierarchy Rule Alert */}
      <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/60 dark:border-blue-900/40 dark:bg-blue-950/20 px-4 py-3 text-xs text-blue-900 dark:text-blue-200">
        <Icon name="info" className="text-[18px] text-blue-600 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="m-0 font-semibold">{t('categories.rulesTitle')}</p>
          <p className="m-0 text-blue-700 dark:text-blue-300">
            <Trans t={t} i18nKey="categories.rulesBody" values={{ max: MAX_CATEGORY_DEPTH }} components={{ strong: <strong /> }} />
          </p>
        </div>
      </div>

      {/* Search & Collapse Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 shadow-2xs">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-muted pointer-events-none" />
          <Input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('categories.searchPlaceholder')}
            aria-label={t('categories.searchAria')}
            className="pl-9 h-9 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={expandAll} className="text-xs text-muted hover:text-ink">
            <Icon name="expand_more" className="text-[16px]" />
            {t('categories.expandAll')}
          </Button>
          <Button variant="ghost" size="sm" onClick={collapseAll} className="text-xs text-muted hover:text-ink">
            <Icon name="chevron_right" className="text-[16px]" />
            {t('categories.collapseAll')}
          </Button>
        </div>
      </div>

      {/* Main Categories Tree Table */}
      {tree.error ? (
        <SectionError error={tree.error} onRetry={tree.reload} />
      ) : !tree.data ? (
        <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-4 shadow-2xs" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-12 rounded-lg" />
          ))}
        </div>
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon="category"
          title={searchQuery ? t('categories.emptySearchTitle') : t('categories.emptyNoneTitle')}
          description={searchQuery ? t('categories.emptySearchDesc') : t('categories.emptyNoneDesc')}
          action={
            searchQuery ? (
              <Button variant="secondary" onClick={() => setSearchQuery('')}>{t('categories.clearSearch')}</Button>
            ) : (
              <Button onClick={() => setForm({ mode: 'create', parentId: null })}>{t('categories.addRoot')}</Button>
            )
          }
        />
      ) : (
        <ul
          role="tree"
          aria-label={t('categories.treeAria')}
          className={cn(
            'm-0 list-none overflow-hidden rounded-xl border border-line bg-surface p-0 shadow-2xs transition-opacity divide-y divide-line/60',
            tree.loading && 'opacity-60'
          )}
        >
          {filteredRows
            .filter((row) => !hiddenBy(row))
            .map((row) => {
              const childCount = row.node.children?.length ?? 0
              const open = !collapsed.has(row.node.id)
              const hidden = row.node.isActive === false
              const canDelete = childCount === 0 // AC-4: Cannot delete if it still has sub-categories
              const canAddChild = row.depth < MAX_CATEGORY_DEPTH // AC-3: Max 3 levels (cannot add child to level 3)

              return (
                <li
                  key={row.node.id}
                  role="treeitem"
                  aria-level={row.depth}
                  aria-expanded={childCount ? open : undefined}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 pr-4 hover:bg-canvas/50 transition-colors"
                  style={{ paddingLeft: 16 + (row.depth - 1) * 32 }}
                >
                  {/* Left: Expand toggle, Name, Level badge, Slug */}
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {childCount > 0 ? (
                      <button
                        type="button"
                        aria-label={t(open ? 'categories.collapseAria' : 'categories.expandAria', {
                          name: localizedCategoryName(row.node, i18n.language),
                        })}
                        onClick={() => toggle(row.node.id)}
                        className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted hover:text-ink hover:bg-line transition-colors cursor-pointer"
                      >
                        <Icon name="expand_more" className={cn('text-[18px] transition-transform duration-200', !open && '-rotate-90')} />
                      </button>
                    ) : (
                      <span className="size-7 shrink-0 flex items-center justify-center text-muted/40">
                        <span className="size-1.5 rounded-full bg-current" />
                      </span>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={cn('font-semibold text-sm truncate text-ink', hidden && 'text-muted line-through')}>
                          {localizedCategoryName(row.node, i18n.language)}
                        </span>
                        {row.node.nameVi && (
                          <span className="truncate text-xs text-muted">
                            ({i18n.language.startsWith('vi') ? row.node.name : row.node.nameVi})
                          </span>
                        )}

                        {/* Level Badge (Root / Sub / Leaf) */}
                        {row.depth === 1 && (
                          <span className="rounded bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            {t('categories.badgeL1')}
                          </span>
                        )}
                        {row.depth === 2 && (
                          <span className="rounded bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            {t('categories.badgeL2')}
                          </span>
                        )}
                        {row.depth === 3 && (
                          <span className="rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                            {t('categories.badgeL3')}
                          </span>
                        )}

                        {/* Status Badge */}
                        {hidden ? (
                          <span className="rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-bold">
                            {t('categories.hidden')}
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-100/70 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 px-1.5 py-0.5 text-[10px] font-medium">
                            {t('categories.active')}
                          </span>
                        )}
                      </div>

                      <p className="m-0 truncate text-xs text-muted mt-0.5">
                        <span className="font-mono text-muted/80">/{row.node.slug}</span>
                        {childCount > 0 && (
                          <span className="font-semibold text-ink/70">
                            {' · '}
                            {t('categories.subCount', { count: childCount })}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {/* Add Sub-category button: Disabled or hidden if Level 3 (Leaf) */}
                    {canAddChild ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setForm({ mode: 'create', parentId: row.node.id })}
                        className="text-xs gap-1 text-action hover:bg-line/50"
                        title={t('categories.addSubTitle', { name: localizedCategoryName(row.node, i18n.language) })}
                      >
                        <Icon name="add" className="text-[16px]" />
                        <span className="hidden sm:inline">{t('categories.addSub')}</span>
                      </Button>
                    ) : (
                      <span
                        className="hidden sm:inline-block text-[11px] font-medium text-muted/60 px-2 py-1 select-none"
                        title={t('categories.leafTitle')}
                      >
                        {t('categories.leaf')}
                      </span>
                    )}

                    {/* Edit button */}
                    <Button variant="secondary" size="sm" onClick={() => setForm({ mode: 'edit', row })} className="text-xs">
                      {t('categories.edit')}
                    </Button>

                    {/* Toggle Active / Hide button */}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={togglingId === row.node.id}
                      onClick={() => toggleActive(row)}
                      className={cn('text-xs', hidden ? 'text-emerald-600 font-semibold' : 'text-muted')}
                    >
                      {hidden ? t('categories.unhide') : t('categories.hide')}
                    </Button>

                    {/* Delete button (Protected: Disabled if it has children) */}
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!canDelete}
                      onClick={() => canDelete && setDeleting(row)}
                      className={cn(
                        'text-xs text-danger',
                        !canDelete && 'opacity-30 cursor-not-allowed hover:bg-transparent'
                      )}
                      title={
                        canDelete
                          ? t('categories.deleteAria', { name: localizedCategoryName(row.node, i18n.language) })
                          : t('categories.cannotDeleteTitle')
                      }
                      aria-label={t('categories.deleteAria', { name: localizedCategoryName(row.node, i18n.language) })}
                    >
                      <Icon name="delete" className="text-[16px]" />
                    </Button>
                  </div>
                </li>
              )
            })}
        </ul>
      )}

      {/* Add / Edit Category Dialog */}
      <CategoryFormDialog
        open={form !== null}
        onOpenChange={(open) => !open && setForm(null)}
        editing={form?.mode === 'edit' ? form.row : undefined}
        defaultParentId={form?.mode === 'create' ? form.parentId : null}
        rows={allRows}
        onSubmit={save}
      />

      {/* Confirm Delete Dialog (AC-4) */}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('categories.deleteConfirmTitle', { name: deleting ? localizedCategoryName(deleting.node, i18n.language) : '' })}
        description={t('categories.deleteConfirmDesc')}
        confirmLabel={t('categories.deleteConfirmLabel')}
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
