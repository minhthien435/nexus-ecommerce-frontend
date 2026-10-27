// Seller Hub: tồn kho theo SKU và kho (FE-303). BE CHƯA CÓ (Khoa, kế hoạch Admin/Seller/Support 26/10 mục 3.2).
// Dạng dữ liệu dưới đây là FE đề xuất; BE trả khác thì chỉ sửa các hàm to... trong file này.
// Khi chạy dev mà BE chưa có route, api/index.ts tự dùng bản mock (nhãn "Sample data").
import type { ApiEnvelope, InventoryItem, InventoryLedgerEntry, InventoryPage, InventoryQuery, InventorySummary, PageParams, Paginated, RestockBody } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawPage<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

const toMeta = ({ total, page, limit }: RawPage<unknown>) => {
  const totalPages = Math.max(1, Math.ceil(total / limit))
  return { page, limit, totalItems: total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 }
}

// GET /fulfillment/seller/inventory?page&limit&search&stock=LOW|OUT → mỗi dòng 1 SKU ở 1 kho, kèm số tổng cho 4 thẻ
export async function getInventory({ page = 1, limit = 20, search, stock }: InventoryQuery = {}): Promise<InventoryPage> {
  const { data }: ApiEnvelope<RawPage<InventoryItem> & { summary: InventorySummary }> = await http.get(ENDPOINTS.sellerInventory.list, {
    params: { page, limit, search: search || undefined, stock },
  })
  return { items: data.items, meta: toMeta(data), summary: data.summary }
}

// GET /fulfillment/seller/inventory/ledger?page&limit → sổ nhập / xuất, mới nhất trước
export async function getLedger({ page = 1, limit = 20 }: PageParams = {}): Promise<Paginated<InventoryLedgerEntry>> {
  const { data }: ApiEnvelope<RawPage<InventoryLedgerEntry>> = await http.get(ENDPOINTS.sellerInventory.ledger, { params: { page, limit } })
  return { items: data.items, meta: toMeta(data) }
}

// POST /fulfillment/seller/inventory/adjust { skuId, quantity, type: 'RESTOCK', note } → dòng tồn kho sau khi nhập
export async function restock(body: RestockBody): Promise<InventoryItem> {
  const { data } = await http.post<InventoryItem>(ENDPOINTS.sellerInventory.adjust, { ...body, type: 'RESTOCK' })
  return data
}
