// Seller Hub: tồn kho theo SKU ở kho mặc định (FE-303), BE /fulfillment/seller/inventory (Khoa).
// 4 thẻ số liệu dùng API summary (BE fd748ad). Lịch sử kho + giảm kho thủ công: BE 032e993 (Duy, FE-INV-01).
import type {
  ApiEnvelope,
  DecreaseStockBody,
  InventoryHistoryEntry,
  InventoryHistoryQuery,
  InventoryItem,
  InventoryQuery,
  InventoryStock,
  InventorySummary,
  Paginated,
  RestockBody,
} from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawPage<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

interface RawStockRow {
  skuId: string
  skuCode: string
  attributes: Record<string, string> | null
  isActive: boolean
  productName: string
  totalQuantity: number
  reservedQuantity: number
  availableQuantity: number
}

interface RawRestock {
  skuId: string
  totalQuantity: number
  reservedQuantity: number
  availableQuantity: number
}

const toMeta = ({ total, page, limit }: RawPage<unknown>) => {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  return { page, limit, totalItems: total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 }
}

const toStock = (raw: RawRestock): InventoryStock => ({
  skuId: raw.skuId,
  onHand: Number(raw.totalQuantity),
  reserved: Number(raw.reservedQuantity),
  available: Number(raw.availableQuantity),
})

const toItem = (raw: RawStockRow): InventoryItem => ({
  skuId: raw.skuId,
  skuCode: raw.skuCode,
  productName: raw.productName,
  variant: Object.values(raw.attributes ?? {}).join(' / '),
  isActive: raw.isActive,
  onHand: Number(raw.totalQuantity),
  reserved: Number(raw.reservedQuantity),
  available: Number(raw.availableQuantity),
})

// GET /fulfillment/seller/inventory?page&limit&search → mỗi dòng 1 SKU (kể cả SKU chưa nhập hàng: số 0)
export async function getInventory({ page = 1, limit = 20, search }: InventoryQuery = {}): Promise<Paginated<InventoryItem>> {
  const { data }: ApiEnvelope<RawPage<RawStockRow>> = await http.get(ENDPOINTS.sellerInventory.list, {
    params: { page, limit, search: search || undefined },
  })
  return { items: data.items.map(toItem), meta: toMeta(data) }
}

// GET /fulfillment/seller/inventory/summary → { totalSkus, onHand, reserved, lowStock } của cả shop
export async function getSummary(): Promise<InventorySummary> {
  const { data } = await http.get<InventorySummary>(ENDPOINTS.sellerInventory.summary)
  return data
}

// POST /fulfillment/seller/inventory/adjust { skuId, quantity, idempotencyKey } → số tồn mới của SKU đó
export async function restock(body: RestockBody): Promise<InventoryStock> {
  const { data } = await http.post<RawRestock>(ENDPOINTS.sellerInventory.adjust, body)
  return toStock(data)
}

// POST /fulfillment/seller/inventory/adjust/decrease { skuId, quantity, idempotencyKey, note? } → số tồn mới.
// Giảm quá số đang bán được: 409 INSUFFICIENT_STOCK
export async function decrease(body: DecreaseStockBody): Promise<InventoryStock> {
  const { data } = await http.post<RawRestock>(ENDPOINTS.sellerInventory.decrease, body)
  return toStock(data)
}

// GET /fulfillment/seller/inventory/history?skuId&type&from&to&page&limit → mới nhất trước.
// BE trả phân trang phẳng { items, total, page, limit, totalPages } giống API danh sách tồn kho
export async function getHistory({ page = 1, limit = 20, skuId, type, from, to }: InventoryHistoryQuery = {}): Promise<Paginated<InventoryHistoryEntry>> {
  const { data }: ApiEnvelope<RawPage<InventoryHistoryEntry>> = await http.get(ENDPOINTS.sellerInventory.history, {
    params: { page, limit, skuId, type, from, to },
  })
  return { items: data.items, meta: toMeta(data) }
}
