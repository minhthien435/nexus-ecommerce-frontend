import { afterAll, describe, expect, it } from 'vitest'
import i18n from '@/i18n'
import { en } from '@/locales/en'
import { vi } from '@/locales/vi'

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
    const enFlat = Object.fromEntries(leafKeys(en).map((key, i) => [key, leafValues(en)[i]]))
    const viFlat = Object.fromEntries(leafKeys(vi).map((key, i) => [key, leafValues(vi)[i]]))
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
})
