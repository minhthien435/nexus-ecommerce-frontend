import { describe, expect, it } from 'vitest'
import type { CartItemFlashDeal, FlashDealCampaign, SkuFlashDeal } from '@/types'
import {
  buildExpectedFlashDeals,
  campaignPhase,
  campaignTimeLabel,
  cartFlashDealIncreaseMax,
  cartFlashDealMockWarning,
  cartFlashDealWarningI18n,
  cartFlashDealWarningText,
  dealSoldPercent,
  dealStockLabel,
  flashDealQuantityCap,
  flashDiscountPercent,
  isFlashDealLive,
  pickCampaign,
  splitClock,
  toCartItemFlashDeal,
  toFlashDealPage,
  toSkuFlashDeal,
  type RawFlashDealPage,
} from './flashDeal'

const NOW = Date.parse('2026-11-19T12:00:00Z')
const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString()

const deal = (patch: Partial<SkuFlashDeal> = {}): SkuFlashDeal => ({
  flashDealItemId: 'fdi-1',
  campaignId: 'fdc-1',
  flashPrice: 3_250_000,
  originalPrice: 5_000_000,
  remainingQuota: 4,
  soldPercent: 90,
  maxPerBuyer: 2,
  endsAt: iso(30),
  ...patch,
})

const campaign = (patch: Partial<FlashDealCampaign> = {}): FlashDealCampaign => ({
  id: 'fdc-1',
  title: 'Midday Flash Sale',
  slug: 'midday',
  status: 'ACTIVE',
  startsAt: iso(-30),
  endsAt: iso(90),
  ...patch,
})

describe('toFlashDealPage (response BE → type FE)', () => {
  const raw: RawFlashDealPage = {
    items: [
      {
        id: 'p1',
        slug: 'keychron-q1',
        name: 'Keychron Q1',
        imageUrl: 'https://img/1.jpg',
        currency: 'VND',
        price: '3250000.00',
        originalPrice: '5000000.00',
        discountPercent: '35',
        availableQuantity: '4',
        dealSoldPercent: '104',
        isDeal: true,
        defaultSkuId: 'sku-1',
        flashDealItemId: 'fdi-1',
        maxPerBuyer: '2',
      },
    ],
    endTime: iso(30),
    campaign: campaign(),
    page: 2,
    limit: 4,
    total: 9,
    totalPages: 3,
  }

  it('đổi số dạng chuỗi của Postgres sang number, kẹp % đã bán trong 0..100', () => {
    const [item] = toFlashDealPage(raw).items
    expect(item).toMatchObject({ price: 3_250_000, originalPrice: 5_000_000, discountPercent: 35, availableQuantity: 4, dealSoldPercent: 100, maxPerBuyer: 2 })
  })

  it('đổi phân trang của BE sang meta', () => {
    expect(toFlashDealPage(raw).meta).toEqual({ page: 2, limit: 4, totalItems: 9, totalPages: 3, hasNextPage: true, hasPrevPage: true })
  })

  it('không có đợt nào đang chạy: items rỗng, endTime và campaign null', () => {
    const empty = toFlashDealPage({ ...raw, items: [], endTime: null, campaign: null, page: 1, total: 0, totalPages: 1 })
    expect(empty).toMatchObject({ items: [], endTime: null, campaign: null })
    expect(empty.meta.hasNextPage).toBe(false)
  })

  it('giá gốc null giữ null', () => {
    expect(toFlashDealPage({ ...raw, items: [{ ...raw.items[0], originalPrice: null }] }).items[0].originalPrice).toBeNull()
  })
})

describe('toSkuFlashDeal', () => {
  it('SKU không trong đợt nào thì null', () => {
    expect(toSkuFlashDeal(null)).toBeNull()
    expect(toSkuFlashDeal(undefined)).toBeNull()
  })

  it('đổi số, suất âm coi như 0', () => {
    const result = toSkuFlashDeal({ ...deal(), flashPrice: '3250000', originalPrice: '5000000', remainingQuota: '-1', soldPercent: '90.4', maxPerBuyer: '2' })
    expect(result).toMatchObject({ flashPrice: 3_250_000, originalPrice: 5_000_000, remainingQuota: 0, soldPercent: 90, maxPerBuyer: 2 })
  })
})

describe('isFlashDealLive', () => {
  it('còn giờ và còn suất thì áp giá Flash', () => {
    expect(isFlashDealLive(deal(), NOW)).toBe(true)
  })

  it('hết giờ, hết suất hoặc không có deal thì quay về giá thường', () => {
    expect(isFlashDealLive(deal({ endsAt: iso(-1) }), NOW)).toBe(false)
    expect(isFlashDealLive(deal({ remainingQuota: 0 }), NOW)).toBe(false)
    expect(isFlashDealLive(null, NOW)).toBe(false)
  })
})

describe('flashDealQuantityCap (số lượng chọn được)', () => {
  it('có Flash Deal: nhỏ nhất của tồn kho, giới hạn mỗi người, suất còn lại', () => {
    expect(flashDealQuantityCap(50, deal({ maxPerBuyer: 2, remainingQuota: 10 }))).toBe(2)
    expect(flashDealQuantityCap(50, deal({ maxPerBuyer: 5, remainingQuota: 3 }))).toBe(3)
    expect(flashDealQuantityCap(1, deal({ maxPerBuyer: 5, remainingQuota: 3 }))).toBe(1)
  })

  it('không có Flash Deal thì theo tồn kho, không âm', () => {
    expect(flashDealQuantityCap(7, null)).toBe(7)
    expect(flashDealQuantityCap(-3, null)).toBe(0)
  })
})

describe('flashDiscountPercent', () => {
  it('làm tròn % giảm, không có giá gốc hoặc giá gốc thấp hơn thì 0', () => {
    expect(flashDiscountPercent(3_250_000, 5_000_000)).toBe(35)
    expect(flashDiscountPercent(100, null)).toBe(0)
    expect(flashDiscountPercent(100, 90)).toBe(0)
  })
})

describe('campaignPhase / pickCampaign', () => {
  it('sắp diễn ra / đang chạy / đã kết thúc theo giờ', () => {
    expect(campaignPhase(campaign({ startsAt: iso(10), endsAt: iso(70) }), NOW)).toBe('UPCOMING')
    expect(campaignPhase(campaign(), NOW)).toBe('LIVE')
    expect(campaignPhase(campaign({ startsAt: iso(-90), endsAt: iso(-1) }), NOW)).toBe('ENDED')
  })

  it('đợt bị hủy hoặc đã đóng coi như kết thúc dù còn giờ', () => {
    expect(campaignPhase(campaign({ status: 'CANCELLED' }), NOW)).toBe('ENDED')
    expect(campaignPhase(campaign({ status: 'ENDED' }), NOW)).toBe('ENDED')
  })

  it('chọn tab: theo slug trên URL, không có thì đợt đang chạy, không nữa thì đợt đầu', () => {
    const live = campaign()
    const next = campaign({ id: 'fdc-2', slug: 'evening', status: 'SCHEDULED', startsAt: iso(120), endsAt: iso(240) })
    expect(pickCampaign([next, live], 'evening', NOW)).toBe(next)
    expect(pickCampaign([next, live], null, NOW)).toBe(live)
    expect(pickCampaign([next], 'khong-co', NOW)).toBe(next)
    expect(pickCampaign([], null, NOW)).toBeNull()
  })

  it('giờ bắt đầu dạng 24h cho tab', () => {
    expect(campaignTimeLabel({ startsAt: '2026-11-19T14:05:00Z' })).toBe('14:05')
  })
})

describe('splitClock / dealStockLabel', () => {
  it('tách giờ / phút / giây, giờ có thể quá 24', () => {
    expect(splitClock(3725)).toEqual([1, 2, 5])
    expect(splitClock(90_061)).toEqual([25, 1, 1])
    expect(splitClock(-5)).toEqual([0, 0, 0])
  })

  it('dòng số còn lại', () => {
    expect(dealStockLabel(0)).toBe('Sold out')
    expect(dealStockLabel(4)).toBe('Only 4 left')
    expect(dealStockLabel(25)).toBe('25 left')
  })
})

describe('dealSoldPercent / cart Flash Deal helpers (FE-FD-02)', () => {
  const cartDeal = (patch: Partial<CartItemFlashDeal> = {}): CartItemFlashDeal => ({
    itemId: 'fdi-1',
    flashPrice: 3_250_000,
    regularPrice: 5_000_000,
    remainingQuota: 4,
    maxPerBuyer: 2,
    endsAt: iso(30),
    ...patch,
  })

  it('tính % đã bán an toàn trong 0..100', () => {
    expect(dealSoldPercent(0, 10)).toBe(0)
    expect(dealSoldPercent(3, 10)).toBe(30)
    expect(dealSoldPercent(12, 10)).toBe(100)
    expect(dealSoldPercent(5, 0)).toBe(0)
    expect(dealSoldPercent(-2, 10)).toBe(0)
  })

  it('toCartItemFlashDeal ép số từ BE và trả null khi thiếu', () => {
    expect(toCartItemFlashDeal(null)).toBeNull()
    expect(
      toCartItemFlashDeal({
        itemId: 'fdi-1',
        flashPrice: '3250000',
        regularPrice: '5000000',
        remainingQuota: '-3',
        maxPerBuyer: '2',
        endsAt: iso(30),
      }),
    ).toEqual(cartDeal({ remainingQuota: 0 }))
  })

  it('cartFlashDealIncreaseMax giới hạn theo min(maxPerBuyer, remainingQuota) khi deal còn chạy', () => {
    expect(cartFlashDealIncreaseMax(null, NOW)).toBeNull()
    expect(cartFlashDealIncreaseMax(cartDeal({ endsAt: iso(-1) }), NOW)).toBeNull()
    expect(cartFlashDealIncreaseMax(cartDeal({ maxPerBuyer: 2, remainingQuota: 5 }), NOW)).toBe(2)
    expect(cartFlashDealIncreaseMax(cartDeal({ maxPerBuyer: 5, remainingQuota: 1 }), NOW)).toBe(1)
  })

  it('cartFlashDealMockWarning báo đúng khi hết giờ, hết suất hoặc vượt giới hạn', () => {
    expect(cartFlashDealMockWarning(1, null, NOW)).toBeNull()
    expect(cartFlashDealMockWarning(2, cartDeal(), NOW)).toBeNull()
    expect(cartFlashDealMockWarning(1, cartDeal({ endsAt: iso(-1) }), NOW)).toContain('ended')
    expect(cartFlashDealMockWarning(1, cartDeal({ remainingQuota: 0 }), NOW)).toContain('sold out')
    expect(cartFlashDealMockWarning(3, cartDeal({ maxPerBuyer: 2, remainingQuota: 5 }), NOW)).toContain('Limit 2 per buyer')
    expect(cartFlashDealMockWarning(3, cartDeal({ maxPerBuyer: 5, remainingQuota: 2 }), NOW)).toContain('Only 2 Flash Deal')
  })

  it('cartFlashDealWarningText ánh xạ flashDealWarningCode từ BE và bỏ qua cảnh báo tồn kho thường', () => {
    expect(cartFlashDealWarningText(null, 'Hết hàng tại kho mặc định')).toBeNull()
    expect(cartFlashDealWarningText('FLASH_DEAL_LIMIT_EXCEEDED', 'raw')).toContain('per-buyer limit')
    expect(cartFlashDealWarningText('FLASH_DEAL_SOLD_OUT', 'raw')).toContain('sold out')
    expect(cartFlashDealWarningText('FLASH_DEAL_NEW_CODE', 'Custom BE note')).toBe('Custom BE note')
    expect(cartFlashDealWarningText('FLASH_DEAL_NEW_CODE', null)).toBe('Flash Deal is unavailable; regular pricing applies.')
  })

  it('cartFlashDealWarningI18n trả đúng key dịch cho cả mã BE lẫn cảnh báo mock', () => {
    expect(cartFlashDealWarningI18n({ quantity: 1, flashDeal: null, flashDealWarning: null }, NOW)).toBeNull()
    expect(
      cartFlashDealWarningI18n({
        quantity: 3,
        flashDeal: cartDeal(),
        flashDealWarningCode: 'FLASH_DEAL_LIMIT_EXCEEDED',
        flashDealWarning: 'raw',
      }, NOW),
    ).toEqual({ key: 'warnings.FLASH_DEAL_LIMIT_EXCEEDED' })
    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: null,
        flashDealWarningCode: 'UNKNOWN_CODE',
        flashDealWarning: 'Custom warning',
      }, NOW),
    ).toBeNull()
    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: null,
        flashDealWarningCode: 'UNKNOWN_CODE',
        flashDealWarning: null,
      }, NOW),
    ).toEqual({ key: 'warnings.FLASH_DEAL_UNAVAILABLE' })

    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: cartDeal({ endsAt: iso(-1) }),
        flashDealWarning: 'ended',
      }, NOW),
    ).toEqual({ key: 'warnings.mockEnded' })
    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: cartDeal({ remainingQuota: 0 }),
        flashDealWarning: 'sold out',
      }, NOW),
    ).toEqual({ key: 'warnings.mockSoldOut' })
    expect(
      cartFlashDealWarningI18n({
        quantity: 3,
        flashDeal: cartDeal({ maxPerBuyer: 2, remainingQuota: 5 }),
        flashDealWarning: 'Limit 2 per buyer',
      }, NOW),
    ).toEqual({ key: 'warnings.mockLimitPerBuyer', params: { max: 2 } })
    expect(
      cartFlashDealWarningI18n({
        quantity: 3,
        flashDeal: cartDeal({ maxPerBuyer: 5, remainingQuota: 2 }),
        flashDealWarning: 'Only 2 Flash Deal unit(s) remain.',
      }, NOW),
    ).toEqual({ key: 'warnings.mockRemainingQuota', params: { count: 2 } })
    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: null,
        flashDealWarning: 'Flash Deal quota has sold out; regular pricing applies.',
      }, NOW),
    ).toEqual({ key: 'warnings.FLASH_DEAL_SOLD_OUT' })
    expect(
      cartFlashDealWarningI18n({
        quantity: 1,
        flashDeal: cartDeal(),
        flashDealWarning: 'Some custom seller warning',
      }, NOW),
    ).toBeNull()
  })

  it('buildExpectedFlashDeals chỉ lấy dòng có id và flashDeal hợp lệ với chuỗi 2 số lẻ', () => {
    expect(
      buildExpectedFlashDeals([
        { id: 'ci-1', flashDeal: cartDeal({ itemId: 'fdi-1', flashPrice: 60_000 }) },
        { id: 'ci-2', flashDeal: null },
        { id: undefined, flashDeal: cartDeal({ itemId: 'fdi-3', flashPrice: 50_000 }) },
      ]),
    ).toEqual([{ cartItemId: 'ci-1', flashDealItemId: 'fdi-1', expectedUnitPrice: '60000.00' }])
  })
})
