// Đánh giá sản phẩm & phản hồi của chủ shop, bản mock (khớp ProductReviewService của BE).
import type {
  CreatedProductReview,
  CreateProductReviewBody,
  Product,
  ProductReviewPage,
  ReplyProductReviewBody,
  ReviewDistribution,
  ReviewQuery,
  ReviewRating,
  ReviewReplyResult,
  ShopReviewItem,
  ShopReviewPage,
} from '@/types'
import { normalizeReviewDistribution, validateCreateReviewInput, validateReviewReplyInput } from '@/utils/review'
import { ApiError } from '../client/errors'
import { findMockOrderItemForReview, markMockOrderItemReviewed } from './orders.mock'
import seedProducts from './seed/products.json'
import { currentUser } from './session'
import { allShops, findShop, saveShop } from './shopData'
import { mockDelay } from './store'

interface StoredReview extends ShopReviewItem {
  orderItemId: string
  productId: string
  shopId: string
  sellerId: string
}

const products = seedProducts as Product[]

const SAMPLE_BUYERS = [
  { id: 'usr-buyer-101', name: 'Trần Minh Khôi', avatarUrl: null },
  { id: 'usr-buyer-102', name: 'Lê Hoàng Bảo Ngọc', avatarUrl: null },
  { id: 'usr-buyer-103', name: 'Phạm Quốc Bảo', avatarUrl: null },
  { id: 'usr-buyer-104', name: 'Nguyễn Thảo Vy', avatarUrl: null },
]

const SAMPLE_COMMENTS: Record<ReviewRating, string[]> = {
  5: [
    'Đóng gói chắc chắn, sản phẩm đúng mô tả và giao nhanh hơn dự kiến.',
    'Chất lượng hoàn thiện rất tốt, shop tư vấn nhiệt tình. Sẽ ủng hộ tiếp!',
  ],
  4: [
    'Sản phẩm tốt trong tầm giá, hộp hơi móp nhẹ lúc vận chuyển nhưng bên trong nguyên vẹn.',
    'Dùng ổn định, đúng phân loại đã đặt.',
  ],
  3: ['Chất lượng ở mức khá, giao hàng mất thêm 1 ngày so với dự kiến.'],
  2: ['Trải nghiệm chưa như kỳ vọng, cần cải thiện khâu đóng gói.'],
  1: ['Sản phẩm không hợp nhu cầu như mô tả ban đầu.'],
}

function buildSeedReviews(): StoredReview[] {
  const shops = allShops()
  const seeded: StoredReview[] = []
  let seq = 1

  for (const product of products.slice(0, 12)) {
    const shop = shops.find((s) => s.productSellerId === product.seller.id)
    if (!shop) continue
    const ratings: ReviewRating[] = [5, 5, 4, 5]
    ratings.forEach((rating, idx) => {
      const buyer = SAMPLE_BUYERS[(seq + idx) % SAMPLE_BUYERS.length]
      const comments = SAMPLE_COMMENTS[rating]
      const createdDaysAgo = (seq * 2 + idx) % 25 + 1
      const createdAt = new Date(Date.now() - createdDaysAgo * 86_400_000).toISOString()
      const hasReply = idx === 0
      seeded.push({
        id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
        orderItemId: `seed-oi-${seq}`,
        productId: product.id,
        productName: product.name,
        productSlug: product.slug,
        productImageUrl: product.imageUrl ? new URL(product.imageUrl, location.origin).href : null,
        shopId: shop.id,
        sellerId: shop.sellerId,
        rating,
        comment: comments[idx % comments.length],
        imageUrls: idx === 1 && product.imageUrl ? [new URL(product.imageUrl, location.origin).href] : [],
        sellerReply: hasReply ? `Cảm ơn ${buyer.name} đã tin tưởng mua sắm tại ${shop.name}!` : null,
        sellerRepliedAt: hasReply ? new Date(Date.now() - Math.max(1, createdDaysAgo - 1) * 86_400_000).toISOString() : null,
        createdAt,
        buyerId: buyer.id,
        buyerName: buyer.name,
        buyerAvatarUrl: buyer.avatarUrl,
      })
      seq += 1
    })
  }

  return seeded.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

let reviewsStore: StoredReview[] | null = null

function getStore(): StoredReview[] {
  if (!reviewsStore) {
    reviewsStore = buildSeedReviews()
  }
  return reviewsStore
}

function computeDistribution(list: StoredReview[]): ReviewDistribution {
  const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  for (const r of list) {
    if (r.rating >= 1 && r.rating <= 5) counts[r.rating] += 1
  }
  return normalizeReviewDistribution(counts)
}

function refreshMockShopAggregates(shopId: string) {
  const shop = findShop(shopId)
  if (!shop) return
  const shopReviews = getStore().filter((r) => r.shopId === shopId)
  const count = shopReviews.length
  const avg =
    count === 0
      ? 0
      : Math.round((shopReviews.reduce((sum, r) => sum + r.rating, 0) / count) * 100) / 100
  saveShop({
    ...shop,
    ratingAvg: avg,
    reviewCount: count,
  })
}

export async function createReview(body: CreateProductReviewBody): Promise<CreatedProductReview> {
  await mockDelay()
  const user = await currentUser()
  const check = validateCreateReviewInput(body)
  if (!check.valid) {
    throw new ApiError({ statusCode: 400, errorCode: check.error, message: check.error })
  }

  const found = findMockOrderItemForReview(body.orderItemId)
  if (!found) {
    throw new ApiError({ statusCode: 404, errorCode: 'REVIEW_ORDER_ITEM_NOT_FOUND', message: 'Order item not found' })
  }
  if (found.order.status !== 'COMPLETED') {
    throw new ApiError({ statusCode: 409, errorCode: 'REVIEW_ORDER_NOT_COMPLETED', message: 'Order is not completed' })
  }
  const store = getStore()
  if (found.item.reviewId || store.some((r) => r.orderItemId === body.orderItemId)) {
    throw new ApiError({ statusCode: 409, errorCode: 'REVIEW_ALREADY_EXISTS', message: 'Review already exists' })
  }

  const rawProductId = found.item.skuId.startsWith('sku-') ? found.item.skuId.slice(4) : found.item.skuId
  const product = products.find((p) => p.id === rawProductId || p.name === found.item.productName)
  const shop =
    (found.order.shopId ? findShop(found.order.shopId) : undefined) ??
    allShops().find((s) => s.productSellerId === (product?.seller.id ?? found.order.sellerId))

  if (!shop) {
    throw new ApiError({ statusCode: 404, errorCode: 'REVIEW_ORDER_ITEM_NOT_FOUND', message: 'Shop not active' })
  }

  const nextIndex = store.length + 1
  const createdAt = new Date().toISOString()
  const record: StoredReview = {
    id: `00000000-0000-4000-8000-${String(900000 + nextIndex).padStart(12, '0')}`,
    orderItemId: body.orderItemId,
    productId: product?.id ?? rawProductId,
    productName: product?.name ?? found.item.productName,
    productSlug: product?.slug ?? '',
    productImageUrl: found.item.imageUrl || null,
    shopId: shop.id,
    sellerId: shop.sellerId,
    rating: check.normalized.rating,
    comment: check.normalized.comment ?? null,
    imageUrls: check.normalized.imageUrls ?? [],
    sellerReply: null,
    sellerRepliedAt: null,
    createdAt,
    buyerId: user.id,
    buyerName: user.fullName,
    buyerAvatarUrl: user.avatarUrl,
  }

  reviewsStore = [record, ...store]
  markMockOrderItemReviewed(body.orderItemId, record.id)
  refreshMockShopAggregates(shop.id)

  return {
    id: record.id,
    orderItemId: record.orderItemId,
    productId: record.productId,
    shopId: record.shopId,
    rating: record.rating,
    comment: record.comment,
    imageUrls: [...record.imageUrls],
    sellerReply: null,
    sellerRepliedAt: null,
    createdAt: record.createdAt,
  }
}

export async function getProductReviews(
  slug: string,
  { rating, page = 1, limit = 20 }: ReviewQuery = {},
): Promise<ProductReviewPage> {
  await mockDelay()
  const cleanSlug = slug.trim().toLowerCase()
  const product = products.find((p) => p.slug.toLowerCase() === cleanSlug)
  if (!product) {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Product not found' })
  }
  const allForProduct = getStore().filter((r) => r.productId === product.id)
  const filtered = rating ? allForProduct.filter((r) => r.rating === rating) : allForProduct
  const safePage = Math.max(1, page)
  const safeLimit = Math.min(50, Math.max(1, limit))
  const start = (safePage - 1) * safeLimit
  const totalItems = filtered.length

  return {
    items: filtered.slice(start, start + safeLimit).map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      imageUrls: [...r.imageUrls],
      sellerReply: r.sellerReply,
      sellerRepliedAt: r.sellerRepliedAt,
      createdAt: r.createdAt,
      buyerId: r.buyerId,
      buyerName: r.buyerName,
      buyerAvatarUrl: r.buyerAvatarUrl,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      totalItems,
      totalPages: Math.ceil(totalItems / safeLimit),
    },
    distribution: computeDistribution(allForProduct),
  }
}

export async function getShopReviews(
  shopRef: string,
  { rating, page = 1, limit = 20 }: ReviewQuery = {},
): Promise<ShopReviewPage> {
  await mockDelay()
  const shop = findShop(shopRef)
  if (!shop || shop.status !== 'ACTIVE') {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Shop not found' })
  }
  const allForShop = getStore().filter((r) => r.shopId === shop.id)
  const filtered = rating ? allForShop.filter((r) => r.rating === rating) : allForShop
  const safePage = Math.max(1, page)
  const safeLimit = Math.min(50, Math.max(1, limit))
  const start = (safePage - 1) * safeLimit
  const totalItems = filtered.length

  return {
    items: filtered.slice(start, start + safeLimit).map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      imageUrls: [...r.imageUrls],
      sellerReply: r.sellerReply,
      sellerRepliedAt: r.sellerRepliedAt,
      createdAt: r.createdAt,
      buyerId: r.buyerId,
      buyerName: r.buyerName,
      buyerAvatarUrl: r.buyerAvatarUrl,
      productName: r.productName,
      productSlug: r.productSlug,
      productImageUrl: r.productImageUrl,
    })),
    meta: {
      page: safePage,
      limit: safeLimit,
      totalItems,
      totalPages: Math.ceil(totalItems / safeLimit),
    },
    distribution: computeDistribution(allForShop),
  }
}

export async function replyToReview(reviewId: string, body: ReplyProductReviewBody): Promise<ReviewReplyResult> {
  await mockDelay()
  const user = await currentUser()
  const check = validateReviewReplyInput(body.reply)
  if (!check.valid) {
    throw new ApiError({ statusCode: 400, errorCode: check.error, message: check.error })
  }

  const store = getStore()
  const target = store.find((r) => r.id === reviewId && r.sellerId === user.id)
  if (!target) {
    throw new ApiError({ statusCode: 404, errorCode: 'REVIEW_NOT_FOUND', message: 'Review not found' })
  }
  if (target.sellerReply !== null) {
    throw new ApiError({ statusCode: 409, errorCode: 'REVIEW_ALREADY_REPLIED', message: 'Review already replied' })
  }

  const sellerRepliedAt = new Date().toISOString()
  reviewsStore = store.map((r) =>
    r.id === reviewId ? { ...r, sellerReply: check.reply, sellerRepliedAt } : r,
  )

  return {
    id: reviewId,
    sellerReply: check.reply,
    sellerRepliedAt,
  }
}
