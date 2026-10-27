// Tồn kho mẫu của Seller (cùng dạng sellerInventory.api.ts), giữ trong bộ nhớ tới khi tải lại trang.
import { LOW_STOCK_THRESHOLD } from '@/constants/seller'
import type { InventoryItem, InventoryLedgerEntry, InventoryPage, InventoryQuery, PageParams, Paginated, Product, RestockBody } from '@/types'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { mockDelay } from './store'

const WAREHOUSES = ['HCMC Central Hub', 'Hanoi Distribution']
const HOUR = 3_600_000

let items: InventoryItem[] = (seedProducts as Product[]).map((p, i) => {
  const onHand = [36, 4, 0, 18, 2, 60, 9, 1][i % 8]
  const reserved = Math.min(onHand, [3, 1, 0, 2, 1, 0, 4, 1][i % 8])
  return {
    skuId: `${p.id}-sku-0`,
    skuCode: p.slug.toUpperCase().slice(0, 40),
    productName: p.name,
    variant: i % 3 === 0 ? 'Black' : '',
    imageUrl: p.imageUrl,
    warehouseName: WAREHOUSES[i % WAREHOUSES.length],
    onHand,
    reserved,
    available: onHand - reserved,
  }
})

let ledger: InventoryLedgerEntry[] = items.slice(0, 10).flatMap((item, i) => [
  { id: `led-${i}-a`, skuCode: item.skuCode, productName: item.productName, type: 'RESTOCK' as const, quantity: item.onHand + 2, balanceAfter: item.onHand + 2, note: 'Initial stock', createdAt: new Date(Date.now() - (48 + i) * HOUR).toISOString() },
  { id: `led-${i}-b`, skuCode: item.skuCode, productName: item.productName, type: 'SALE' as const, quantity: -2, balanceAfter: item.onHand, note: null, createdAt: new Date(Date.now() - (6 + i) * HOUR).toISOString() },
]).sort((a, b) => b.createdAt.localeCompare(a.createdAt))

const stockOf = (item: InventoryItem) => (item.available <= 0 ? 'OUT' : item.available <= LOW_STOCK_THRESHOLD ? 'LOW' : 'OK')

export async function getInventory({ page = 1, limit = 20, search, stock }: InventoryQuery = {}): Promise<InventoryPage> {
  await mockDelay()
  const q = search?.trim().toLowerCase()
  const filtered = items.filter(
    (item) => (!q || item.productName.toLowerCase().includes(q) || item.skuCode.toLowerCase().includes(q)) && (!stock || stockOf(item) === stock),
  )
  return {
    ...structuredClone(paginate(filtered, { page, limit })),
    summary: {
      totalSkus: items.length,
      onHand: items.reduce((sum, item) => sum + item.onHand, 0),
      reserved: items.reduce((sum, item) => sum + item.reserved, 0),
      lowStock: items.filter((item) => stockOf(item) !== 'OK').length,
    },
  }
}

export async function getLedger({ page = 1, limit = 20 }: PageParams = {}): Promise<Paginated<InventoryLedgerEntry>> {
  await mockDelay()
  return structuredClone(paginate(ledger, { page, limit }))
}

export async function restock({ skuId, quantity, note }: RestockBody): Promise<InventoryItem> {
  await mockDelay()
  const item = items.find((i) => i.skuId === skuId)
  if (!item) throw new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'SKU not found' })
  const updated = { ...item, onHand: item.onHand + quantity, available: item.available + quantity }
  items = items.map((i) => (i.skuId === skuId ? updated : i))
  ledger = [
    { id: `led-${Date.now()}`, skuCode: item.skuCode, productName: item.productName, type: 'RESTOCK', quantity, balanceAfter: updated.onHand, note: note || null, createdAt: new Date().toISOString() },
    ...ledger,
  ]
  return updated
}
