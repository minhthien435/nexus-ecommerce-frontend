// Mock Flash Deal phải giữ đúng dạng và luật như contract BE, vì Home, /flash-deals và chi tiết sản phẩm dựa vào nó
import { describe, expect, it, vi } from 'vitest'

vi.mock('./store', async (importOriginal) => ({ ...(await importOriginal<typeof import('./store')>()), mockDelay: async () => {} }))

const { getActiveFlashDeals, getFlashDealCampaigns } = await import('./flashDeal.mock')
const { toProductDetail, visibleProducts } = await import('./catalogData')

describe('flashDeal.mock', () => {
  it('đợt đang chạy: có deal, endTime và campaign; limit tối đa 24', async () => {
    const page = await getActiveFlashDeals({ limit: 100 })
    expect(page.items.length).toBeGreaterThan(0)
    expect(page.meta.limit).toBe(24)
    expect(page.campaign?.status).toBe('ACTIVE')
    expect(page.endTime).toBe(page.campaign?.endsAt)
  })

  it('mỗi deal: giá Flash thấp hơn giá gốc, % đã bán 0..100, có SKU và giới hạn mỗi người', async () => {
    const { items } = await getActiveFlashDeals({ limit: 24 })
    for (const deal of items) {
      expect(deal.originalPrice).toBeGreaterThan(deal.price)
      expect(deal.dealSoldPercent).toBeGreaterThanOrEqual(0)
      expect(deal.dealSoldPercent).toBeLessThanOrEqual(100)
      expect(deal.defaultSkuId).toBeTruthy()
      expect(deal.maxPerBuyer).toBe(2)
    }
  })

  it('giá trên thẻ deal khớp khung Flash ở chi tiết sản phẩm', async () => {
    const { items } = await getActiveFlashDeals({ limit: 24 })
    const products = await visibleProducts()
    for (const deal of items) {
      const detail = toProductDetail(products.find((p) => p.id === deal.id)!)
      const sku = detail.skus.find((s) => s.id === deal.defaultSkuId)
      expect(sku?.activeFlashDeal?.flashPrice).toBe(deal.price)
      expect(sku?.activeFlashDeal?.flashDealItemId).toBe(deal.flashDealItemId)
    }
  })

  it('sản phẩm không phải deal thì SKU không có Flash Deal', async () => {
    const plain = (await visibleProducts()).find((p) => !p.isDeal)!
    expect(toProductDetail(plain).skus.every((s) => !s.activeFlashDeal)).toBe(true)
  })

  it('khung giờ: đợt đang chạy + sắp diễn ra trong 24h, theo thứ tự giờ', async () => {
    const campaigns = await getFlashDealCampaigns()
    expect(campaigns.length).toBeGreaterThanOrEqual(2)
    const starts = campaigns.map((c) => Date.parse(c.startsAt))
    expect(starts).toEqual([...starts].sort((a, b) => a - b))
    expect(starts.every((s) => s < Date.now() + 24 * 3_600_000)).toBe(true)
  })

  it('campaignId: đợt đang chạy thì có deal, đợt sắp diễn ra thì rỗng (như BE)', async () => {
    const [live, upcoming] = await getFlashDealCampaigns()
    expect((await getActiveFlashDeals({ campaignId: live.id })).items.length).toBeGreaterThan(0)
    const next = await getActiveFlashDeals({ campaignId: upcoming.id })
    expect(next).toMatchObject({ items: [], endTime: null, campaign: null })
  })

  it('phân trang', async () => {
    const all = await getActiveFlashDeals({ limit: 24 })
    const page2 = await getActiveFlashDeals({ page: 2, limit: 2 })
    expect(page2.meta).toMatchObject({ page: 2, limit: 2, totalItems: all.meta.totalItems, hasPrevPage: true })
    expect(page2.items).toEqual(all.items.slice(2, 4))
  })
})
