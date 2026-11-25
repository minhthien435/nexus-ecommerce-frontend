// Hằng số của Seller Hub (FE-302 sản phẩm, FE-303 tồn kho)
import type { InventoryLedgerType, SellerProductStatus } from '@/types'

export const SELLER_PRODUCT_STATUSES: { value: SellerProductStatus; label: string }[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'HIDDEN', label: 'Hidden' },
]

export const SELLER_PRODUCT_STATUS_LABEL: Record<SellerProductStatus, string> = {
  ACTIVE: 'Active',
  DRAFT: 'Draft',
  HIDDEN: 'Hidden',
}

/** BE nhận 1–5 ảnh mỗi sản phẩm, đúng 1 ảnh chính */
export const MAX_PRODUCT_IMAGES = 5

// Trần của ô số trong form biến thể (BE không giới hạn): chặn số nhập nhầm quá lớn
export const MAX_SKU_PRICE = 1_000_000_000
export const MAX_SKU_WEIGHT_GRAMS = 1_000_000
export const MAX_SKU_DIMENSION_CM = 1_000

/** Số đơn vị tối đa 1 lần nhập kho */
export const MAX_RESTOCK_QUANTITY = 100_000

/** Kế hoạch 26/10 STORY-SEL-02: khả dụng <= 5 thì cảnh báo (vàng), 0 thì đỏ. Cùng ngưỡng isLowStock của BE */
export const LOW_STOCK_THRESHOLD = 5

/**
 * Loại biến động trong lịch sử kho (BE InventoryLedgerType, FE-INV-01). Thứ tự = thứ tự trong ô lọc.
 * Nhãn dịch ở seller.json inventory.history.types.*; icon phải có trong icon_names của index.html.
 */
export const INVENTORY_LEDGER_TYPES = [
  { value: 'RESTOCK', icon: 'add' },
  { value: 'MANUAL_DECREASE', icon: 'remove' },
  { value: 'BULK_IMPORT_INIT', icon: 'upload_file' },
  { value: 'ORDER_DEDUCT', icon: 'sell' },
  { value: 'ORDER_CANCELLATION_RELEASE', icon: 'assignment_return' },
] as const satisfies readonly { value: InventoryLedgerType; icon: string }[]

/** Ghi chú điều chỉnh kho: BE tối đa 500 ký tự */
export const MAX_STOCK_NOTE_LENGTH = 500
