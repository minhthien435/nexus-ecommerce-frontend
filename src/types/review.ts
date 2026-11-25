import type { PageParams, PaginationMeta } from './index'

export type ReviewRating = 1 | 2 | 3 | 4 | 5

/** Số lượng đánh giá theo từng mức sao 1..5 (BE generate_series(1,5)) */
export type ReviewDistribution = Record<ReviewRating, number>

export type ReviewPageMeta = Pick<PaginationMeta, 'page' | 'limit' | 'totalItems' | 'totalPages'>

/** 1 đánh giá sản phẩm trong GET /catalog/products/:slug/reviews (BE-REV-01) */
export interface ProductReviewItem {
  id: string
  rating: number
  comment: string | null
  imageUrls: string[]
  sellerReply: string | null
  sellerRepliedAt: string | null
  createdAt: string
  buyerId: string
  buyerName: string
  buyerAvatarUrl: string | null
}

/** 1 đánh giá của shop trong GET /catalog/shops/:shop/reviews (kèm thông tin sản phẩm) */
export interface ShopReviewItem extends ProductReviewItem {
  productName: string
  productSlug: string
  productImageUrl: string | null
}

export interface ProductReviewPage {
  items: ProductReviewItem[]
  meta: ReviewPageMeta
  distribution: ReviewDistribution
}

export interface ShopReviewPage {
  items: ShopReviewItem[]
  meta: ReviewPageMeta
  distribution: ReviewDistribution
}

/** Query chung cho GET .../reviews?rating&page&limit */
export interface ReviewQuery extends PageParams {
  rating?: ReviewRating
}

/** POST /catalog/reviews (CreateProductReviewDto: rating 1..5, comment <= 1000, imageUrls <= 5) */
export interface CreateProductReviewBody {
  orderItemId: string
  rating: number
  comment?: string
  imageUrls?: string[]
}

/** Kết quả POST /catalog/reviews (201) */
export interface CreatedProductReview {
  id: string
  orderItemId: string
  productId: string
  shopId: string
  rating: number
  comment: string | null
  imageUrls: string[]
  sellerReply: string | null
  sellerRepliedAt: string | null
  createdAt: string
}

/** POST /catalog/seller/reviews/:id/reply (ReplyProductReviewDto: reply 1..1000 ký tự) */
export interface ReplyProductReviewBody {
  reply: string
}

export interface ReviewReplyResult {
  id: string
  sellerReply: string
  sellerRepliedAt: string
}
