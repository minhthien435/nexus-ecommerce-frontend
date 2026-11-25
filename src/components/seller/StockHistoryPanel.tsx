import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { sellerInventoryApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { ROUTES } from '@/constants/routes'
import { INVENTORY_LEDGER_TYPES } from '@/constants/seller'
import { useAsync } from '@/hooks/useAsync'
import { cn } from '@/lib/utils'
import type { InventoryHistoryEntry, InventoryHistoryQuery, InventoryLedgerType } from '@/types'
import { currentIntlLocale, formatDateTime } from '@/utils/format'
import { formatStockDelta, historyActorLabel, historyDateRange, ledgerTypeLabel } from '@/utils/inventory'

const LIMIT = 20
const fmt = (n: number) => n.toLocaleString(currentIntlLocale())
const isLedgerType = (value: string | null): value is InventoryLedgerType => INVENTORY_LEDGER_TYPES.some((option) => option.value === value)

interface StockHistoryPanelProps {
  /** Bộ lọc nằm trên URL: ?tab=history&sku=&type=&from=YYYY-MM-DD&to=YYYY-MM-DD&page= */
  params: URLSearchParams
  update: (patch: Record<string, string | undefined>) => void
  onClearFilters: () => void
}

function TypeBadge({ type }: { type: InventoryLedgerType }) {
  const icon = INVENTORY_LEDGER_TYPES.find((option) => option.value === type)?.icon ?? 'swap_horiz'
  return (
    <span className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-ink">
      <Icon name={icon} className="text-[14px] text-muted" />
      {ledgerTypeLabel(type)}
    </span>
  )
}

function Reference({ entry }: { entry: InventoryHistoryEntry }) {
  const { t } = useTranslation('seller')
  return (
    <div className="flex flex-col gap-0.5">
      {entry.referenceType === 'ORDER' && entry.referenceId && (
        <Link to={ROUTES.sellerOrder(entry.referenceId)} className="inline-flex items-center gap-1 font-semibold whitespace-nowrap text-action hover:underline">
          {t('inventory.history.viewOrder')}
          <Icon name="open_in_new" className="text-[14px]" />
        </Link>
      )}
      {entry.note && (
        <span className="line-clamp-2 text-xs text-muted" title={entry.note}>
          {entry.note}
        </span>
      )}
      {!entry.note && !(entry.referenceType === 'ORDER' && entry.referenceId) && <span className="text-muted">—</span>}
    </div>
  )
}

// Tab Stock history (FE-INV-01, BE 032e993): mọi lần tồn kho thay đổi, mới nhất trước.
// Lọc theo SKU / loại / khoảng ngày; ngày gửi BE là đầu ngày "từ" và cuối ngày "đến" theo giờ máy.
export default function StockHistoryPanel({ params, update, onClearFilters }: StockHistoryPanelProps) {
  const { t } = useTranslation('seller')
  const skuId = params.get('sku') || undefined
  const typeParam = params.get('type')
  const type = isLedgerType(typeParam) ? typeParam : undefined
  const fromDay = params.get('from') ?? ''
  const toDay = params.get('to') ?? ''
  const query: InventoryHistoryQuery = {
    page: Number(params.get('page')) || 1,
    limit: LIMIT,
    skuId,
    type,
    ...historyDateRange(fromDay, toDay),
  }
  const history = useAsync(() => sellerInventoryApi.getHistory(query), [JSON.stringify(query)])
  // Danh sách SKU cho ô lọc: BE cho tối đa 100 dòng 1 trang
  const skus = useAsync(() => sellerInventoryApi.getInventory({ limit: 100 }), [])
  const filtered = Boolean(skuId || type || fromDay || toDay)

  const skuOptions = skus.data?.items ?? []
  // SKU đang lọc chưa có trong danh sách (đang tải, hoặc nằm ngoài 100 SKU đầu): hiện mã SKU của dòng lịch sử, chưa có thì '…'
  const selectedMissing = skuId && !skuOptions.some((item) => item.skuId === skuId)
  const selectedLabel = selectedMissing ? (history.data?.items[0]?.skuCode ?? '…') : null

  return (
    <>
      <div
        role="group"
        aria-label={t('inventory.history.filtersAria')}
        className="grid grid-cols-2 gap-x-2 gap-y-3 border-b border-line p-3 sm:gap-x-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-end"
      >
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted sm:col-span-1">
          {t('inventory.history.filterSku')}
          <NativeSelect value={skuId ?? ''} onChange={(event) => update({ sku: event.target.value || undefined })}>
            <option value="">{t('inventory.history.allSkus')}</option>
            {selectedLabel && <option value={skuId}>{selectedLabel}</option>}
            {skuOptions.map((item) => (
              <option key={item.skuId} value={item.skuId}>
                {item.skuCode} · {item.productName.slice(0, 50)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="col-span-2 flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted sm:col-span-1">
          {t('inventory.history.filterType')}
          <NativeSelect value={type ?? ''} onChange={(event) => update({ type: event.target.value || undefined })}>
            <option value="">{t('inventory.history.allTypes')}</option>
            {INVENTORY_LEDGER_TYPES.map((option) => (
              <option key={option.value} value={option.value}>
                {ledgerTypeLabel(option.value)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
          {t('inventory.history.from')}
          <Input type="date" value={fromDay} max={toDay || undefined} onChange={(event) => update({ from: event.target.value || undefined })} />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
          {t('inventory.history.to')}
          <Input type="date" value={toDay} min={fromDay || undefined} onChange={(event) => update({ to: event.target.value || undefined })} />
        </label>
        {filtered && (
          <Button variant="ghost" onClick={onClearFilters} className="col-span-2 justify-self-start lg:col-span-1">
            <Icon name="close" className="text-[18px]" />
            {t('inventory.history.clearFilters')}
          </Button>
        )}
      </div>

      {history.error ? (
        <SectionError error={history.error} onRetry={history.reload} />
      ) : !history.data ? (
        <div className="flex flex-col gap-2 p-4" aria-busy="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-14" />
          ))}
        </div>
      ) : history.data.items.length === 0 ? (
        <EmptyState
          icon="history"
          title={filtered ? t('inventory.history.emptyFilterTitle') : t('inventory.history.emptyTitle')}
          description={filtered ? t('inventory.history.emptyFilterDesc') : t('inventory.history.emptyDesc')}
          action={
            filtered ? (
              <Button variant="secondary" onClick={onClearFilters}>
                {t('inventory.history.clearFilters')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className={cn('overflow-x-auto transition-opacity', history.loading && 'opacity-60')}>
          {/* Điện thoại: Sản phẩm (kèm loại, giờ, người làm) + Biến động; các cột khác hiện dần từ sm / md / lg.
              Người làm nằm dưới giờ cho tới 2xl (Seller Hub có thanh bên, bảng chỉ rộng ~1000px ở màn 1366) */}
          <table className="w-full border-collapse text-left text-sm md:min-w-[760px]">
            <thead className="bg-canvas text-xs tracking-wide whitespace-nowrap text-muted uppercase">
              <tr>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">{t('inventory.history.colTime')}</th>
                <th className="px-4 py-3 font-semibold">{t('inventory.history.colSkuProduct')}</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">{t('inventory.history.colType')}</th>
                <th className="hidden px-4 py-3 text-right font-semibold sm:table-cell">{t('inventory.history.colLevel')}</th>
                <th className="px-4 py-3 text-right font-semibold">{t('inventory.history.colChange')}</th>
                <th className="hidden px-4 py-3 font-semibold lg:table-cell">{t('inventory.history.colReference')}</th>
                <th className="hidden px-4 py-3 font-semibold 2xl:table-cell">{t('inventory.history.colActor')}</th>
              </tr>
            </thead>
            <tbody>
              {history.data.items.map((entry) => (
                <tr key={entry.id} className="border-t border-line align-top">
                  <td className="hidden px-4 py-3 whitespace-nowrap text-muted tabular-nums md:table-cell">
                    {formatDateTime(entry.createdAt)}
                    <span className={cn('block max-w-[160px] truncate text-xs 2xl:hidden', entry.actorId && 'text-ink')} title={historyActorLabel(entry)}>
                      {historyActorLabel(entry)}
                    </span>
                  </td>
                  <td className="max-w-[190px] px-4 py-3 sm:max-w-xs lg:max-w-[260px]">
                    <p className="m-0 truncate font-semibold" title={entry.productName}>
                      {entry.productName}
                    </p>
                    <p className="m-0 truncate text-xs text-muted" title={entry.skuCode}>
                      {entry.skuCode}
                    </p>
                    <div className="mt-1.5 flex flex-col items-start gap-1 text-xs text-muted md:hidden">
                      <TypeBadge type={entry.type} />
                      <span className="tabular-nums">
                        {formatDateTime(entry.createdAt)} · {historyActorLabel(entry)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs lg:hidden">
                      {(entry.note || entry.referenceType === 'ORDER') && <Reference entry={entry} />}
                    </div>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    <TypeBadge type={entry.type} />
                  </td>
                  <td
                    className="hidden px-4 py-3 text-right whitespace-nowrap tabular-nums sm:table-cell"
                    title={t('inventory.history.availableAfter', { amount: fmt(entry.availableAfter) })}
                  >
                    {fmt(entry.quantityBefore)} → {fmt(entry.quantityAfter)}
                  </td>
                  <td
                    className={cn(
                      'px-4 py-3 text-right font-semibold whitespace-nowrap tabular-nums',
                      entry.quantityDelta > 0 ? 'text-success' : entry.quantityDelta < 0 ? 'text-danger' : 'text-muted',
                    )}
                  >
                    {formatStockDelta(entry.quantityDelta)}
                  </td>
                  <td className="hidden max-w-[200px] px-4 py-3 lg:table-cell">
                    <Reference entry={entry} />
                  </td>
                  <td className="hidden max-w-[160px] truncate px-4 py-3 2xl:table-cell" title={historyActorLabel(entry)}>
                    <span className={cn(!entry.actorId && 'text-muted')}>{historyActorLabel(entry)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {history.data && history.data.items.length > 0 && (
        <div className="border-t border-line p-3">
          <Pagination meta={history.data.meta} onPageChange={(page) => update({ page: page > 1 ? String(page) : undefined })} />
        </div>
      )}
    </>
  )
}
