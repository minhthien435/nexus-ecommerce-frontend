// Luồng seller tự đăng ký SKU → admin duyệt / từ chối trên mock (kế hoạch 23/11), khớp luật mục 4 của file kế hoạch BE
import { beforeEach, describe, expect, it, vi } from 'vitest'

const user = { id: 'usr-002', roles: ['SELLER'] }
vi.mock('./session', () => ({ currentUser: async () => user }))
vi.mock('./store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./store')>()
  return { ...actual, mockDelay: async () => {} }
})

const seller = await import('./sellerFlashDeal.mock')
const admin = await import('./adminFlashDeals.mock')
const { mockNotificationInbox } = await import('./notificationEvents')
const { shopOfSeller } = await import('./shopData')

const sent: { userId: string; type: string; content: string }[] = []
mockNotificationInbox.register((userId, input) => sent.push({ userId, type: input.type, content: input.content }))

const asSeller = () => Object.assign(user, { id: 'usr-002', roles: ['SELLER'] })
const asAdmin = () => Object.assign(user, { id: 'adm-1', roles: ['ADMIN'] })

beforeEach(() => {
  asSeller()
  admin.resetAdminFlashDealsMock()
  sent.length = 0
})

const EVENING = 'fdc-evening'
const NIGHT = 'fdc-night'
const MIDDAY = 'fdc-midday'

/** SKU đủ điều kiện đầu tiên + giá giảm đúng `off` % */
async function offerFor(campaignId: string, off: number, index = 0) {
  const { items } = await seller.listEligibleFlashDealSkus(campaignId, { limit: 50 })
  const sku = items[index]
  return { sku, body: { skuId: sku.skuId, flashPrice: Math.floor((sku.price * (100 - off)) / 100), quotaQty: Math.min(3, sku.availableQty), maxPerBuyer: 1 } }
}

describe('seller xem các đợt nhận đăng ký', () => {
  it('chỉ thấy đợt đã lên lịch / đang chạy có bật đăng ký, mỗi đợt có giai đoạn và lý do', async () => {
    const { items } = await seller.listSellerFlashDealCampaigns({ limit: 20 })
    const byId = Object.fromEntries(items.map((c) => [c.id, c]))
    expect(Object.keys(byId).sort()).toEqual([EVENING, MIDDAY, NIGHT])
    expect(byId[EVENING]).toMatchObject({ registrationState: 'OPEN', canRegister: true, minDiscountPercent: 10, maxItemsPerSeller: 3 })
    expect(byId[NIGHT]).toMatchObject({ registrationState: 'OPEN', canRegister: false, ineligibleReason: 'LOW_REPUTATION' })
    expect(byId[MIDDAY]).toMatchObject({ registrationState: 'CLOSED', canRegister: false, ineligibleReason: 'REGISTRATION_CLOSED' })
  })

  it('lọc theo giai đoạn', async () => {
    expect((await seller.listSellerFlashDealCampaigns({ state: 'CLOSED' })).items.map((c) => c.id)).toEqual([MIDDAY])
    expect((await seller.listSellerFlashDealCampaigns({ state: 'UPCOMING' })).items).toHaveLength(0)
  })

  it('chi tiết: đăng ký của mình gồm chờ duyệt, bị từ chối có lý do; đợt đang chạy có SKU đã duyệt và số đã bán', async () => {
    const evening = await seller.getSellerFlashDealCampaign(EVENING)
    expect(evening.registrations.map((r) => r.status).sort()).toEqual(['PENDING', 'REJECTED'])
    expect(evening.registrations.find((r) => r.status === 'REJECTED')?.rejectReason).toMatch(/at least 10% off/)
    expect(evening.myRegistrations).toEqual({ pending: 1, approved: 0, rejected: 1 })

    const midday = await seller.getSellerFlashDealCampaign(MIDDAY)
    expect(midday.registrations[0]).toMatchObject({ status: 'APPROVED', item: { soldQty: 3, status: 'ACTIVE' } })
  })

  it('đợt nháp / không tồn tại thì 404, tài khoản không phải seller thì 403', async () => {
    await expect(seller.getSellerFlashDealCampaign('fdc-weekend-draft')).rejects.toMatchObject({ statusCode: 404 })
    user.roles = ['BUYER']
    await expect(seller.listSellerFlashDealCampaigns()).rejects.toMatchObject({ statusCode: 403 })
  })
})

describe('seller đăng ký SKU', () => {
  it('SKU đủ điều kiện là của shop mình, không trùng sản phẩm đã đăng ký', async () => {
    const before = await seller.getSellerFlashDealCampaign(EVENING)
    const pendingProduct = before.registrations.find((r) => r.status === 'PENDING')!.productId
    const { items } = await seller.listEligibleFlashDealSkus(EVENING, { limit: 50 })
    expect(items.length).toBeGreaterThan(0)
    expect(items.some((s) => s.productId === pendingProduct)).toBe(false)
    expect(items.every((s) => s.availableQty > 0)).toBe(true)
  })

  it('đăng ký → chờ duyệt; trùng sản phẩm thì báo lỗi', async () => {
    const { sku, body } = await offerFor(EVENING, 20)
    const reg = await seller.createFlashDealRegistration(EVENING, body)
    expect(reg).toMatchObject({ status: 'PENDING', skuId: sku.skuId, regularPrice: sku.price, campaignTitle: 'Evening Tech Deals' })
    await expect(seller.createFlashDealRegistration(EVENING, body)).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_ITEM_DUPLICATE' })
  })

  it('giảm ít hơn mức của đợt, suất vượt kho, giới hạn mỗi người vượt trần', async () => {
    const { sku, body } = await offerFor(EVENING, 6)
    await expect(seller.createFlashDealRegistration(EVENING, body)).rejects.toMatchObject({ errorCode: 'INVALID_FLASH_DEAL_PRICE' })
    const ok = { ...body, flashPrice: Math.floor(sku.price * 0.8) }
    await expect(seller.createFlashDealRegistration(EVENING, { ...ok, quotaQty: sku.availableQty + 1 })).rejects.toMatchObject({
      errorCode: 'INSUFFICIENT_STOCK',
    })
    await expect(seller.createFlashDealRegistration(EVENING, { ...ok, maxPerBuyer: 11 })).rejects.toMatchObject({ statusCode: 400 })
    // Giá Flash dưới sàn 1.000₫ thì BE trả 400
    await expect(seller.createFlashDealRegistration(EVENING, { ...ok, flashPrice: 999 })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('đủ số SKU tối đa của đợt thì không đăng ký thêm được', async () => {
    // Đã có 1 chờ duyệt, tối đa 3
    await seller.createFlashDealRegistration(EVENING, (await offerFor(EVENING, 20)).body)
    await seller.createFlashDealRegistration(EVENING, (await offerFor(EVENING, 20)).body)
    const { body } = await offerFor(EVENING, 20)
    await expect(seller.createFlashDealRegistration(EVENING, body)).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_REGISTRATION_LIMIT' })
    expect((await seller.getSellerFlashDealCampaign(EVENING)).ineligibleReason).toBe('LIMIT_REACHED')
  })

  it('đợt cần uy tín cao hơn shop thì bị chặn; đợt đã hết hạn đăng ký thì báo đã đóng', async () => {
    const { body } = await offerFor(NIGHT, 20)
    await expect(seller.createFlashDealRegistration(NIGHT, body)).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_SELLER_NOT_ELIGIBLE' })
    await expect(seller.createFlashDealRegistration(MIDDAY, body)).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_REGISTRATION_CLOSED' })
  })

  it('sửa / rút khi còn chờ duyệt; đã duyệt thì không sửa được', async () => {
    const { registrations } = await seller.getSellerFlashDealCampaign(EVENING)
    const pending = registrations.find((r) => r.status === 'PENDING')!
    const lower = Math.floor(pending.regularPrice * 0.7)
    expect(await seller.updateFlashDealRegistration(pending.id, { flashPrice: lower })).toMatchObject({ flashPrice: lower, discountPercent: 30 })
    expect(await seller.withdrawFlashDealRegistration(pending.id)).toMatchObject({ status: 'WITHDRAWN' })

    const approved = (await seller.getSellerFlashDealCampaign(MIDDAY)).registrations[0]
    await expect(seller.updateFlashDealRegistration(approved.id, { quotaQty: 1 })).rejects.toMatchObject({
      errorCode: 'FLASH_DEAL_REGISTRATION_NOT_EDITABLE',
    })
    await expect(seller.withdrawFlashDealRegistration('fdr-404')).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_REGISTRATION_NOT_FOUND' })
  })
})

describe('admin duyệt đăng ký', () => {
  it('danh sách chờ duyệt có shop + điểm uy tín; duyệt thì SKU vào đợt và báo seller', async () => {
    const { body } = await offerFor(EVENING, 25)
    const mine = await seller.createFlashDealRegistration(EVENING, body)

    asAdmin()
    const row = (await admin.listAdminFlashDeals({ status: 'SCHEDULED' })).items.find((c) => c.id === EVENING)!
    const pending = await admin.listAdminFlashDealRegistrations(EVENING, { status: 'PENDING' })
    // Bộ đếm trên danh sách đợt khớp tab chờ duyệt; có cả đăng ký của shop khác
    expect(row.registrationCounts?.pending).toBe(pending.meta.totalItems)
    expect(new Set(pending.items.map((r) => r.seller.id)).size).toBeGreaterThan(1)
    expect(pending.items.find((r) => r.id === mine.id)?.seller).toMatchObject({ id: 'usr-002', reputationScore: shopOfSeller('usr-002')!.reputationScore })

    const approved = await admin.approveAdminFlashDealRegistration(EVENING, mine.id)
    expect(approved).toMatchObject({ status: 'APPROVED', item: { soldQty: 0, quotaQty: body.quotaQty } })
    const detail = await admin.getAdminFlashDeal(EVENING)
    expect(detail.items.find((i) => i.skuId === body.skuId)).toMatchObject({ flashPrice: body.flashPrice, status: 'ACTIVE' })
    expect(sent).toContainEqual(expect.objectContaining({ userId: 'usr-002', type: 'FLASH_DEAL_REGISTRATION_APPROVED' }))

    await expect(admin.approveAdminFlashDealRegistration(EVENING, mine.id)).rejects.toMatchObject({
      errorCode: 'FLASH_DEAL_REGISTRATION_NOT_EDITABLE',
    })
  })

  it('từ chối phải có lý do, seller nhận lý do', async () => {
    asAdmin()
    const [first] = (await admin.listAdminFlashDealRegistrations(EVENING, { status: 'PENDING' })).items
    await expect(admin.rejectAdminFlashDealRegistration(EVENING, first.id, 'no')).rejects.toMatchObject({ statusCode: 400 })
    const rejected = await admin.rejectAdminFlashDealRegistration(EVENING, first.id, '  Need at least 20% off  ')
    expect(rejected).toMatchObject({ status: 'REJECTED', rejectReason: 'Need at least 20% off' })
    expect(sent.at(-1)).toMatchObject({ userId: first.seller.id, type: 'FLASH_DEAL_REGISTRATION_REJECTED' })
    expect(sent.at(-1)?.content).toMatch(/Need at least 20% off/)
  })

  it('mời seller: chỉ shop đủ uy tín, bấm lại không gửi trùng', async () => {
    asAdmin()
    const first = await admin.inviteFlashDealSellers(EVENING)
    const invitations = sent.filter((n) => n.type === 'FLASH_DEAL_INVITATION')
    expect(invitations).toHaveLength(first.invited)
    expect(first.invited).toBeGreaterThan(0)
    await admin.inviteFlashDealSellers(EVENING)
    expect(sent.filter((n) => n.type === 'FLASH_DEAL_INVITATION')).toHaveLength(first.invited)
    await expect(admin.inviteFlashDealSellers(MIDDAY)).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_REGISTRATION_CLOSED' })
    await expect(admin.inviteFlashDealSellers('fdc-morning-ended')).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_REGISTRATION_CLOSED' })
  })

  it('huỷ đợt: báo seller có SKU đã duyệt, đăng ký còn chờ hết hiệu lực', async () => {
    asAdmin()
    await admin.cancelAdminFlashDeal(MIDDAY)
    expect(sent).toContainEqual(expect.objectContaining({ userId: 'usr-002', type: 'FLASH_DEAL_CAMPAIGN_CANCELLED' }))

    await admin.cancelAdminFlashDeal(EVENING)
    const evening = await admin.listAdminFlashDealRegistrations(EVENING, { status: 'EXPIRED' })
    expect(evening.items.length).toBeGreaterThan(0)
    expect(sent.some((n) => n.type === 'FLASH_DEAL_REGISTRATION_EXPIRED')).toBe(true)
  })

  it('tạo đợt có luật đăng ký: sai khung giờ thì 400, đúng thì seller thấy', async () => {
    asAdmin()
    const at = (m: number) => new Date(Date.now() + m * 60_000).toISOString()
    const base = { title: 'Seller Picks', startsAt: at(240), endsAt: at(360) }
    await expect(
      admin.createAdminFlashDeal({ ...base, registrationOpensAt: at(10), registrationClosesAt: at(300) }),
    ).rejects.toMatchObject({ errorCode: 'INVALID_FLASH_DEAL_REGISTRATION_WINDOW' })
    const created = await admin.createAdminFlashDeal({ ...base, registrationOpensAt: at(-1), registrationClosesAt: at(200), maxItemsPerSeller: 5 })
    expect(created).toMatchObject({ registrationClosesAt: expect.any(String), maxItemsPerSeller: 5 })

    // Đợt đang chạy thì không đổi luật
    await expect(admin.updateAdminFlashDeal(MIDDAY, { minReputation: 50 })).rejects.toMatchObject({ errorCode: 'FLASH_DEAL_NOT_EDITABLE' })
    // Tắt nhận đăng ký
    expect(await admin.updateAdminFlashDeal(created.id, { registrationOpensAt: null, registrationClosesAt: null })).toMatchObject({
      registrationOpensAt: null,
    })

    asSeller()
    expect((await seller.listSellerFlashDealCampaigns({ limit: 20 })).items.some((c) => c.id === created.id)).toBe(false)
  })
})
