// Dữ liệu Flash Deal dùng chung cho mock (danh sách deal, khung giờ, chi tiết sản phẩm) để giá / suất ở mọi nơi khớp nhau.
// Không import catalogData (catalogData import file này), tránh vòng lặp import.
import type { FlashDealCampaign, Product, ProductSku, SkuFlashDeal } from '@/types'

// Mốc giờ tính từ lúc mở trang để đồng hồ đếm ngược luôn chạy khi demo
const DEMO_START = Date.now()
const at = (minutes: number) => new Date(DEMO_START + minutes * 60_000).toISOString()

/** Đợt đang chạy (kết thúc sau 2h15) + 2 đợt sắp diễn ra trong 24h tới */
export const MOCK_CAMPAIGNS: FlashDealCampaign[] = [
  { id: 'fdc-midday', title: 'Midday Flash Sale', slug: 'midday-flash-sale', status: 'ACTIVE', startsAt: at(-45), endsAt: at(135) },
  { id: 'fdc-evening', title: 'Evening Tech Deals', slug: 'evening-tech-deals', status: 'SCHEDULED', startsAt: at(195), endsAt: at(315) },
  { id: 'fdc-night', title: 'Night Owl Deals', slug: 'night-owl-deals', status: 'SCHEDULED', startsAt: at(480), endsAt: at(600) },
]

export const MOCK_LIVE_CAMPAIGN = MOCK_CAMPAIGNS[0]
export const MOCK_MAX_PER_BUYER = 2

/** SKU được giảm của 1 sản phẩm deal: SKU rẻ nhất còn hàng (giống nút Add to cart trên thẻ) */
export const dealSkuOf = (skus: ProductSku[]) =>
  [...skus].sort((a, b) => a.price - b.price).find((s) => s.availableQuantity > 0) ?? skus.at(0)

/** Tổng suất suy ra từ số còn lại và % đã bán của seed */
export function mockQuota(product: Pick<Product, 'dealSoldPercent'>, remaining: number) {
  const sold = Math.min(99, Math.max(0, product.dealSoldPercent ?? 0))
  return Math.max(remaining, Math.round(remaining / (1 - sold / 100)))
}

/** activeFlashDeal cho SKU deal của sản phẩm deal; sản phẩm / SKU khác thì null */
export function mockSkuFlashDeal(product: Product, sku: ProductSku, dealSku: ProductSku | undefined): SkuFlashDeal | null {
  if (!product.isDeal || !dealSku || sku.id !== dealSku.id) return null
  const originalPrice = sku.originalPrice ?? product.originalPrice
  if (!originalPrice || originalPrice <= sku.price) return null
  const remainingQuota = Math.max(0, sku.availableQuantity)
  const quota = mockQuota(product, remainingQuota)
  return {
    flashDealItemId: `fdi-${product.id}`,
    campaignId: MOCK_LIVE_CAMPAIGN.id,
    flashPrice: sku.price,
    originalPrice,
    remainingQuota,
    soldPercent: quota > 0 ? Math.round(((quota - remainingQuota) / quota) * 100) : 0,
    maxPerBuyer: MOCK_MAX_PER_BUYER,
    endsAt: MOCK_LIVE_CAMPAIGN.endsAt,
  }
}
