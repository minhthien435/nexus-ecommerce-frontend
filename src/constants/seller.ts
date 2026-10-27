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

/** Kế hoạch 26/10 STORY-SEL-02: khả dụng <= 5 thì cảnh báo (vàng), 0 thì đỏ */
export const LOW_STOCK_THRESHOLD = 5

export const INVENTORY_LEDGER_LABEL: Record<InventoryLedgerType, string> = {
  RESTOCK: 'Restock',
  RESERVE: 'Reserved for order',
  RELEASE: 'Released',
  SALE: 'Sold',
  ADJUST: 'Stock count',
}
