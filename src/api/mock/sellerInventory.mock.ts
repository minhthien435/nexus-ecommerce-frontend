// Tồn kho mẫu của Seller (cùng dạng sellerInventory.api.ts), giữ trong bộ nhớ tới khi tải lại trang.
import { INVENTORY_SUMMARY_LIMIT } from '@/constants/seller'
import type { InventoryItem, InventoryQuery, InventoryStock, InventorySummary, Paginated, Product, RestockBody } from '@/types'
import { summarizeStock } from '@/utils/inventory'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { mockDelay } from './store'

let items: InventoryItem[] = (seedProducts as Product[]).map((p, i) => {
  const onHand = [36, 4, 0, 18, 2, 60, 9, 1][i % 8]
  const reserved = Math.min(onHand, [3, 1, 0, 2, 1, 0, 4, 1][i % 8])
  return {
    skuId: `${p.id}-sku-0`,
    skuCode: p.slug.toUpperCase().slice(0, 40),
    productName: p.name,
    variant: i % 3 === 0 ? 'Black' : 'Default',
    isActive: i % 11 !== 5,
    onHand,
    reserved,
    available: onHand - reserved,
  }
})

// Giống BE: cùng idempotencyKey + cùng nội dung thì trả lại kết quả cũ, khác nội dung thì 409
const restocks = new Map<string, { payload: string; result: InventoryStock }>()

export async function getInventory({ page = 1, limit = 20, search }: InventoryQuery = {}): Promise<Paginated<InventoryItem>> {
  await mockDelay()
  const q = search?.trim().toLowerCase()
  const filtered = items.filter((item) => !q || item.productName.toLowerCase().includes(q) || item.skuCode.toLowerCase().includes(q))
  return structuredClone(paginate(filtered, { page, limit }))
}

export async function getSummary(): Promise<InventorySummary> {
  const { items: page, meta } = await getInventory({ limit: INVENTORY_SUMMARY_LIMIT })
  return summarizeStock(page, meta.totalItems)
}

export async function restock({ skuId, quantity, idempotencyKey }: RestockBody): Promise<InventoryStock> {
  await mockDelay()
  const payload = `${skuId}:${quantity}`
  const done = restocks.get(idempotencyKey)
  if (done) {
    if (done.payload !== payload) throw new ApiError({ statusCode: 409, errorCode: 'IDEMPOTENCY_KEY_REUSED', message: 'Idempotency key was already used with another payload' })
    return done.result
  }
  const item = items.find((i) => i.skuId === skuId)
  if (!item) throw new ApiError({ statusCode: 404, errorCode: 'SELLER_SKU_NOT_FOUND', message: 'SKU was not found for this seller' })
  const updated = { ...item, onHand: item.onHand + quantity, available: item.available + quantity }
  items = items.map((i) => (i.skuId === skuId ? updated : i))
  const result = { skuId, onHand: updated.onHand, reserved: updated.reserved, available: updated.available }
  restocks.set(idempotencyKey, { payload, result })
  return result
}
