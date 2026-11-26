import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { catalogApi, isSampleData, sellerProductsApi, toApiError } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import ConfirmDialog from '@/components/common/ConfirmDialog'
import BulkImportModal from '@/components/seller/BulkImportModal'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import ProductStatusBadge from '@/components/seller/ProductStatusBadge'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ROUTES } from '@/constants/routes'
import { SELLER_PRODUCT_STATUSES } from '@/constants/seller'
import { useAsync } from '@/hooks/useAsync'
import { useToast } from '@/hooks/useToast'
import { cn } from '@/lib/utils'
import type { SellerProduct, SellerProductQuery, SellerProductStatus } from '@/types'
import { categoryNameById } from '@/utils/category'
import { formatVND } from '@/utils/format'

const LIMIT = 20
const TABS: { value?: SellerProductStatus; label: string }[] = [{ label: 'All' }, ...SELLER_PRODUCT_STATUSES]

/** Giá hiển thị: khoảng giá các SKU đang bán; 1 giá thì kèm giá gốc gạch ngang */
function priceOf(product: SellerProduct) {
  const skus = product.skus.some((s) => s.isActive) ? product.skus.filter((s) => s.isActive) : product.skus
  if (skus.length === 0) return { label: '—', original: null }
  const prices = skus.map((s) => s.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const original = skus.length === 1 && skus[0].originalPrice && skus[0].originalPrice > min ? skus[0].originalPrice : null
  return { label: min === max ? formatVND(min) : `${formatVND(min)} – ${formatVND(max)}`, original }
}

// /seller/products (FE-302): sản phẩm của shop, lọc trạng thái, tìm theo tên, phân trang.
// Bộ lọc nằm trên URL (F5 / Back giữ nguyên), mỗi lần đổi chỉ 1 request.
export default function SellerProductsPage() {
  const { t, i18n } = useTranslation('seller')
  const { showToast } = useToast()
  const [params, setParams] = useSearchParams()
  const [deleting, setDeleting] = useState<SellerProduct | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const categories = useAsync(() => catalogApi.getCategories(), [])

  const query: SellerProductQuery = {
    status: (params.get('status') as SellerProductStatus) || undefined,
    search: params.get('search') || undefined,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }
  const result = useAsync(() => sellerProductsApi.listProducts(query), [JSON.stringify(query)])
  const data = result.data

  const update = (patch: Record<string, string | undefined>) =>
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value)
        else next.delete(key)
      }
      if (!('page' in patch)) next.delete('page')
      return next
    })

  const submitSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    update({ search: String(new FormData(event.currentTarget).get('search') ?? '').trim() || undefined })
  }

  // Mỗi thao tác chỉ 1 request: dùng kết quả BE trả về để sửa bảng, không tải lại danh sách.
  // Bỏ 1 dòng (xoá, hoặc đổi trạng thái khi đang lọc theo tab) và giảm tổng; trang trống thì lùi 1 trang
  const dropRow = (id: string) => {
    result.setData((page) => {
      if (!page) return page
      const totalItems = Math.max(0, page.meta.totalItems - 1)
      const totalPages = Math.max(1, Math.ceil(totalItems / page.meta.limit))
      return { items: page.items.filter((p) => p.id !== id), meta: { ...page.meta, totalItems, totalPages, hasNextPage: page.meta.page < totalPages } }
    })
    if (data && data.items.length === 1 && query.page && query.page > 1) update({ page: query.page > 2 ? String(query.page - 1) : undefined })
  }

  // Bật / ẩn ngay trên bảng: sửa đúng dòng đó. Đang lọc theo trạng thái thì dòng rời tab
  const toggleStatus = async (product: SellerProduct) => {
    const next: SellerProductStatus = product.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE'
    setBusyId(product.id)
    try {
      const updated = await sellerProductsApi.setProductStatus(product.id, next)
      if (query.status && updated.status !== query.status) dropRow(updated.id)
      else result.setData((page) => page && { ...page, items: page.items.map((p) => (p.id === updated.id ? updated : p)) })
      showToast({
        type: 'success',
        title: next === 'ACTIVE' ? t('products.toast.published') : t('products.toast.hidden'),
        message: product.name,
      })
    } catch (e) {
      const error = toApiError(e)
      showToast({
        type: 'error',
        title: next === 'ACTIVE' ? t('products.toast.publishErrorTitle') : t('products.toast.hideErrorTitle'),
        message: next === 'ACTIVE' && error.statusCode === 400 ? t('products.toast.publishRequirements') : error.message,
      })
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    try {
      await sellerProductsApi.deleteProduct(deleting.id)
      showToast({ type: 'success', title: t('products.toast.deleted'), message: deleting.name })
      dropRow(deleting.id)
    } catch (e) {
      showToast({ type: 'error', title: t('products.toast.deleteErrorTitle'), message: toApiError(e).message })
      throw e
    }
  }

  const hasFilters = Boolean(query.status || query.search)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-xs text-muted">{t('hubLabel')}</p>
          <h1 className="m-0 text-2xl font-semibold">{t('products.title')}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => setImporting(true)}>
            <Icon name="upload_file" className="text-[18px]" />
            {t('products.importCsv')}
          </Button>
          <Button asChild>
            <Link to={ROUTES.sellerProductNew}>
              <Icon name="add" className="text-[18px]" />
              {t('products.addProduct')}
            </Link>
          </Button>
        </div>
      </header>

      {isSampleData('sellerProducts') && <SampleDataNote subject="seller product" />}

      <section aria-label={t('products.filtersAria')} className="flex flex-col gap-3 rounded border border-line bg-surface p-3 md:flex-row md:items-center md:justify-between">
        <nav aria-label={t('products.filterStatusAria')} className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {TABS.map((tab) => {
            const active = tab.value === query.status
            return (
              <button
                key={tab.label}
                type="button"
                aria-pressed={active}
                onClick={() => update({ status: tab.value })}
                className={cn(
                  'shrink-0 cursor-pointer rounded px-3 py-1.5 text-sm font-semibold transition-colors',
                  active ? 'bg-ink text-white' : 'text-muted hover:bg-canvas hover:text-ink',
                )}
              >
                {t(`products.tabs.${tab.value ?? 'ALL'}` as never)}
              </button>
            )
          })}
        </nav>
        <form role="search" onSubmit={submitSearch} className="flex gap-2 md:w-80">
          <Input
            key={query.search ?? ''}
            name="search"
            type="search"
            defaultValue={query.search}
            placeholder={t('products.searchPlaceholder')}
            aria-label={t('products.searchAria')}
          />
          <Button type="submit" variant="secondary" aria-label={t('products.searchButtonAria')}>
            <Icon name="search" className="text-[18px]" />
          </Button>
        </form>
      </section>

      {result.error ? (
        <SectionError error={result.error} onRetry={result.reload} />
      ) : !data ? (
        <div className="flex flex-col gap-2 rounded border border-line bg-surface p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <EmptyState
          icon="sell"
          title={hasFilters ? t('products.emptyFilteredTitle') : t('products.emptyTitle')}
          description={hasFilters ? t('products.emptyFilteredDesc') : t('products.emptyDesc')}
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>
                {t('products.clearFilters')}
              </Button>
            ) : (
              <Button asChild>
                <Link to={ROUTES.sellerProductNew}>{t('products.addProduct')}</Link>
              </Button>
            )
          }
        />
      ) : (
        <>
          <ul aria-label={t('products.listAria')} className={cn('m-0 flex list-none flex-col rounded border border-line bg-surface p-0 transition-opacity', result.loading && 'opacity-60')}>
            <li className="hidden grid-cols-[minmax(0,1fr)_160px_170px_90px_200px] gap-4 border-b border-line bg-canvas px-4 py-3 text-xs font-semibold tracking-wide text-muted uppercase lg:grid">
              <span>{t('products.colProduct')}</span>
              <span>{t('products.colCategory')}</span>
              <span className="text-right">{t('products.colPrice')}</span>
              <span>{t('products.colStatus')}</span>
              <span className="sr-only">{t('products.colActions')}</span>
            </li>
            {data.items.map((product) => {
              const price = priceOf(product)
              const busy = busyId === product.id
              const activeSkusCount = product.skus.filter((s) => s.isActive).length
              return (
                <li
                  key={product.id}
                  className="grid grid-cols-1 items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 lg:grid-cols-[minmax(0,1fr)_160px_170px_90px_200px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={product.images[0]?.url || FALLBACK_PRODUCT_IMAGE}
                      alt=""
                      className="size-14 shrink-0 rounded border border-line bg-white object-contain p-1"
                      loading="lazy"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                      }}
                    />
                    <div className="min-w-0">
                      <Link to={ROUTES.sellerProductEdit(product.slug)} className="m-0 line-clamp-2 text-sm font-semibold hover:text-action" title={product.name}>
                        {product.name}
                      </Link>
                      <p className="m-0 truncate text-xs text-muted" title={product.skus[0]?.skuCode}>
                        {product.skus[0]?.skuCode ?? t('products.noSku')} · {t('products.variants', { count: activeSkusCount })}
                      </p>
                    </div>
                  </div>
                  <p
                    className="m-0 hidden truncate text-sm text-muted lg:block"
                    title={categoryNameById(categories.data ?? [], product.categoryId, i18n.language, product.categoryName)}
                  >
                    {categoryNameById(categories.data ?? [], product.categoryId, i18n.language, product.categoryName) || '—'}
                  </p>
                  <div className="flex items-baseline gap-2 pl-[68px] lg:block lg:pl-0 lg:text-right">
                    <p className="m-0 text-sm font-semibold text-price-red tabular-nums">{price.label}</p>
                    {price.original && <p className="m-0 text-xs text-muted line-through tabular-nums">{formatVND(price.original)}</p>}
                  </div>
                  <div className="flex items-center justify-between gap-2 lg:contents">
                    <ProductStatusBadge status={product.status} />
                    <div className="flex justify-end gap-1.5">
                      <Button asChild variant="secondary" size="sm">
                        <Link to={ROUTES.sellerProductEdit(product.slug)}>{t('products.edit')}</Link>
                      </Button>
                      <Button variant="secondary" size="sm" disabled={busy} onClick={() => toggleStatus(product)}>
                        {busy ? t('products.saving') : product.status === 'ACTIVE' ? t('products.hide') : t('products.publish')}
                      </Button>
                      <Button variant="ghost" size="sm" aria-label={t('products.deleteAria', { name: product.name })} onClick={() => setDeleting(product)}>
                        <Icon name="delete" className="text-[18px]" />
                      </Button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
          <Pagination meta={data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
        </>
      )}

      {/* Nhập CSV xong: tải lại danh sách (BE chỉ trả số dòng, không trả sản phẩm mới) */}
      <BulkImportModal open={importing} onOpenChange={setImporting} onImported={result.reload} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={t('products.deleteConfirmTitle')}
        description={deleting ? t('products.deleteConfirmDesc', { name: deleting.name }) : undefined}
        confirmLabel={t('products.deleteConfirmLabel')}
        destructive
        onConfirm={remove}
      />
    </div>
  )
}
