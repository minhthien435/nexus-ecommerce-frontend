import i18n from '@/i18n'
import type { Seller } from '@/types'
import { toTrustLevelKey } from './trustLevel'

// Top Sellers ở Home (FE-TS-01, GET /catalog/shops/trusted). BE gửi trustLevel theo thang của đấu giá
// (TOP_SELLER / TRUSTED / STANDARD / NEW) và numeric có thể là chuỗi.

type NumberLike = number | string

/** 1 shop trong GET /catalog/shops/trusted (BE PublicShopService.trusted, Khoa 7bb38ef) */
export type RawTrustedSeller = Omit<Seller, 'trustLevel' | 'reputationScore' | 'rating' | 'reviewCount' | 'positiveRate'> & {
  trustLevel?: string | null
  reputationScore: NumberLike
  rating: NumberLike
  reviewCount: NumberLike
  positiveRate: NumberLike | null
  /** BE gửi thêm, FE chưa dùng */
  sellerId?: string
  headline?: string | null
  followerCount?: NumberLike
  createdAt?: string
}

/** BE trả danh sách có phân trang trong data: { items, page, limit, total, totalPages } */
export interface RawTrustedSellerPage {
  items: RawTrustedSeller[]
  page: number
  limit: number
  total: number
  totalPages: number
}

/** Chỉ lấy field FE dùng (Seller); field BE gửi thêm (sellerId, headline, followerCount, createdAt) bỏ qua */
export function toTrustedSeller(raw: RawTrustedSeller): Seller {
  return {
    id: raw.id,
    shopName: raw.shopName,
    shopSlug: raw.shopSlug ?? null,
    trustLevel: toTrustLevelKey(raw.trustLevel),
    reputationScore: Number(raw.reputationScore),
    initials: raw.initials,
    avatarUrl: raw.avatarUrl ?? null,
    positiveRate: raw.positiveRate == null ? null : Number(raw.positiveRate),
    rating: Number(raw.rating),
    reviewCount: Number(raw.reviewCount),
    responseRate: raw.responseRate ?? null,
    location: raw.location,
    badge: raw.badge,
    isTrusted: raw.isTrusted,
  }
}

/** Shop đã có đánh giá thật (không hiện "0.0 ★ (0 reviews)" cho shop mới) */
export const hasSellerReviews = (seller: Pick<Seller, 'rating' | 'reviewCount'>) => seller.reviewCount > 0 && seller.rating > 0

/** "99.8% positive" / "92% positive"; chưa có dữ liệu thì null (ẩn dòng) */
export const positiveRateLabel = (rate: number | null) =>
  rate == null ? null : i18n.t('positiveRate', { rate: Number.isInteger(rate) ? rate : rate.toFixed(1) })
