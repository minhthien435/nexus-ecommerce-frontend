// Tồn kho mẫu của Seller (cùng dạng sellerInventory.api.ts), giữ trong bộ nhớ tới khi tải lại trang.
// Lịch sử kho mẫu (FE-INV-01) khớp số tồn hiện tại: dòng cuối của mỗi SKU có quantityAfter = onHand.
import type {
  DecreaseStockBody,
  InventoryHistoryEntry,
  InventoryHistoryQuery,
  InventoryItem,
  InventoryLedgerType,
  InventoryQuery,
  InventoryStock,
  InventorySummary,
  Paginated,
  Product,
  RestockBody,
} from '@/types'
import { summarizeStock } from '@/utils/inventory'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import { paginate } from './query'
import { currentUser } from './session'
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

const WAREHOUSE_ID = 'wh-default'
const SELLER = { id: 'usr-seller-001', name: 'Minh Anh Store' }
const HOUR = 3_600_000

type Step = { type: InventoryLedgerType; delta: number; system?: boolean; note?: string }

// Đủ hàng (>= 10): đủ 5 loại; ít hàng: nhập CSV rồi bán bớt. Đọc từ cũ → mới
const stepsFor = (onHand: number): Step[] =>
  onHand >= 10
    ? [
        { type: 'BULK_IMPORT_INIT', delta: onHand - 5 },
        { type: 'RESTOCK', delta: 10 },
        { type: 'ORDER_DEDUCT', delta: -3, system: true },
        { type: 'ORDER_CANCELLATION_RELEASE', delta: 1 },
        { type: 'MANUAL_DECREASE', delta: -1, note: 'Damaged in storage' },
        { type: 'ORDER_DEDUCT', delta: -2, system: true },
      ]
    : [
        { type: 'BULK_IMPORT_INIT', delta: onHand + 3 },
        { type: 'ORDER_DEDUCT', delta: -3, system: true },
      ]

const REFERENCE_TYPE: Record<InventoryLedgerType, string | null> = {
  RESTOCK: 'MANUAL',
  MANUAL_DECREASE: 'MANUAL',
  BULK_IMPORT_INIT: 'BULK_IMPORT',
  ORDER_DEDUCT: 'ORDER',
  ORDER_CANCELLATION_RELEASE: 'ORDER',
}

let historySeq = 0
const orderRef = () => `0f0e0d0c-0000-4000-8000-${String(++historySeq).padStart(12, '0')}`

function entryFor(item: InventoryItem, step: Step, before: number, at: number, actor = SELLER): InventoryHistoryEntry {
  const after = before + step.delta
  const reserved = Math.min(item.reserved, after)
  const isOrder = REFERENCE_TYPE[step.type] === 'ORDER'
  return {
    id: `ih-${++historySeq}`,
    skuId: item.skuId,
    skuCode: item.skuCode,
    productName: item.productName,
    warehouseId: WAREHOUSE_ID,
    actorId: step.system ? null : actor.id,
    actorName: step.system ? 'System' : actor.name,
    type: step.type,
    quantityDelta: step.delta,
    quantityBefore: before,
    quantityAfter: after,
    reservedAfter: reserved,
    unavailableAfter: 0,
    availableAfter: after - reserved,
    referenceType: REFERENCE_TYPE[step.type],
    referenceId: isOrder ? orderRef() : null,
    note: step.type === 'BULK_IMPORT_INIT' ? 'Initial stock from bulk import' : (step.note ?? null),
    idempotencyKey: `seed-${historySeq}`,
    createdAt: new Date(at).toISOString(),
  }
}

let history: InventoryHistoryEntry[] = items.slice(0, 12).flatMap((item, i) => {
  let level = 0
  return stepsFor(item.onHand).map((step, k) => {
    const entry = entryFor(item, step, level, Date.now() - (14 - k * 2) * 24 * HOUR - i * HOUR)
    level = entry.quantityAfter
    return entry
  })
})

// Giống BE: cùng idempotencyKey + cùng nội dung thì trả lại kết quả cũ, khác nội dung thì 409
const adjustments = new Map<string, { payload: string; result: InventoryStock }>()

async function actorNow() {
  try {
    const user = await currentUser()
    return { id: user.id, name: user.fullName }
  } catch {
    return SELLER
  }
}

export async function getInventory({ page = 1, limit = 20, search }: InventoryQuery = {}): Promise<Paginated<InventoryItem>> {
  await mockDelay()
  const q = search?.trim().toLowerCase()
  const filtered = items.filter((item) => !q || item.productName.toLowerCase().includes(q) || item.skuCode.toLowerCase().includes(q))
  return structuredClone(paginate(filtered, { page, limit }))
}

export async function getSummary(): Promise<InventorySummary> {
  await mockDelay()
  return summarizeStock(items)
}

async function adjust(
  type: 'RESTOCK' | 'MANUAL_DECREASE',
  { skuId, quantity, idempotencyKey, note }: RestockBody,
): Promise<InventoryStock> {
  await mockDelay()
  const payload = `${type}:${skuId}:${quantity}:${note?.trim() ?? ''}`
  const done = adjustments.get(idempotencyKey)
  if (done) {
    if (done.payload !== payload) throw new ApiError({ statusCode: 409, errorCode: 'IDEMPOTENCY_KEY_REUSED', message: 'Idempotency key was already used with another payload' })
    return done.result
  }
  const item = items.find((i) => i.skuId === skuId)
  if (!item) throw new ApiError({ statusCode: 404, errorCode: 'SELLER_SKU_NOT_FOUND', message: 'SKU was not found for this seller' })
  const delta = type === 'RESTOCK' ? quantity : -quantity
  if (item.available + delta < 0) {
    throw new ApiError({ statusCode: 409, errorCode: 'INSUFFICIENT_STOCK', message: 'Insufficient available inventory for manual decrease' })
  }
  const updated = { ...item, onHand: item.onHand + delta, available: item.available + delta }
  items = items.map((i) => (i.skuId === skuId ? updated : i))
  history = [...history, { ...entryFor(updated, { type, delta, note: note?.trim() || undefined }, item.onHand, Date.now(), await actorNow()), idempotencyKey }]
  const result = { skuId, onHand: updated.onHand, reserved: updated.reserved, available: updated.available }
  adjustments.set(idempotencyKey, { payload, result })
  return result
}

export const restock = (body: RestockBody) => adjust('RESTOCK', body)

export const decrease = (body: DecreaseStockBody) => adjust('MANUAL_DECREASE', body)

// Giống BE: lọc SKU / loại / khoảng thời gian, mới nhất trước; SKU không thuộc shop → 404
export async function getHistory({ page = 1, limit = 20, skuId, type, from, to }: InventoryHistoryQuery = {}): Promise<Paginated<InventoryHistoryEntry>> {
  await mockDelay()
  if (skuId && !items.some((item) => item.skuId === skuId)) {
    throw new ApiError({ statusCode: 404, errorCode: 'SELLER_SKU_NOT_FOUND', message: 'SKU was not found for this seller' })
  }
  const fromMs = from ? Date.parse(from) : -Infinity
  const toMs = to ? Date.parse(to) : Infinity
  const filtered = history
    .filter((entry) => (!skuId || entry.skuId === skuId) && (!type || entry.type === type))
    .filter((entry) => {
      const at = Date.parse(entry.createdAt)
      return at >= fromMs && at <= toMs
    })
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id))
  return structuredClone(paginate(filtered, { page, limit }))
}
