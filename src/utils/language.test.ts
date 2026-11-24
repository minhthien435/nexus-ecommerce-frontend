import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LANGUAGE,
  intlLocaleOf,
  isAppLanguage,
  LANGUAGE_OPTIONS,
  LANGUAGE_STORAGE_KEY,
  pickInitialLanguage,
  readStoredLanguage,
  storeLanguage,
} from './language'

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial))
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

const brokenStorage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
}

describe('ngôn ngữ giao diện', () => {
  it('chỉ nhận en / vi', () => {
    expect(isAppLanguage('en')).toBe(true)
    expect(isAppLanguage('vi')).toBe(true)
    expect(isAppLanguage('fr')).toBe(false)
    expect(isAppLanguage(null)).toBe(false)
    expect(LANGUAGE_OPTIONS.map((o) => o.value)).toEqual(['en', 'vi'])
  })

  it('ưu tiên tài khoản → máy → mặc định, bỏ qua giá trị lạ', () => {
    expect(pickInitialLanguage({ account: 'vi', stored: 'en' })).toBe('vi')
    expect(pickInitialLanguage({ account: null, stored: 'vi' })).toBe('vi')
    expect(pickInitialLanguage({ account: 'xx', stored: 'yy' })).toBe(DEFAULT_LANGUAGE)
    expect(pickInitialLanguage({})).toBe('en')
  })

  it('đọc / lưu lựa chọn trên máy, không lỗi khi storage bị chặn', () => {
    const storage = memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'vi' })
    expect(readStoredLanguage(storage)).toBe('vi')
    storeLanguage('en', storage)
    expect(storage.data.get(LANGUAGE_STORAGE_KEY)).toBe('en')
    expect(readStoredLanguage(memoryStorage({ [LANGUAGE_STORAGE_KEY]: 'de' }))).toBeNull()
    expect(readStoredLanguage(null)).toBeNull()
    expect(readStoredLanguage(brokenStorage)).toBeNull()
    expect(() => storeLanguage('vi', brokenStorage)).not.toThrow()
    expect(() => storeLanguage('vi', null)).not.toThrow()
  })

  it('dùng localStorage mặc định khi không truyền storage', () => {
    storeLanguage('vi')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('vi')
    expect(readStoredLanguage()).toBe('vi')
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY)
  })

  it('locale định dạng số / ngày theo ngôn ngữ', () => {
    expect(intlLocaleOf('vi')).toBe('vi-VN')
    expect(intlLocaleOf('en')).toBe('en-US')
  })
})
