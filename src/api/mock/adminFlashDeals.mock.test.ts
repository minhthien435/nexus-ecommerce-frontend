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

describe('adminFlashDeals.mock', () => {
  it('chặn tài khoản không phải ADMIN với 403', async () => {
    user.roles = ['BUYER']
    await expect(mock.listAdminFlashDeals()).rejects.toMatchObject({ statusCode: 403, errorCode: 'FORBIDDEN' })
  })

  it('lọc theo trạng thái và trả đúng bộ đếm summary', async () => {
    const all = await mock.listAdminFlashDeals({ status: 'ALL' })
    expect(all.items.length).toBeGreaterThanOrEqual(4)
    expect(all.summary.activeCount).toBe(1)
    expect(all.summary.scheduledCount).toBe(2)
    expect(all.summary.endedCount).toBe(1)
    expect(all.summary.cancelledCount).toBe(1)

    const active = await mock.listAdminFlashDeals({ status: 'ACTIVE' })
    expect(active.items).toHaveLength(1)
    expect(active.items[0].status).toBe('ACTIVE')
  })

  it('tạo, sửa, thêm SKU, tạm dừng SKU và hủy khẩn cấp campaign', async () => {
    const startsAt = new Date(Date.now() + 60 * 60_000).toISOString()
    const endsAt = new Date(Date.now() + 180 * 60_000).toISOString()

    // Giờ bắt đầu ở quá khứ bị chặn 400
    await expect(
      mock.createAdminFlashDeal({
        title: 'Invalid Past Sale',
        startsAt: new Date(Date.now() - 30 * 60_000).toISOString(),
        endsAt,
      }),
    ).rejects.toMatchObject({ statusCode: 400 })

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

    // Chi tiết campaign chứa item vừa thêm
    const campaignDetail = await mock.getAdminFlashDeal(created.id)
    expect(campaignDetail.items).toHaveLength(1)

    // Hủy campaign có lý do
    const cancelled = await mock.cancelAdminFlashDeal(created.id, 'Pricing review needed')
    expect(cancelled.status).toBe('CANCELLED')
    expect(cancelled.cancelReason).toBe('Pricing review needed')
  })
})
