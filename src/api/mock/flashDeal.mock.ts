// Flash Deal, bản mock (cùng dạng flashDeal.api.ts). Deal = sản phẩm có isDeal trong seed, thuộc đợt đang chạy.
import type { FlashDealCampaign, FlashDealItem, FlashDealQuery, FlashDeals } from '@/types'
import { toProductDetail, visibleProducts } from './catalogData'
import { MOCK_CAMPAIGNS, MOCK_LIVE_CAMPAIGN, dealSkuOf } from './flashDealData'
import { mockDelay } from './store'

async function liveDealItems(categoryId?: string): Promise<FlashDealItem[]> {
  const products = (await visibleProducts()).filter((p) => p.isDeal && (!categoryId || p.categoryId === categoryId))
  return products
    .map((product): FlashDealItem | null => {
      const detail = toProductDetail(product)
      const sku = dealSkuOf(detail.skus)
      const deal = sku?.activeFlashDeal
      if (!sku || !deal) return null
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        imageUrl: product.imageUrl,
        currency: product.currency,
        price: deal.flashPrice,
        originalPrice: deal.originalPrice,
        discountPercent: Math.round((1 - deal.flashPrice / deal.originalPrice) * 100),
        availableQuantity: Math.min(deal.remainingQuota, sku.availableQuantity),
        dealSoldPercent: deal.soldPercent,
        isDeal: true,
        defaultSkuId: sku.id,
        flashDealItemId: deal.flashDealItemId,
        maxPerBuyer: deal.maxPerBuyer,
      }
    })
    .filter((item): item is FlashDealItem => item !== null)
    .sort((a, b) => b.discountPercent - a.discountPercent)
}

export async function getActiveFlashDeals({ page = 1, limit = 4, categoryId, campaignId }: FlashDealQuery = {}): Promise<FlashDeals> {
  await mockDelay()
  // Như BE: chỉ đợt đang chạy có deal; campaignId của đợt khác (chưa mở / đã hết) thì rỗng
  const live = Date.parse(MOCK_LIVE_CAMPAIGN.endsAt) > Date.now() && (!campaignId || campaignId === MOCK_LIVE_CAMPAIGN.id)
  // Như BE: limit tối đa 24; không có đợt nào đang chạy thì items rỗng, endTime / campaign null, totalPages 1
  const size = Math.min(24, Math.max(1, limit))
  const items = live ? await liveDealItems(categoryId) : []
  const totalPages = Math.max(1, Math.ceil(items.length / size))
  const safePage = Math.max(1, page)
  return {
    items: items.slice((safePage - 1) * size, safePage * size),
    meta: {
      page: safePage,
      limit: size,
      totalItems: items.length,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
    },
    endTime: live ? MOCK_LIVE_CAMPAIGN.endsAt : null,
    campaign: live ? MOCK_LIVE_CAMPAIGN : null,
  }
}

export async function getFlashDealCampaigns(): Promise<FlashDealCampaign[]> {
  await mockDelay()
  const now = Date.now()
  // Như BE: đợt đang chạy + sắp diễn ra trong 24h; đợt đã hết giờ không trả
  return MOCK_CAMPAIGNS.filter((c) => Date.parse(c.endsAt) > now && Date.parse(c.startsAt) < now + 24 * 3_600_000).map((c) => ({ ...c }))
}
