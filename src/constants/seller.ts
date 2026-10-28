// Hằng số của Seller Hub (FE-302 sản phẩm, FE-303 tồn kho)
import type { SellerProductStatus } from '@/types'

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

/** Số SKU tối đa 1 lần gọi danh sách tồn kho (BE giới hạn limit <= 100), dùng để cộng 4 thẻ số liệu */
export const INVENTORY_SUMMARY_LIMIT = 100
