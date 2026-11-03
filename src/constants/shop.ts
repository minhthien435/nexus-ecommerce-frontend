// Hằng số của Seller Shop (kế hoạch "Seller Shop, Onboarding & Bulk Import").
import type { ShopTrustLevel } from '@/types'

/** Cấp uy tín của shop theo điểm 0–100, cùng ngưỡng BE (public-shop.service.ts): từ cao xuống thấp, lấy cấp đầu tiên đủ điểm */
export const SHOP_TRUST_LEVELS: { key: ShopTrustLevel; label: string; minScore: number; badgeClass: string }[] = [
  { key: 'VIP', label: 'VIP Store', minScore: 90, badgeClass: 'bg-purple-100 text-purple-800' },
  { key: 'GOLD', label: 'Gold Store', minScore: 75, badgeClass: 'bg-amber-100 text-amber-800' },
  { key: 'SILVER', label: 'Silver Store', minScore: 50, badgeClass: 'bg-slate-200 text-slate-700' },
  { key: 'STANDARD', label: 'Standard Store', minScore: 0, badgeClass: 'bg-canvas text-muted' },
]

export const shopTrustLevelOf = (score: number): ShopTrustLevel =>
  (SHOP_TRUST_LEVELS.find((level) => score >= level.minScore) ?? SHOP_TRUST_LEVELS[SHOP_TRUST_LEVELS.length - 1]).key

/**
 * Ảnh bìa hiện khi shop chưa có bannerUrl hoặc link ảnh hỏng (góp ý mentor). Chỉ để hiển thị:
 * không gửi lên BE, không gán vào dữ liệu shop.
 */
export const DEFAULT_SHOP_BANNER = '/shop-default-banner.svg'

/** Shop mới mở được 50 điểm (kế hoạch §2.2) */
export const NEW_SHOP_REPUTATION = 50

/** Nhập CSV: tối đa 5 MB mỗi file (BE seller-product.controller.ts) */
export const BULK_IMPORT_MAX_BYTES = 5 * 1024 * 1024

/**
 * Dòng tiêu đề của file CSV, đúng BULK_IMPORT_HEADERS của BE (seller-bulk-import.service.ts).
 * BE bắt file có ĐỦ 14 cột, ĐÚNG tên và ĐÚNG thứ tự này, sai là từ chối cả file.
 */
export const BULK_IMPORT_COLUMNS = [
  'name',
  'description',
  'category_id',
  'brand',
  'sku_code',
  'price',
  'original_price',
  'stock',
  'weight_grams',
  'length_cm',
  'width_cm',
  'height_cm',
  'image_urls',
  'is_auction_eligible',
] as const

/** Cột phải có giá trị ở mọi dòng (description, brand, original_price được để trống) */
export const BULK_IMPORT_REQUIRED = [
  'name',
  'category_id',
  'sku_code',
  'price',
  'stock',
  'weight_grams',
  'length_cm',
  'width_cm',
  'height_cm',
  'image_urls',
  'is_auction_eligible',
] as const
