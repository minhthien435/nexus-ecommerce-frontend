// Seller Hub: tồn kho theo SKU ở kho mặc định (FE-303), BE /fulfillment/seller/inventory (Khoa).
// 4 thẻ số liệu dùng API summary (BE fd748ad). BE chưa có lịch sử nhập / xuất: tab lịch sử ghi "Coming soon".
import type { ApiEnvelope, InventoryItem, InventoryQuery, InventoryStock, InventorySummary, Paginated, RestockBody } from '@/types'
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
  return { skuId: data.skuId, onHand: Number(data.totalQuantity), reserved: Number(data.reservedQuantity), available: Number(data.availableQuantity) }
}
