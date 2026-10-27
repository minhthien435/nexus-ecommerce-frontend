import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { isSampleData, sellerInventoryApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import SampleDataNote from '@/components/common/SampleDataNote'
import { SectionError } from '@/components/common/Section'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import RestockDialog from '@/components/seller/RestockDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { INVENTORY_LEDGER_LABEL, LOW_STOCK_THRESHOLD } from '@/constants/seller'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { InventoryItem, InventoryQuery } from '@/types'

const LIMIT = 20
const fmt = (n: number) => n.toLocaleString('en-US')

/** Khả dụng 0 → đỏ, <= ngưỡng → vàng (STORY-SEL-02) */
const availableClass = (n: number) => (n <= 0 ? 'text-danger' : n <= LOW_STOCK_THRESHOLD ? 'text-amber-on-white' : 'text-ink')

// /seller/inventory (FE-303): tồn kho theo SKU và kho, cảnh báo sắp hết, lịch sử nhập / xuất, nhập thêm hàng.
// BE chưa có API: khi chạy dev hiện dữ liệu mẫu (nhãn "Sample data"), BE xong thì tự dùng dữ liệu thật.
export default function SellerInventoryPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'history' ? 'history' : 'stock'
  const [restock, setRestock] = useState<{ skuId?: string } | null>(null)

  const query: InventoryQuery = {
    search: params.get('search') || undefined,
    stock: (params.get('stock') as InventoryQuery['stock']) || undefined,
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
  }
  // Tab lịch sử vẫn cần 4 thẻ số liệu nên luôn tải bảng tồn kho; lịch sử chỉ tải khi mở tab đó
  const stock = useAsync(() => sellerInventoryApi.getInventory(tab === 'stock' ? query : { limit: LIMIT }), [tab, JSON.stringify(query)])
  const historyPage = Number(params.get('page')) || 1
  const history = useAsync(
    () => (tab === 'history' ? sellerInventoryApi.getLedger({ page: historyPage, limit: LIMIT }) : Promise.resolve(null)),
    [tab, historyPage],
  )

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

  // Nhập xong: sửa đúng dòng đó và số tổng, lịch sử tải lại (có dòng RESTOCK mới)
  const applyRestock = (item: InventoryItem) => {
    stock.setData((page) => {
      if (!page) return page
      const before = page.items.find((i) => i.skuId === item.skuId)
      const added = before ? item.onHand - before.onHand : 0
      return {
        ...page,
        items: page.items.map((i) => (i.skuId === item.skuId ? item : i)),
        summary: { ...page.summary, onHand: page.summary.onHand + added },
      }
    })
    if (tab === 'history') history.reload()
  }

  const summary = stock.data?.summary
  const hasFilters = Boolean(query.search || query.stock)

  return (
    <div className="flex flex-col gap-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="m-0 text-xs text-muted">Seller Hub</p>
          <h1 className="m-0 text-2xl font-semibold">Inventory</h1>
        </div>
        <Button onClick={() => setRestock({})} disabled={!stock.data?.items.length}>
          <Icon name="add" className="text-[18px]" />
          Restock
        </Button>
      </header>

      {isSampleData('sellerInventory') && <SampleDataNote subject="inventory" />}

      <section aria-label="Stock summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total SKUs', value: summary?.totalSkus, icon: 'category', note: 'Across your warehouses' },
          { label: 'Units on hand', value: summary?.onHand, icon: 'inventory_2', note: 'Physically in stock' },
          { label: 'Reserved', value: summary?.reserved, icon: 'lock_clock', note: 'Held for orders awaiting payment' },
          { label: 'Need attention', value: summary?.lowStock, icon: 'warning', note: `${LOW_STOCK_THRESHOLD} or fewer units available`, alert: true },
        ].map((card) => (
          <div key={card.label} className={cn('flex flex-col gap-1 rounded border border-line bg-surface p-4', card.alert && summary?.lowStock && 'border-l-4 border-l-danger')}>
            <p className="m-0 flex items-center justify-between text-xs font-semibold tracking-wide text-muted uppercase">
              {card.label}
              <Icon name={card.icon} className={cn('text-[18px]', card.alert ? 'text-danger' : 'text-muted')} />
            </p>
            {card.value === undefined ? (
              <div className="skeleton h-8 w-16" />
            ) : (
              <p className={cn('m-0 text-2xl font-bold tabular-nums', card.alert && card.value > 0 && 'text-danger')}>{fmt(card.value)}</p>
            )}
            <p className="m-0 text-xs text-muted">{card.note}</p>
          </div>
        ))}
      </section>

      <div className="flex flex-col rounded border border-line bg-surface">
        <nav aria-label="Inventory views" className="flex gap-4 border-b border-line px-4">
          {[
            { key: 'stock', label: 'Stock by SKU', icon: 'inventory_2' },
            { key: 'history', label: 'Stock history', icon: 'history' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={tab === t.key}
              onClick={() => setParams(t.key === 'history' ? { tab: 'history' } : {})}
              className={cn(
                '-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 py-3 text-sm font-semibold transition-colors',
                tab === t.key ? 'border-action text-action' : 'border-transparent text-muted hover:text-ink',
              )}
            >
              <Icon name={t.icon} className="text-[18px]" />
              {t.label}
            </button>
          ))}
        </nav>

        {tab === 'stock' ? (
          <>
            <div className="flex flex-col gap-2 border-b border-line p-3 sm:flex-row">
              <form role="search" onSubmit={submitSearch} className="flex flex-1 gap-2">
                <Input key={query.search ?? ''} name="search" type="search" defaultValue={query.search} placeholder="Search by product name or SKU code" aria-label="Search stock" />
                <Button type="submit" variant="secondary" aria-label="Search">
                  <Icon name="search" className="text-[18px]" />
                </Button>
              </form>
              <NativeSelect aria-label="Stock level" value={query.stock ?? ''} onChange={(e) => update({ stock: e.target.value || undefined })} className="sm:w-48">
                <option value="">All stock levels</option>
                <option value="LOW">Low stock</option>
                <option value="OUT">Out of stock</option>
              </NativeSelect>
            </div>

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
                title={hasFilters ? 'No SKUs found' : 'No stock yet'}
                description={hasFilters ? 'No SKU matches these filters.' : 'Stock appears here once your products have variants.'}
                action={
                  hasFilters ? (
                    <Button variant="secondary" onClick={() => setParams(new URLSearchParams())}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className={cn('overflow-x-auto transition-opacity', stock.loading && 'opacity-60')}>
                <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                  <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">SKU &amp; product</th>
                      <th className="px-4 py-3 font-semibold">Warehouse</th>
                      <th className="px-4 py-3 text-right font-semibold">On hand</th>
                      <th className="px-4 py-3 text-right font-semibold">Available</th>
                      <th className="px-4 py-3 text-right font-semibold">Reserved</th>
                      <th className="px-4 py-3">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.data.items.map((item) => (
                      <tr key={`${item.skuId}-${item.warehouseName}`} className={cn('border-t border-line', item.available <= 0 && 'bg-red-50/60')}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <img
                              src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
                              alt=""
                              loading="lazy"
                              className="size-10 shrink-0 rounded border border-line bg-white object-contain p-0.5"
                              onError={(e) => {
                                if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                              }}
                            />
                            <div className="min-w-0 max-w-sm">
                              <p className="m-0 truncate font-semibold" title={item.productName}>
                                {item.productName}
                              </p>
                              <p className="m-0 truncate text-xs text-muted" title={item.skuCode}>
                                {item.skuCode}
                                {item.variant && ` · ${item.variant}`}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted">{item.warehouseName}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{fmt(item.onHand)}</td>
                        <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', availableClass(item.available))}>
                          {item.available <= 0 ? 'Out of stock' : fmt(item.available)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {item.reserved > 0 ? <span className="rounded bg-amber/15 px-1.5 py-0.5 text-xs font-semibold text-amber-on-white">{fmt(item.reserved)}</span> : <span className="text-muted">0</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button variant="secondary" size="sm" onClick={() => setRestock({ skuId: item.skuId })} aria-label={`Restock ${item.productName}`}>
                            Restock
                          </Button>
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
        ) : history.error ? (
          <SectionError error={history.error} onRetry={history.reload} />
        ) : !history.data ? (
          <div className="flex flex-col gap-2 p-4" aria-busy="true">
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="skeleton h-10" />
            ))}
          </div>
        ) : history.data.items.length === 0 ? (
          <EmptyState icon="history" title="No stock changes yet" description="Restocks, sales and reservations will be listed here." />
        ) : (
          <>
            <div className={cn('overflow-x-auto transition-opacity', history.loading && 'opacity-60')}>
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead className="bg-canvas text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Time</th>
                    <th className="px-4 py-3 font-semibold">Product</th>
                    <th className="px-4 py-3 font-semibold">Change</th>
                    <th className="px-4 py-3 text-right font-semibold">Units</th>
                    <th className="px-4 py-3 text-right font-semibold">On hand after</th>
                    <th className="px-4 py-3 font-semibold">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.items.map((entry) => (
                    <tr key={entry.id} className="border-t border-line">
                      <td className="px-4 py-3 whitespace-nowrap text-muted tabular-nums">
                        {new Date(entry.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <p className="m-0 truncate font-semibold" title={entry.productName}>
                          {entry.productName}
                        </p>
                        <p className="m-0 truncate text-xs text-muted">{entry.skuCode}</p>
                      </td>
                      <td className="px-4 py-3">{INVENTORY_LEDGER_LABEL[entry.type] ?? entry.type}</td>
                      <td className={cn('px-4 py-3 text-right font-semibold tabular-nums', entry.quantity > 0 ? 'text-success' : 'text-danger')}>
                        {entry.quantity > 0 ? '+' : ''}
                        {fmt(entry.quantity)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{fmt(entry.balanceAfter)}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-muted" title={entry.note ?? undefined}>
                        {entry.note || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-line p-3">
              <Pagination meta={history.data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
            </div>
          </>
        )}
      </div>

      <RestockDialog
        open={Boolean(restock)}
        onOpenChange={(open) => !open && setRestock(null)}
        items={stock.data?.items ?? []}
        skuId={restock?.skuId}
        onRestocked={applyRestock}
      />
    </div>
  )
}
