import { afterAll, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { en } from '@/locales/en'
import { vi } from '@/locales/vi'
import { notificationTypeLabel } from '@/constants/notifications'
import { coinSourceLabel, formatCoins } from '@/utils/coin'
import { formatDateTime } from '@/utils/format'
import { timeAgo } from '@/utils/notifications'
import { ApiError } from '@/api/client/errors'
import { chatErrorText } from '@/utils/chatErrors'
import { dealStockLabel } from '@/utils/flashDeal'
import { positiveRateLabel } from '@/utils/sellers'

// Liệt kê mọi key lá dạng "a.b.c" để so 2 từ điển
const leafKeys = (value: unknown, prefix = ''): string[] =>
  value && typeof value === 'object'
    ? Object.entries(value).flatMap(([key, child]) => leafKeys(child, prefix ? `${prefix}.${key}` : key))
    : [prefix]

const leafValues = (value: unknown): string[] =>
  value && typeof value === 'object' ? Object.values(value).flatMap(leafValues) : [String(value)]

describe('từ điển i18n', () => {
  afterAll(() => i18n.changeLanguage('en'))

  it('vi và en có đúng cùng bộ key, không có chữ rỗng', () => {
    expect(leafKeys(vi).sort()).toEqual(leafKeys(en).sort())
    expect(leafValues(vi).every((text) => text.trim().length > 0)).toBe(true)
    expect(leafValues(en).every((text) => text.trim().length > 0)).toBe(true)
  })

  it('biến {{...}} trong bản dịch giống bản gốc', () => {
    const vars = (text: string) => (text.match(/\{\{\w+\}\}/g) ?? []).sort().join(',')
    const enVals = leafValues(en)
    const viVals = leafValues(vi)
    const enFlat = Object.fromEntries(leafKeys(en).map((key, i) => [key, enVals[i]]))
    const viFlat = Object.fromEntries(leafKeys(vi).map((key, i) => [key, viVals[i]]))
    for (const key of Object.keys(enFlat)) expect(vars(viFlat[key]), key).toBe(vars(enFlat[key]))
  })

  it('đổi ngôn ngữ thì chữ và <html lang> đổi theo; key thiếu rơi về tiếng Anh', async () => {
    await i18n.changeLanguage('vi')
    expect(i18n.t('header.logIn', { ns: 'layout' })).toBe('Đăng nhập')
    expect(i18n.t('header.cartItems', { ns: 'layout', count: 3 })).toBe('Giỏ hàng, 3 sản phẩm')
    expect(document.documentElement.lang).toBe('vi')

    await i18n.changeLanguage('en')
    expect(i18n.t('header.cartItems', { ns: 'layout', count: 1 })).toBe('Cart, 1 item')
    expect(i18n.t('header.cartItems', { ns: 'layout', count: 2 })).toBe('Cart, 2 items')
    expect(document.documentElement.lang).toBe('en')
    expect(i18n.options.fallbackLng).toEqual(['en'])
  })

  it('hàm định dạng ngoài component (ngày giờ, thời gian tương đối, nhãn) theo ngôn ngữ hiện tại', async () => {
    const now = Date.parse('2026-11-16T10:00:00Z')
    await i18n.changeLanguage('vi')
    expect(formatDateTime('2026-11-16T09:30:00Z')).toContain('thg 11')
    expect(timeAgo('2026-11-16T09:55:00Z', now)).toBe('5 phút trước')
    expect(timeAgo('2026-11-15T09:00:00Z', now)).toBe('Hôm qua')
    expect(formatCoins(12990)).toBe('12.990')
    expect(coinSourceLabel('REGISTER_BONUS')).toBe('Thưởng chào mừng')
    expect(coinSourceLabel('SOMETHING_NEW')).toBe('Số dư coin đã thay đổi')
    expect(notificationTypeLabel('ORDER_PAID')).toBe('Đơn hàng đã thanh toán')
    expect(notificationTypeLabel('SOMETHING_NEW')).toBe('SOMETHING_NEW')
    expect(dealStockLabel(0)).toBe('Hết hàng')
    expect(dealStockLabel(4)).toBe('Chỉ còn 4')
    expect(positiveRateLabel(99.84)).toBe('99.8% hài lòng')
    expect(chatErrorText(new ApiError({ statusCode: 429, errorCode: 'AI_RATE_LIMITED' }))).toBe(
      'Bạn gửi tin nhắn quá nhanh. Vui lòng chờ một chút.',
    )

    await i18n.changeLanguage('en')
    expect(timeAgo('2026-11-16T09:55:00Z', now)).toBe('5 min ago')
    expect(formatCoins(12990)).toBe('12,990')
  })
})

describe('trang Shop: dòng "Tham gia" không lặp chữ (góp ý test 25/11)', () => {
  it('nhãn đã có "Tham gia:" / "Joined:" nên giá trị chỉ còn thời gian', async () => {
    await i18n.changeLanguage('vi')
    expect(i18n.t('banner.joinedLabel', { ns: 'shop' })).toBe('Tham gia:')
    expect(i18n.t('banner.joinedMonthsAgo', { ns: 'shop', count: 1 })).toBe('1 tháng trước')
    expect(i18n.t('banner.joinedRecently', { ns: 'shop' })).toBe('Gần đây')
    await i18n.changeLanguage('en')
    expect(i18n.t('banner.joinedYearsAgo', { ns: 'shop', count: 2 })).toBe('2 years ago')
  })
})
