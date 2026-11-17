import { describe, expect, it } from 'vitest'
import { notificationInfo } from '@/constants/notifications'
import { timeAgo, toAppPath } from './notifications'

describe('notificationInfo (màu toast theo loại)', () => {
  it('6 loại đấu giá: tin vui xanh, cần chú ý vàng, tin xấu đỏ, thua phiên xám', () => {
    expect(notificationInfo('AUCTION_WON').tone).toBe('success')
    expect(notificationInfo('AUCTION_OUTBID').tone).toBe('warning')
    expect(notificationInfo('AUCTION_SNIPED').tone).toBe('warning')
    expect(notificationInfo('AUCTION_PAYMENT_REMINDER').tone).toBe('warning')
    expect(notificationInfo('AUCTION_PAYMENT_EXPIRED').tone).toBe('error')
    expect(notificationInfo('AUCTION_LOST').tone).toBe('neutral')
  })

  it('loại BE mới mà FE chưa biết: icon chuông, màu thường', () => {
    expect(notificationInfo('SOMETHING_NEW')).toMatchObject({ icon: 'notifications', tone: 'info', label: 'SOMETHING_NEW' })
  })
})

describe('toAppPath', () => {
  it('đổi link đơn hàng của BE sang trang đơn của người mua', () => {
    expect(toAppPath('/orders/ord-1')).toBe('/account/orders/ord-1')
  })

  it('thông báo thắng / nhắc / quá hạn đấu giá mở trang đơn (có nút Pay now)', () => {
    const orderId = '0b7f5f6e-8a1c-4a43-9a8e-3d6f2c1b9e10'
    expect(toAppPath(`/orders/${orderId}`)).toBe(`/account/orders/${orderId}`)
  })

  it('đơn của seller, bỏ phần ?query', () => {
    expect(toAppPath('/seller/orders/ord-2?tab=history')).toBe('/seller/orders/ord-2')
  })

  it('phiên đấu giá', () => {
    expect(toAppPath('/auctions/AUC-1')).toBe('/auctions/AUC-1')
  })

  it('dashboard seller', () => {
    expect(toAppPath('/seller/dashboard')).toBe('/seller')
  })

  it('đã là route FE thì giữ nguyên', () => {
    expect(toAppPath('/account/notifications')).toBe('/account/notifications')
    expect(toAppPath('/shop/abc')).toBe('/shop/abc')
  })

  it('link lạ, link ngoài hoặc trống thì trả null', () => {
    expect(toAppPath('/unknown/page')).toBeNull()
    expect(toAppPath('https://example.com/orders/1')).toBeNull()
    expect(toAppPath('')).toBeNull()
    expect(toAppPath(null)).toBeNull()
  })
})

describe('timeAgo', () => {
  const now = Date.parse('2026-11-16T12:00:00Z')
  const ago = (ms: number) => new Date(now - ms).toISOString()
  const MIN = 60_000
  const HOUR = 60 * MIN
  const DAY = 24 * HOUR

  it('dưới 1 phút', () => {
    expect(timeAgo(ago(30_000), now)).toBe('Just now')
  })

  it('thời gian trong tương lai (lệch giờ máy) cũng là Just now', () => {
    expect(timeAgo(ago(-5 * MIN), now)).toBe('Just now')
  })

  it('phút và giờ', () => {
    expect(timeAgo(ago(5 * MIN), now)).toBe('5 min ago')
    expect(timeAgo(ago(3 * HOUR), now)).toBe('3 h ago')
  })

  it('hôm qua và vài ngày trước', () => {
    expect(timeAgo(ago(DAY), now)).toBe('Yesterday')
    expect(timeAgo(ago(4 * DAY), now)).toBe('4 days ago')
  })

  it('từ 7 ngày trở lên hiện ngày tháng', () => {
    expect(timeAgo('2026-11-06T12:00:00Z', now)).toBe('6 Nov 2026')
  })
})
