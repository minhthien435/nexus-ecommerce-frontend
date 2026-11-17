// Các hàm gắn với giao diện: icon danh mục, kiểm tra file / link ảnh, cuộn trang
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  BookOpen,
  Briefcase,
  Car,
  Gamepad2,
  HeartPulse,
  Monitor,
  Music,
  Package,
  Shirt,
  Smartphone,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react'
import { ApiError } from '@/api/client/errors'
import { getCategoryLucideIcon } from './categoryIcons'
import { checkImageFile, formatMb, isUploadUnavailable } from './imageFile'
import { scrollToFirstError, scrollToSection, scrollToTop } from './scroll'

describe('getCategoryLucideIcon', () => {
  it('chọn icon theo tên / slug danh mục', () => {
    expect(getCategoryLucideIcon('Laptops')).toBe(Monitor)
    expect(getCategoryLucideIcon('mobile-phones')).toBe(Smartphone)
    expect(getCategoryLucideIcon('Fashion')).toBe(Shirt)
    expect(getCategoryLucideIcon('Books')).toBe(BookOpen)
  })

  it('tên cụ thể được xét trước tên chung', () => {
    // "home-improvement" có chữ home nhưng là đồ sửa chữa; "personal-care" có chữ car nhưng là sức khoẻ
    expect(getCategoryLucideIcon('home-improvement')).toBe(Wrench)
    expect(getCategoryLucideIcon('personal-care')).toBe(HeartPulse)
    expect(getCategoryLucideIcon('Home & Kitchen')).toBe(UtensilsCrossed)
  })

  it('"car" phải là nguyên từ', () => {
    expect(getCategoryLucideIcon('car&motorbike')).toBe(Car)
    expect(getCategoryLucideIcon('Car Accessories')).toBe(Car)
  })

  it('đủ các nhóm còn lại', () => {
    expect(getCategoryLucideIcon('Office Products')).toBe(Briefcase)
    expect(getCategoryLucideIcon('Musical Instruments')).toBe(Music)
    expect(getCategoryLucideIcon('Toys & Games')).toBe(Gamepad2)
    expect(getCategoryLucideIcon('Jewelry')).toBe(Sparkles)
  })

  it('không nhận ra hoặc trống thì icon hộp', () => {
    expect(getCategoryLucideIcon('Misc')).toBe(Package)
    expect(getCategoryLucideIcon(undefined)).toBe(Package)
  })
})

describe('checkImageFile', () => {
  const file = (name: string, type: string, size: number) => {
    const f = new File(['x'], name, { type })
    Object.defineProperty(f, 'size', { value: size })
    return f
  }

  it('ảnh JPG / PNG / WebP / GIF dưới 5 MB thì gửi được', () => {
    expect(checkImageFile(file('a.png', 'image/png', 1024))).toBeNull()
  })

  it('sai định dạng', () => {
    expect(checkImageFile(file('a.pdf', 'application/pdf', 1024))).toBe('a.pdf: only JPG, PNG, WebP or GIF images.')
  })

  it('quá 5 MB thì ghi rõ dung lượng', () => {
    expect(checkImageFile(file('big.jpg', 'image/jpeg', 6 * 1024 * 1024))).toBe('big.jpg is 6.0 MB. The limit is 5.0 MB.')
  })

  it('formatMb làm tròn 1 số lẻ', () => {
    expect(formatMb(1.5 * 1024 * 1024)).toBe('1.5 MB')
  })

  it('BE chưa có route upload (404 / Coming soon) thì coi là chưa hỗ trợ', () => {
    expect(isUploadUnavailable(new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Cannot POST /api/v1/media' }))).toBe(true)
    expect(isUploadUnavailable(new ApiError({ statusCode: 404, errorCode: 'NOT_FOUND', message: 'Not Found' }))).toBe(true)
    expect(isUploadUnavailable(new ApiError({ statusCode: 413, errorCode: 'TOO_LARGE', message: 'too large' }))).toBe(false)
    expect(isUploadUnavailable(new Error('x'))).toBe(false)
  })
})

describe('scroll', () => {
  const reducedMotion = (on: boolean) =>
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: on })))

  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('cuộn tới phần tử theo #hash, cuộn mượt', () => {
    reducedMotion(false)
    document.body.innerHTML = '<section id="địa-chỉ"></section>'
    const section = document.getElementById('địa-chỉ')!
    section.scrollIntoView = vi.fn()
    scrollToSection(`#${encodeURIComponent('địa-chỉ')}`)
    expect(section.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' })
  })

  it('#hash không có phần tử thì không làm gì', () => {
    reducedMotion(false)
    expect(() => scrollToSection('#missing')).not.toThrow()
  })

  it('người dùng bật giảm chuyển động thì cuộn ngay', () => {
    reducedMotion(true)
    const scrollTo = vi.fn()
    vi.stubGlobal('scrollTo', scrollTo)
    scrollToTop()
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'auto' })
  })

  it('cuộn tới ô lỗi đầu tiên và đặt con trỏ vào ô đó', () => {
    reducedMotion(false)
    document.body.innerHTML = `<form>
      <label>Name <span class="text-danger">*</span></label>
      <input id="ok" />
      <input id="bad" aria-invalid="true" />
    </form>`
    const bad = document.getElementById('bad')!
    bad.scrollIntoView = vi.fn()
    scrollToFirstError(document.querySelector('form'))
    expect(bad.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' })
    expect(document.activeElement).toBe(bad)
  })

  it('lỗi là dòng chữ (không phải ô nhập) thì chỉ cuộn, không focus', () => {
    reducedMotion(false)
    document.body.innerHTML = '<form><p class="text-danger">Pick a category</p></form>'
    const message = document.querySelector('p')!
    message.scrollIntoView = vi.fn()
    scrollToFirstError(document.querySelector('form'))
    expect(message.scrollIntoView).toHaveBeenCalled()
    expect(document.activeElement).toBe(document.body)
  })

  it('không có form thì không làm gì', () => {
    expect(() => scrollToFirstError(null)).not.toThrow()
  })
})
