import { LOW_STOCK_THRESHOLD } from '@/constants/seller'
import type { InventoryItem, InventorySummary } from '@/types'

/** Cộng 4 thẻ số liệu tồn kho từ 1 trang SKU; total = tổng số SKU BE báo (có thể nhiều hơn số dòng đã tải) */
export function summarizeStock(items: InventoryItem[], total: number): InventorySummary {
  return {
    totalSkus: total,
    onHand: items.reduce((sum, item) => sum + item.onHand, 0),
    reserved: items.reduce((sum, item) => sum + item.reserved, 0),
    lowStock: items.filter((item) => item.available <= LOW_STOCK_THRESHOLD).length,
    partial: total > items.length,
  }
}
