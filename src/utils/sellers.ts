import type { Seller } from '@/types'
import { toTrustLevelKey } from './trustLevel'

// Top Sellers ở Home (FE-TS-01, GET /catalog/shops/trusted). BE gửi trustLevel theo thang của đấu giá
// (TOP_SELLER / TRUSTED / STANDARD / NEW) và numeric có thể là chuỗi.

type NumberLike = number | string

export type RawTrustedSeller = Omit<Seller, 'trustLevel' | 'reputationScore' | 'rating' | 'reviewCount' | 'positiveRate'> & {
  trustLevel?: string | null
  reputationScore: NumberLike
  rating: NumberLike
  reviewCount: NumberLike
  positiveRate: NumberLike | null
  /** BE gửi thêm, FE chưa dùng */
  sellerId?: string
}

export function toTrustedSeller(raw: RawTrustedSeller): Seller {
  const { sellerId: _sellerId, ...rest } = raw
  return {
    ...rest,
    trustLevel: toTrustLevelKey(raw.trustLevel),
    reputationScore: Number(raw.reputationScore),
    rating: Number(raw.rating),
    reviewCount: Number(raw.reviewCount),
    positiveRate: raw.positiveRate == null ? null : Number(raw.positiveRate),
    responseRate: raw.responseRate ?? null,
  }
}

/** Shop đã có đánh giá thật (không hiện "0.0 ★ (0 reviews)" cho shop mới) */
export const hasSellerReviews = (seller: Pick<Seller, 'rating' | 'reviewCount'>) => seller.reviewCount > 0 && seller.rating > 0

/** "99.8% positive" / "92% positive"; chưa có dữ liệu thì null (ẩn dòng) */
export const positiveRateLabel = (rate: number | null) =>
  rate == null ? null : `${Number.isInteger(rate) ? rate : rate.toFixed(1)}% positive`
