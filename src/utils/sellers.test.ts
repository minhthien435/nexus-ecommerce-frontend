import { describe, expect, it } from 'vitest'
import { hasSellerReviews, positiveRateLabel, toTrustedSeller, type RawTrustedSeller } from './sellers'
import { toTrustLevelKey } from './trustLevel'

const raw: RawTrustedSeller = {
  id: 'shop-1',
  sellerId: 'user-1',
  shopName: 'TechZone Official',
  shopSlug: 'techzone-official',
  initials: 'TO',
  avatarUrl: 'https://img/logo.png',
  reputationScore: '92',
  trustLevel: 'TOP_SELLER',
  badge: 'Top Rated',
  positiveRate: '96.5',
  rating: '4.90',
  reviewCount: '128',
  responseRate: null,
  location: 'TP. Hồ Chí Minh',
  isTrusted: true,
}

describe('toTrustLevelKey (cấp uy tín BE → FE, đổi theo tên)', () => {
  it('thang của BE', () => {
    expect(toTrustLevelKey('TOP_SELLER')).toBe('VIP')
    expect(toTrustLevelKey('TRUSTED')).toBe('TRUSTED')
    expect(toTrustLevelKey('STANDARD')).toBe('STANDARD')
    expect(toTrustLevelKey('NEW')).toBe('STANDARD')
  })

  it('key của FE giữ nguyên, trống / lạ thì STANDARD', () => {
    expect(toTrustLevelKey('VIP')).toBe('VIP')
    expect(toTrustLevelKey(null)).toBe('STANDARD')
    expect(toTrustLevelKey('SOMETHING')).toBe('STANDARD')
  })
})

describe('toTrustedSeller (response BE → Seller)', () => {
  it('đổi số dạng chuỗi, cấp uy tín, bỏ field FE không dùng', () => {
    const seller = toTrustedSeller(raw)
    expect(seller).toMatchObject({ reputationScore: 92, rating: 4.9, reviewCount: 128, positiveRate: 96.5, trustLevel: 'VIP', responseRate: null })
    expect(seller).not.toHaveProperty('sellerId')
  })

  it('chưa có tỉ lệ đánh giá tốt thì null (không tự điền)', () => {
    expect(toTrustedSeller({ ...raw, positiveRate: null }).positiveRate).toBeNull()
  })
})

describe('hiển thị', () => {
  it('shop mới chưa có đánh giá', () => {
    expect(hasSellerReviews({ rating: 0, reviewCount: 0 })).toBe(false)
    expect(hasSellerReviews({ rating: 4.9, reviewCount: 0 })).toBe(false)
    expect(hasSellerReviews({ rating: 4.9, reviewCount: 12 })).toBe(true)
  })

  it('tỉ lệ đánh giá tốt: số nguyên giữ nguyên, số lẻ 1 chữ số, null thì ẩn', () => {
    expect(positiveRateLabel(92)).toBe('92% positive')
    expect(positiveRateLabel(99.84)).toBe('99.8% positive')
    expect(positiveRateLabel(null)).toBeNull()
  })
})
