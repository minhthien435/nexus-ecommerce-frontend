import { LOW_STOCK_THRESHOLD } from '@/constants/seller'
import type { InventoryItem, InventorySummary } from '@/types'

/** Cộng 4 thẻ số liệu từ danh sách SKU (bản mock; BE thật có API summary riêng) */
export function summarizeStock(items: InventoryItem[]): InventorySummary {
  return {
    totalSkus: items.length,
    onHand: items.reduce((sum, item) => sum + item.onHand, 0),
    reserved: items.reduce((sum, item) => sum + item.reserved, 0),
    lowStock: items.filter((item) => item.available <= LOW_STOCK_THRESHOLD).length,
  }
}
