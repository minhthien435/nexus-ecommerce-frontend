import { beforeEach, describe, expect, it, vi } from 'vitest'

const user = { id: 'adm-1', roles: ['ADMIN'] }
vi.mock('./session', () => ({ currentUser: async () => user }))
vi.mock('./store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./store')>()
  return { ...actual, mockDelay: async () => {} }
})

const mock = await import('./adminFlashDeals.mock')
const { visibleProducts, toProductDetail } = await import('./catalogData')

beforeEach(() => {
  user.roles = ['ADMIN']
  mock.resetAdminFlashDealsMock()
})

describe('adminFlashDeals.mock (khớp BE-FD-03)', () => {
  it('chặn tài khoản không phải ADMIN với 403', async () => {
    user.roles = ['BUYER']
    await expect(mock.listAdminFlashDeals()).rejects.toMatchObject({ statusCode: 403, errorCode: 'FORBIDDEN' })
  })

  it('lọc theo trạng thái kể cả DRAFT và trả đúng bộ đếm summary', async () => {
    const all = await mock.listAdminFlashDeals({ status: 'ALL' })
    expect(all.items.length).toBeGreaterThanOrEqual(5)
    expect(all.summary.activeCount).toBe(1)
    expect(all.summary.scheduledCount).toBe(2)
    expect(all.summary.draftCount).toBe(1)
    expect(all.summary.endedCount).toBe(1)
    expect(all.summary.cancelledCount).toBe(1)

    const drafts = await mock.listAdminFlashDeals({ status: 'DRAFT' })
    expect(drafts.items).toHaveLength(1)
    expect(drafts.items[0].status).toBe('DRAFT')
  })

  it('tạo, sửa, thêm SKU, tạm dừng/xóa SKU và hủy khẩn cấp campaign', async () => {
    const startsAt = new Date(Date.now() + 60 * 60_000).toISOString()
    const endsAt = new Date(Date.now() + 180 * 60_000).toISOString()

    await expect(
      mock.createAdminFlashDeal({
        title: 'Invalid Past Sale',
        startsAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        endsAt,
      }),
    ).rejects.toMatchObject({ statusCode: 400, errorCode: 'INVALID_FLASH_DEAL_SCHEDULE' })

    const created = await mock.createAdminFlashDeal({
      title: 'Weekend Tech Drop',
      startsAt,
      endsAt,
      status: 'SCHEDULED',
    })
    expect(created.title).toBe('Weekend Tech Drop')
    expect(created.status).toBe('SCHEDULED')

    const updated = await mock.updateAdminFlashDeal(created.id, { title: 'Weekend Mega Drop' })
    expect(updated.title).toBe('Weekend Mega Drop')

    // Thêm SKU hợp lệ từ catalog
    const products = await visibleProducts()
    const targetProduct = products.find((p) => p.availableQuantity >= 5)!
    const detail = toProductDetail(targetProduct)
    const sku = detail.skus.find((s) => s.availableQuantity >= 3)!
    const regularPrice = sku.originalPrice && sku.originalPrice > sku.price ? sku.originalPrice : sku.price
    const flashPrice = Math.max(1_000, Math.round(regularPrice * 0.7))

    const added = await mock.addAdminFlashDealItem(created.id, {
      skuId: sku.id,
      flashPrice,
      quotaQty: Math.min(sku.availableQuantity, 5),
      maxPerBuyer: 2,
    })
    expect(added.flashPrice).toBe(flashPrice)
    expect(added.status).toBe('ACTIVE')

    // Tạm dừng SKU
    const paused = await mock.updateAdminFlashDealItem(created.id, added.id, { status: 'PAUSED' })
    expect(paused.status).toBe('PAUSED')

    // Xóa SKU chưa có lượt bán -> DELETED
    const removed = await mock.removeAdminFlashDealItem(created.id, added.id)
    expect(removed).toEqual({ id: added.id, campaignId: created.id, mode: 'DELETED' })

    // Đợt ACTIVE không cho sửa flashPrice -> FLASH_DEAL_PRICE_LOCKED
    const activeDetail = await mock.getAdminFlashDeal('fdc-midday')
    if (activeDetail.items[0]) {
      await expect(
        mock.updateAdminFlashDealItem('fdc-midday', activeDetail.items[0].id, { flashPrice: 50_000 }),
      ).rejects.toMatchObject({ statusCode: 409, errorCode: 'FLASH_DEAL_PRICE_LOCKED' })
    }

    // Hủy campaign
    const cancelled = await mock.cancelAdminFlashDeal(created.id)
    expect(cancelled.status).toBe('CANCELLED')
  })
})
