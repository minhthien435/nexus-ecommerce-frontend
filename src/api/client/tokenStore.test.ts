import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toEnglish } from './messages'
import { tokenStore } from './tokenStore'

describe('tokenStore', () => {
  beforeEach(() => {
    localStorage.clear()
    tokenStore.clear()
  })

  it('giữ access token trong bộ nhớ và bật cờ "có phiên đăng nhập"', () => {
    tokenStore.set('abc')
    expect(tokenStore.get()).toBe('abc')
    expect(tokenStore.mightHaveSession()).toBe(true)
    // Token không bao giờ nằm trong localStorage, chỉ có cờ
    expect(JSON.stringify({ ...localStorage })).not.toContain('abc')
  })

  it('đăng xuất thì xoá token và tắt cờ', () => {
    tokenStore.set('abc')
    tokenStore.clear()
    expect(tokenStore.get()).toBeNull()
    expect(tokenStore.mightHaveSession()).toBe(false)
  })

  it('báo cho nơi đăng ký mỗi khi token đổi, huỷ đăng ký thì thôi', () => {
    const listener = vi.fn()
    const unsubscribe = tokenStore.subscribe(listener)
    tokenStore.set('t1')
    unsubscribe()
    tokenStore.set('t2')
    expect(listener.mock.calls).toEqual([['t1']])
  })

  describe('trình duyệt chặn localStorage', () => {
    afterEach(() => vi.restoreAllMocks())

    it('vẫn lưu token, và coi như có thể có phiên để vẫn thử refresh', () => {
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      expect(() => tokenStore.set('abc')).not.toThrow()
      expect(tokenStore.get()).toBe('abc')
      expect(tokenStore.mightHaveSession()).toBe(true)
    })
  })
})

describe('toEnglish (dịch câu BE tiếng Việt)', () => {
  const fallback = 'Something went wrong.'

  it('câu có trong bảng', () => {
    expect(toEnglish('  Mã xác minh OTP không chính xác ', fallback)).toBe('Incorrect verification code.')
  })

  it('câu có số thay đổi', () => {
    expect(toEnglish('Tài khoản đang tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau 15 phút', fallback)).toBe(
      'Your account is temporarily locked after too many failed attempts. Please try again in 15 minute(s).',
    )
    expect(toEnglish('Không thể xóa danh mục đang có 1 danh mục con', fallback)).toBe(
      'This category still has 1 sub-category. Delete them first.',
    )
    expect(toEnglish('Không thể xóa danh mục đang có 3 danh mục con', fallback)).toBe(
      'This category still has 3 sub-categories. Delete them first.',
    )
  })

  it('các câu danh mục và đơn hàng của seller', () => {
    expect(toEnglish('Không thể xóa danh mục đang chứa 12 sản phẩm', fallback)).toBe(
      'This category still has 12 product(s). Move or remove them first.',
    )
    expect(toEnglish('Slug "dien-thoai" đã được sử dụng', fallback)).toBe('The slug "dien-thoai" is already used by another category.')
    expect(toEnglish('Không tìm thấy danh mục abc', fallback)).toBe('This category no longer exists. Please reload the page.')
    expect(toEnglish('Chỉ có thể xác nhận đơn hàng đang ở trạng thái PAID', fallback)).toBe(
      'Only paid orders can be confirmed. Reload to see the latest status.',
    )
    expect(toEnglish('Chỉ có thể giao đơn hàng đang ở trạng thái PROCESSING', fallback)).toBe(
      'Only confirmed orders can be shipped. Reload to see the latest status.',
    )
  })

  it('tiếng Việt chưa có trong bảng thì thay bằng câu chung, không hiện nguyên văn', () => {
    expect(toEnglish('Lỗi lạ chưa dịch', fallback)).toBe(fallback)
  })

  it('câu tiếng Anh thì giữ nguyên', () => {
    expect(toEnglish('Order not found', fallback)).toBe('Order not found')
  })
})
