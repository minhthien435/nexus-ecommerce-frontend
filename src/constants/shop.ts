// Hằng số của Seller Shop (kế hoạch "Seller Shop, Onboarding & Bulk Import").
import type { ShopTrustLevel } from '@/types'

/** Cấp uy tín của shop theo điểm 0–100 (kế hoạch §5, BR-02): từ cao xuống thấp, lấy cấp đầu tiên đủ điểm */
export const SHOP_TRUST_LEVELS: { key: ShopTrustLevel; label: string; minScore: number; badgeClass: string }[] = [
  { key: 'VIP', label: 'VIP Store', minScore: 90, badgeClass: 'bg-purple-100 text-purple-800' },
  { key: 'GOLD', label: 'Gold Store', minScore: 75, badgeClass: 'bg-amber-100 text-amber-800' },
  { key: 'SILVER', label: 'Silver Store', minScore: 50, badgeClass: 'bg-slate-200 text-slate-700' },
  { key: 'STANDARD', label: 'Standard Store', minScore: 0, badgeClass: 'bg-canvas text-muted' },
]

export const shopTrustLevelOf = (score: number): ShopTrustLevel =>
  (SHOP_TRUST_LEVELS.find((level) => score >= level.minScore) ?? SHOP_TRUST_LEVELS[SHOP_TRUST_LEVELS.length - 1]).key

/** Shop mới mở được 50 điểm (kế hoạch §2.2) */
export const NEW_SHOP_REPUTATION = 50

/** Nhập CSV: tối đa 5 MB mỗi file (kế hoạch §2.4) */
export const BULK_IMPORT_MAX_BYTES = 5 * 1024 * 1024

/** Cột của file CSV mẫu, đúng thứ tự BE đọc (kế hoạch §2.4.B) */
export const BULK_IMPORT_COLUMNS = [
  'name',
  'category_slug',
  'brand',
  'description',
  'sku_code',
  'price',
  'original_price',
  'stock',
  'weight_grams',
  'image_urls',
  'is_auction_eligible',
] as const

/** Cột bắt buộc (còn lại được để trống) */
export const BULK_IMPORT_REQUIRED = ['name', 'category_slug', 'sku_code', 'price', 'stock', 'weight_grams'] as const
