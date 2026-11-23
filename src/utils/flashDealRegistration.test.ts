import { describe, expect, it } from 'vitest'
import {
  canChangeRegistration,
  canReviewRegistration,
  hasRegistration,
  ineligibleReasonText,
  maxFlashPriceFor,
  registrationRuleLabels,
  registrationRulesBody,
  registrationStateMeta,
  registrationStateOf,
  registrationStatusMeta,
  toAdminFlashDealRegistration,
  toFlashDealRegistration,
  toRegistrationRules,
  validateRegistration,
  validateRegistrationRules,
  variantLabelOf,
  type RawAdminFlashDealRegistration,
  type RegistrationRulesForm,
} from './flashDealRegistration'

const NOW = Date.parse('2026-11-23T10:00:00Z')
const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString()

describe('giai đoạn đăng ký', () => {
  it('chưa tới giờ mở / đang mở / đã đóng', () => {
    expect(registrationStateOf({ registrationOpensAt: iso(10), registrationClosesAt: iso(60) }, NOW)).toBe('UPCOMING')
    expect(registrationStateOf({ registrationOpensAt: iso(-10), registrationClosesAt: iso(60) }, NOW)).toBe('OPEN')
    expect(registrationStateOf({ registrationOpensAt: iso(-60), registrationClosesAt: iso(0) }, NOW)).toBe('CLOSED')
  })

  it('đợt không bật đăng ký thì coi như đóng', () => {
    expect(registrationStateOf({ registrationOpensAt: null, registrationClosesAt: null }, NOW)).toBe('CLOSED')
    expect(hasRegistration({ registrationOpensAt: null })).toBe(false)
    expect(hasRegistration({ registrationOpensAt: iso(0), registrationClosesAt: iso(10) })).toBe(true)
  })

  it('nhãn và màu', () => {
    expect(registrationStateMeta('OPEN')).toEqual({ label: 'Open for registration', tone: 'ok' })
    expect(registrationStatusMeta('PENDING').tone).toBe('warn')
    expect(registrationStatusMeta('REJECTED').label).toBe('Declined')
    expect(registrationStatusMeta('SOMETHING' as never)).toEqual({ label: 'SOMETHING', tone: 'muted' })
  })
})

describe('lý do không đăng ký được', () => {
  const campaign = { minReputation: 95, maxItemsPerSeller: 3, registrationState: 'OPEN' as const }

  it('ghi rõ con số của đợt', () => {
    expect(ineligibleReasonText('LOW_REPUTATION', campaign)).toBe('This flash sale needs a shop reputation of 95 or more.')
    expect(ineligibleReasonText('LIMIT_REACHED', campaign)).toBe('You have registered the maximum of 3 SKUs.')
    expect(ineligibleReasonText('REGISTRATION_CLOSED', { ...campaign, registrationState: 'UPCOMING' })).toBe('Registration has not opened yet.')
  })

  it('không có đợt thì câu chung, không có lý do thì null', () => {
    expect(ineligibleReasonText('SHOP_NOT_ACTIVE')).toBe('Your shop must be active to join flash sales.')
    expect(ineligibleReasonText('LOW_REPUTATION')).toMatch(/reputation is below/)
    expect(ineligibleReasonText('SOMETHING' as never)).toBe('You cannot register for this flash sale.')
    expect(ineligibleReasonText(null)).toBeNull()
  })
})

describe('luật của đợt dạng nhãn', () => {
  it('có luật riêng', () => {
    expect(registrationRuleLabels({ minDiscountPercent: 10, minReputation: 70, maxItemsPerSeller: 3 })).toEqual([
      'At least 10% off',
      'Up to 3 SKUs per shop',
      'Shop reputation 70+',
    ])
  })

  it('dùng luật chung, 1 SKU', () => {
    expect(registrationRuleLabels({ minDiscountPercent: null, minReputation: null, maxItemsPerSeller: 1 })).toEqual([
      'At least 5% or 1,000₫ off',
      'Up to 1 SKU per shop',
    ])
  })
})

describe('quyền sửa / duyệt', () => {
  it('seller chỉ sửa khi chờ duyệt và đợt đang nhận đăng ký', () => {
    expect(canChangeRegistration({ status: 'PENDING' }, 'OPEN')).toBe(true)
    expect(canChangeRegistration({ status: 'PENDING' }, 'CLOSED')).toBe(false)
    expect(canChangeRegistration({ status: 'APPROVED' }, 'OPEN')).toBe(false)
  })

  it('admin duyệt khi chờ duyệt và đợt chưa chạy', () => {
    expect(canReviewRegistration({ status: 'PENDING' }, 'SCHEDULED')).toBe(true)
    expect(canReviewRegistration({ status: 'PENDING' }, 'DRAFT')).toBe(true)
    expect(canReviewRegistration({ status: 'PENDING' }, 'ACTIVE')).toBe(false)
    expect(canReviewRegistration({ status: 'REJECTED' }, 'SCHEDULED')).toBe(false)
  })

  it('nhãn phân loại bỏ "default"', () => {
    expect(variantLabelOf({ color: 'Black', size: 'Default' })).toBe('Black')
    expect(variantLabelOf(null)).toBe('')
  })
})

describe('validateRegistration (luật giá / suất như BE)', () => {
  const base = { skuId: 'sku-1', flashPrice: 90_000, regularPrice: 100_000, quotaQty: 10, availableQty: 20, maxPerBuyer: 2, minDiscountPercent: null }

  it('hợp lệ thì không có lỗi', () => {
    expect(validateRegistration(base)).toEqual({})
  })

  it('chưa chọn SKU', () => {
    expect(validateRegistration({ ...base, skuId: null })).toEqual({ skuId: 'Choose a product SKU to register.' })
  })

  it('đợt cần giảm nhiều hơn thì gợi ý giá cao nhất được phép', () => {
    expect(validateRegistration({ ...base, minDiscountPercent: 15 }).flashPrice).toBe(
      'This flash sale needs at least 15% off. Try 85,000₫ or lower.',
    )
  })

  it('luật chung: giá phải thấp hơn giá thường', () => {
    expect(validateRegistration({ ...base, flashPrice: 100_000 }).flashPrice).toMatch(/lower than the current regular price/)
  })

  it('suất vượt kho, vượt trần; giới hạn mỗi người vượt trần', () => {
    expect(validateRegistration({ ...base, quotaQty: 21 }).quotaQty).toMatch(/available stock/)
    expect(validateRegistration({ ...base, quotaQty: 10_001, availableQty: 20_000 }).quotaQty).toBe('Quota cannot be more than 10,000.')
    expect(validateRegistration({ ...base, maxPerBuyer: 11, quotaQty: 15 }).maxPerBuyer).toBe('Max per buyer cannot be more than 10.')
  })

  it('giá Flash cao nhất đạt mức giảm, làm tròn xuống 1.000₫', () => {
    expect(maxFlashPriceFor(129_900, 10)).toBe(116_000)
    expect(maxFlashPriceFor(500, 50)).toBe(0)
  })
})

describe('validateRegistrationRules (form của admin)', () => {
  const form: RegistrationRulesForm = {
    enabled: true,
    opensAt: '2026-11-23T10:00',
    closesAt: '2026-11-23T12:00',
    minDiscountPercent: '',
    minReputation: '',
    maxItemsPerSeller: '5',
  }
  const startsAt = '2026-11-23T13:00'

  it('tắt thì không kiểm tra, hợp lệ thì không có lỗi', () => {
    expect(validateRegistrationRules({ ...form, enabled: false, opensAt: '' }, startsAt, NOW)).toEqual({})
    expect(validateRegistrationRules(form, startsAt, NOW)).toEqual({})
  })

  it('thiếu giờ, hạn đã qua, hạn trước giờ mở, hạn sau giờ bán', () => {
    expect(validateRegistrationRules({ ...form, opensAt: '', closesAt: '' }, startsAt, NOW)).toEqual({
      opensAt: 'Choose when registration opens.',
      closesAt: 'Choose the registration deadline.',
    })
    expect(validateRegistrationRules({ ...form, closesAt: '2026-11-23T09:00' }, startsAt, NOW).closesAt).toMatch(/already passed/)
    expect(validateRegistrationRules({ ...form, opensAt: '2026-11-23T12:30' }, startsAt, NOW).closesAt).toMatch(/after registration opens/)
    expect(validateRegistrationRules({ ...form, closesAt: '2026-11-23T14:00' }, startsAt, NOW).closesAt).toMatch(/sale start time/)
  })

  it('số ngoài khoảng', () => {
    const errors = validateRegistrationRules({ ...form, minDiscountPercent: '3', minReputation: '101', maxItemsPerSeller: '0' }, startsAt, NOW)
    expect(Object.keys(errors).sort()).toEqual(['maxItemsPerSeller', 'minDiscountPercent', 'minReputation'])
  })

  it('form → body gửi BE; tắt thì gửi null', () => {
    expect(registrationRulesBody({ ...form, minDiscountPercent: '10' })).toEqual({
      registrationOpensAt: '2026-11-23T10:00:00.000Z',
      registrationClosesAt: '2026-11-23T12:00:00.000Z',
      minDiscountPercent: 10,
      minReputation: null,
      maxItemsPerSeller: 5,
    })
    expect(registrationRulesBody({ ...form, enabled: false })).toEqual({ registrationOpensAt: null, registrationClosesAt: null })
  })
})

describe('response BE → type FE', () => {
  const raw: RawAdminFlashDealRegistration = {
    id: 'reg-1',
    campaignId: 'c-1',
    campaignTitle: 'Tech Flash Sale',
    status: 'APPROVED',
    productId: 'p-1',
    productName: 'Tizum Mouse Pad',
    productSlug: 'tizum',
    imageUrl: null,
    skuId: 's-1',
    skuCode: 'TIZUM',
    variantAttributes: { variant: 'default' },
    regularPrice: '50700.00',
    flashPrice: '35000.00',
    quotaQty: '10',
    maxPerBuyer: 2,
    availableQty: '100',
    rejectReason: null,
    reviewedAt: '2026-11-23T09:00:00Z',
    item: { id: 'i-1', status: 'ACTIVE', soldQty: '3', quotaQty: '10' },
    createdAt: '2026-11-23T08:00:00Z',
    updatedAt: '2026-11-23T09:00:00Z',
    seller: { id: 'u-1', shopName: 'Tizum', reputationScore: '92' },
  }

  it('đổi số dạng chuỗi, tự tính % giảm khi BE không gửi', () => {
    const reg = toAdminFlashDealRegistration(raw)
    expect(reg).toMatchObject({ regularPrice: 50_700, flashPrice: 35_000, discountPercent: 31, quotaQty: 10, availableQty: 100 })
    expect(reg.item).toEqual({ id: 'i-1', status: 'ACTIVE', soldQty: 3, quotaQty: 10 })
    expect(reg.seller).toEqual({ id: 'u-1', shopName: 'Tizum', shopSlug: null, reputationScore: 92 })
  })

  it('thiếu field tuỳ chọn thì giá trị mặc định', () => {
    const reg = toFlashDealRegistration({
      ...raw,
      campaignTitle: undefined as never,
      productName: undefined as never,
      productSlug: undefined as never,
      skuCode: undefined as never,
      variantAttributes: undefined as never,
      discountPercent: '25',
      maxPerBuyer: null,
      availableQty: undefined,
      item: undefined,
      rejectReason: undefined as never,
      reviewedAt: undefined as never,
    })
    expect(reg).toMatchObject({ campaignTitle: '', productName: 'Product', productSlug: '', skuCode: '', variantAttributes: null })
    expect(reg).toMatchObject({ discountPercent: 25, maxPerBuyer: 1, availableQty: 0, item: null, rejectReason: null, reviewedAt: null })
  })

  it('luật đăng ký: số dạng chuỗi, trống thì null / mặc định 5', () => {
    expect(toRegistrationRules({ registrationOpensAt: iso(0), registrationClosesAt: iso(60), minDiscountPercent: '10', minReputation: '' })).toEqual({
      registrationOpensAt: iso(0),
      registrationClosesAt: iso(60),
      minDiscountPercent: 10,
      minReputation: null,
      maxItemsPerSeller: 5,
    })
    expect(toRegistrationRules({})).toMatchObject({ registrationOpensAt: null, minDiscountPercent: null, maxItemsPerSeller: 5 })
  })
})
