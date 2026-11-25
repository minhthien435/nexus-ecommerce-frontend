// isImageLink đọc VITE_API_MODE lúc nạp file, nên mỗi chế độ phải nạp lại file sau khi đổi biến môi trường
import { afterEach, describe, expect, it, vi } from 'vitest'

const load = async (mode: 'real' | 'mock') => {
  vi.stubEnv('VITE_API_MODE', mode)
  vi.resetModules()
  return import('./imageLink')
}

afterEach(() => vi.unstubAllEnvs())

describe('isImageLink', () => {
  it('nhận link http(s) có tên miền đầy đủ', async () => {
    const { isImageLink } = await load('real')
    expect(isImageLink('https://images.example.com/a.png')).toBe(true)
    expect(isImageLink('http://cdn.example.vn/b.jpg')).toBe(true)
  })

  it('không nhận localhost, link không có http(s), chữ thường', async () => {
    const { isImageLink } = await load('real')
    expect(isImageLink('http://localhost:3000/a.png')).toBe(false)
    expect(isImageLink('ftp://example.com/a.png')).toBe(false)
    expect(isImageLink('not a link')).toBe(false)
  })

  it('ảnh data:image chỉ nhận ở chế độ mock', async () => {
    const dataImage = 'data:image/png;base64,iVBORw0KGgo='
    expect((await load('real')).isImageLink(dataImage)).toBe(false)
    expect((await load('mock')).isImageLink(dataImage)).toBe(true)
  })

  it('xuất key dịch lỗi link ảnh ở namespace common', async () => {
    const { IMAGE_LINK_ERROR_KEY, IMAGE_LINK_MESSAGE } = await load('real')
    expect(IMAGE_LINK_ERROR_KEY).toBe('validation.imageLink')
    expect(IMAGE_LINK_MESSAGE).toBe('validation.imageLink')
  })
})
