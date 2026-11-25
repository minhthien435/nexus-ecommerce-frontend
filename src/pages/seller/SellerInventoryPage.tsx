import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { isSampleData, sellerInventoryApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import RestockDialog, { type StockAdjustMode } from '@/components/seller/RestockDialog'
import StockHistoryPanel from '@/components/seller/StockHistoryPanel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { LOW_STOCK_THRESHOLD } from '@/constants/seller'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { InventoryQuery, InventoryStock } from '@/types'
import { currentIntlLocale } from '@/utils/format'

const LIMIT = 20
const fmt = (n: number) => n.toLocaleString(currentIntlLocale())

/** Khả dụng 0 → đỏ, <= ngưỡng → vàng (STORY-SEL-02) */
const availableClass = (n: number) => (n <= 0 ? 'text-danger' : n <= LOW_STOCK_THRESHOLD ? 'text-amber-on-white' : 'text-ink')

// /seller/inventory (FE-303): tồn kho theo SKU ở kho mặc định, cảnh báo sắp hết, nhập thêm / giảm bớt hàng.
// Tab Stock history (FE-INV-01): mọi lần tồn kho thay đổi, xem StockHistoryPanel.
export default function SellerInventoryPage() {
  const { t } = useTranslation('seller')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'history' ? 'history' : 'stock'
  const [restock, setRestock] = useState<{ skuId?: string; mode?: StockAdjustMode } | null>(null)

  const query: InventoryQuery = {
    search: params.get('search') || undefined,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }
  const summary = useAsync(() => sellerInventoryApi.getSummary(), [])
  const stock = useAsync(() => (tab === 'stock' ? sellerInventoryApi.getInventory(query) : Promise.resolve(null)), [tab, JSON.stringify(query)])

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

  // Nhập / giảm xong: chỉ dùng số tồn mới BE trả về (1 request), sửa đúng dòng đó và tự cộng 4 thẻ.
  // SKU không nằm trong trang đang xem thì không biết số cũ: lúc đó mới tải lại thẻ
  const applyRestock = (next: InventoryStock) => {
    const before = stock.data?.items.find((item) => item.skuId === next.skuId)
    stock.setData((page) => page && { ...page, items: page.items.map((item) => (item.skuId === next.skuId ? { ...item, ...next } : item)) })
    if (!before) return summary.reload()
    const isLow = (available: number) => (available <= LOW_STOCK_THRESHOLD ? 1 : 0)
    summary.setData(
      (totals) =>
        totals && {
          ...totals,
          onHand: totals.onHand + next.onHand - before.onHand,
          reserved: totals.reserved + next.reserved - before.reserved,
          lowStock: totals.lowStock - isLow(before.available) + isLow(next.available),
        },
    )
  }

  const totals = summary.data

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-xs text-muted">{t('hubLabel')}</p>
          <h1 className="m-0 text-2xl font-semibold">{t('inventory.title')}</h1>
        </div>
        <Button onClick={() => setRestock({})} disabled={!stock.data?.items.length}>
          <Icon name="add" className="text-[18px]" />
          {t('inventory.restock')}
        </Button>
      </header>

      {isSampleData('sellerInventory') && <SampleDataNote subject="inventory" />}

      <section aria-label={t('inventory.summaryAria')} className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: t('inventory.cards.totalSkus'), value: totals?.totalSkus, icon: 'category', note: t('inventory.cards.totalSkusNote') },
            { label: t('inventory.cards.onHand'), value: totals?.onHand, icon: 'inventory_2', note: t('inventory.cards.onHandNote') },
            { label: t('inventory.cards.reserved'), value: totals?.reserved, icon: 'lock_clock', note: t('inventory.cards.reservedNote') },
            {
              label: t('inventory.cards.lowStock'),
              value: totals?.lowStock,
              icon: 'warning',
              note: t('inventory.cards.lowStockNote', { threshold: LOW_STOCK_THRESHOLD }),
              alert: true,
            },
          ].map((card) => (
            <div key={card.label} className={cn('flex flex-col gap-1 rounded border border-line bg-surface p-4', card.alert && totals?.lowStock && 'border-l-4 border-l-danger')}>
              <p className="m-0 flex items-center justify-between text-xs font-semibold tracking-wide text-muted uppercase">
                {card.label}
                <Icon name={card.icon} className={cn('text-[18px]', card.alert ? 'text-danger' : 'text-muted')} />
              </p>
              {card.value !== undefined ? (
                <p className={cn('m-0 text-2xl font-bold tabular-nums', card.alert && card.value > 0 && 'text-danger')}>{fmt(card.value)}</p>
              ) : summary.error ? (
                <p className="m-0 text-2xl font-bold text-muted">—</p>
              ) : (
                <div className="skeleton h-8 w-16" />
              )}
              <p className="m-0 text-xs text-muted">{card.note}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col rounded border border-line bg-surface">
        <nav aria-label={t('inventory.viewsAria')} className="flex gap-4 border-b border-line px-4">
          {[
            { key: 'stock' as const, label: t('inventory.tabs.stock'), icon: 'inventory_2' },
            { key: 'history' as const, label: t('inventory.tabs.history'), icon: 'history' },
          ].map((tTab) => (
            <button
              key={tTab.key}
              type="button"
              aria-pressed={tab === tTab.key}
              onClick={() => setParams(tTab.key === 'history' ? { tab: 'history' } : {})}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 py-3 text-sm font-semibold transition-colors',
                tab === tTab.key ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              <Icon name={tTab.icon} className="text-[18px]" />
              {tTab.label}
            </button>
          ))}
        </nav>

        {tab === 'history' ? (
          <StockHistoryPanel params={params} update={update} onClearFilters={() => setParams({ tab: 'history' })} />
        ) : (
          <>
            <form role="search" onSubmit={submitSearch} className="flex gap-2 border-b border-line p-3">
              <Input
                key={query.search ?? ''}
                name="search"
                type="search"
                defaultValue={query.search}
                placeholder={t('inventory.searchPlaceholder')}
                aria-label={t('inventory.searchAria')}
              />
              <Button type="submit" variant="secondary" aria-label={t('inventory.searchButtonAria')}>
                <Icon name="search" className="text-[18px]" />
              </Button>
            </form>

            {stock.error ? (
              <SectionError error={stock.error} onRetry={stock.reload} />
            ) : !stock.data ? (
              <div className="flex flex-col gap-2 p-4" aria-busy="true">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="skeleton h-14" />
                ))}
              </div>
            ) : stock.data.items.length === 0 ? (
              <EmptyState
                icon="inventory_2"
                title={query.search ? t('inventory.emptySearchTitle') : t('inventory.emptyTitle')}
                description={query.search ? t('inventory.emptySearchDesc') : t('inventory.emptyDesc')}
                action={
                  query.search ? (
                    <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>
                      {t('inventory.clearSearch')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className={cn('overflow-x-auto transition-opacity', stock.loading && 'opacity-60')}>
                {/* Điện thoại chỉ hiện Sản phẩm / Available / Restock; On hand và Reserved từ sm trở lên */}
                <table className="w-full border-collapse text-left text-sm sm:min-w-[640px]">
                  <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">{t('inventory.colSkuProduct')}</th>
                      <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">{t('inventory.colOnHand')}</th>
                      <th className="px-4 py-3 text-right font-semibold">{t('inventory.colAvailable')}</th>
                      <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">{t('inventory.colReserved')}</th>
                      <th className="px-4 py-3">
                        <span className="sr-only">{t('inventory.colActions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.data.items.map((item) => (
                      <tr key={item.skuId} className={cn('border-t border-line', item.available <= 0 && 'bg-red-50/60')}>
                        <td className="max-w-[150px] px-4 py-3 sm:max-w-md">
                          <p className="m-0 truncate font-semibold" title={item.productName}>
                            {item.productName}
                          </p>
                          <p className="m-0 flex items-center gap-1.5 text-xs text-muted">
                            <span className="truncate" title={item.skuCode}>
                              {item.skuCode}
                              {item.variant && ` · ${item.variant}`}
                            </span>
                            {!item.isActive && <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-semibold text-muted">{t('inventory.notOnSale')}</span>}
                          </p>
                        </td>
                        <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{fmt(item.onHand)}</td>
                        <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', availableClass(item.available))}>
                          {item.available <= 0 ? t('inventory.outOfStock') : fmt(item.available)}
                        </td>
                        <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">
                          {item.reserved > 0 ? <span className="rounded bg-amber/15 px-1.5 py-0.5 text-xs font-semibold text-amber-on-white">{fmt(item.reserved)}</span> : <span className="text-muted">0</span>}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setParams({ tab: 'history', sku: item.skuId })}
                              aria-label={t('inventory.historyAria', { name: `${item.productName}${item.variant ? ` ${item.variant}` : ''}` })}
                            >
                              <Icon name="history" className="text-[18px]" />
                              <span className="hidden lg:inline">{t('inventory.historyAction')}</span>
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => setRestock({ skuId: item.skuId })}
                              aria-label={t('inventory.restockAria', { name: `${item.productName}${item.variant ? ` ${item.variant}` : ''}` })}
                            >
                              {t('inventory.restock')}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {stock.data && stock.data.items.length > 0 && (
              <div className="border-t border-line p-3">
                <Pagination meta={stock.data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
              </div>
            )}
          </>
        )}
      </div>

      <RestockDialog
        open={Boolean(restock)}
        onOpenChange={(open) => !open && setRestock(null)}
        items={stock.data?.items ?? []}
        skuId={restock?.skuId}
        mode={restock?.mode}
        onRestocked={applyRestock}
      />
    </div>
  )
}
