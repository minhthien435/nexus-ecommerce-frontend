// Đánh giá sản phẩm & phản hồi của chủ shop (BE-REV-01 Khoa, ProductReviewController).
import type {
  CreatedProductReview,
  CreateProductReviewBody,
  ProductReviewItem,
  ProductReviewPage,
  ReplyProductReviewBody,
  ReviewPageMeta,
  ReviewQuery,
  ReviewReplyResult,
  ShopReviewItem,
  ShopReviewPage,
} from '@/types'
import { normalizeReviewDistribution } from '@/utils/review'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawReviewPage<TItem> {
  items?: TItem[]
  meta?: Partial<ReviewPageMeta>
  distribution?: Partial<Record<number | string, number | string>>
}

const normalizeProductReviewItem = (raw: ProductReviewItem): ProductReviewItem => ({
  id: raw.id,
  rating: Number(raw.rating ?? 0),
  comment: raw.comment ?? null,
  imageUrls: Array.isArray(raw.imageUrls) ? raw.imageUrls : [],
  sellerReply: raw.sellerReply ?? null,
  sellerRepliedAt: raw.sellerRepliedAt ?? null,
  createdAt: raw.createdAt ?? '',
  buyerId: raw.buyerId ?? '',
  buyerName: raw.buyerName ?? '',
  buyerAvatarUrl: raw.buyerAvatarUrl ?? null,
})

const normalizeShopReviewItem = (raw: ShopReviewItem): ShopReviewItem => ({
  ...normalizeProductReviewItem(raw),
  productName: raw.productName ?? '',
  productSlug: raw.productSlug ?? '',
  productImageUrl: raw.productImageUrl ?? null,
})

function normalizeMeta(raw: Partial<ReviewPageMeta> | undefined, page: number, limit: number, fallbackTotal: number): ReviewPageMeta {
  const totalItems = Number(raw?.totalItems ?? fallbackTotal)
  const safeLimit = Number(raw?.limit ?? limit) || limit
  return {
    page: Number(raw?.page ?? page) || page,
    limit: safeLimit,
    totalItems,
    totalPages: Number(raw?.totalPages ?? Math.ceil(totalItems / safeLimit)),
  }
}

// POST /catalog/reviews (cần đăng nhập, quyền REPUTATION.RATE)
export async function createReview(body: CreateProductReviewBody): Promise<CreatedProductReview> {
  const trimmedComment = body.comment?.trim()
  const cleanUrls = body.imageUrls?.map((u) => u.trim()).filter(Boolean)
  const payload: CreateProductReviewBody = {
    orderItemId: body.orderItemId,
    rating: body.rating,
    ...(trimmedComment ? { comment: trimmedComment } : {}),
    ...(cleanUrls && cleanUrls.length > 0 ? { imageUrls: cleanUrls } : {}),
  }
  const { data } = await http.post<CreatedProductReview>(ENDPOINTS.reviews.create, payload)
  return {
    ...data,
    rating: Number(data.rating),
    comment: data.comment ?? null,
    imageUrls: Array.isArray(data.imageUrls) ? data.imageUrls : [],
    sellerReply: data.sellerReply ?? null,
    sellerRepliedAt: data.sellerRepliedAt ?? null,
  }
}

// GET /catalog/products/:slug/reviews?rating&page&limit (công khai)
export async function getProductReviews(
  slug: string,
  { rating, page = 1, limit = 20 }: ReviewQuery = {},
): Promise<ProductReviewPage> {
  const { data } = await http.get<RawReviewPage<ProductReviewItem>>(ENDPOINTS.reviews.byProduct(slug), {
    params: { rating, page, limit },
    auth: false,
  })
  const items = (data.items ?? []).map(normalizeProductReviewItem)
  return {
    items,
    meta: normalizeMeta(data.meta, page, limit, items.length),
    distribution: normalizeReviewDistribution(data.distribution),
  }
}

// GET /catalog/shops/:shop/reviews?rating&page&limit (công khai, :shop là id hoặc slug)
export async function getShopReviews(
  shop: string,
  { rating, page = 1, limit = 20 }: ReviewQuery = {},
): Promise<ShopReviewPage> {
  const { data } = await http.get<RawReviewPage<ShopReviewItem>>(ENDPOINTS.reviews.byShop(shop), {
    params: { rating, page, limit },
    auth: false,
  })
  const items = (data.items ?? []).map(normalizeShopReviewItem)
  return {
    items,
    meta: normalizeMeta(data.meta, page, limit, items.length),
    distribution: normalizeReviewDistribution(data.distribution),
  }
}

// POST /catalog/seller/reviews/:id/reply (chủ shop phản hồi 1 lần, quyền PRODUCT.UPDATE)
export async function replyToReview(reviewId: string, body: ReplyProductReviewBody): Promise<ReviewReplyResult> {
  const { data } = await http.post<ReviewReplyResult>(ENDPOINTS.reviews.sellerReply(reviewId), {
    reply: body.reply.trim(),
  })
  return data
}
