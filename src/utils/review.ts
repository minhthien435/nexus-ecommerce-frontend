import type { OrderStatus, ReviewDistribution, ReviewRating } from '@/types'

export const REVIEW_MIN_RATING = 1
export const REVIEW_MAX_RATING = 5
export const REVIEW_COMMENT_MAX_LENGTH = 1000
export const REVIEW_MAX_IMAGES = 5
export const REVIEW_IMAGE_URL_MAX_LENGTH = 2048
export const REVIEW_REPLY_MAX_LENGTH = 1000

export const STAR_LEVELS: readonly ReviewRating[] = [5, 4, 3, 2, 1]

export type ReviewValidationErrorCode =
  | 'INVALID_RATING'
  | 'COMMENT_TOO_LONG'
  | 'TOO_MANY_IMAGES'
  | 'INVALID_IMAGE_URL'

export type ReviewValidationResult =
  | {
      valid: true
      normalized: {
        rating: ReviewRating
        comment?: string
        imageUrls?: string[]
      }
    }
  | {
      valid: false
      error: ReviewValidationErrorCode
    }

export type ReplyValidationErrorCode = 'REPLY_REQUIRED' | 'REPLY_TOO_LONG'

export type ReplyValidationResult =
  | { valid: true; reply: string }
  | { valid: false; error: ReplyValidationErrorCode }

export interface ReviewDistributionRow {
  rating: ReviewRating
  count: number
  percent: number
}

export interface ReviewDistributionSummary {
  total: number
  average: number
  rows: ReviewDistributionRow[]
}

export function isReviewRating(value: number): value is ReviewRating {
  return Number.isInteger(value) && value >= REVIEW_MIN_RATING && value <= REVIEW_MAX_RATING
}

/** Chỉ hiện nút đánh giá khi đơn đã COMPLETED và món hàng chưa có reviewId */
export function canReviewOrderItem(orderStatus: OrderStatus, reviewId?: string | null): boolean {
  return orderStatus === 'COMPLETED' && (reviewId === null || reviewId === undefined || reviewId === '')
}

/** Kiểm tra shop đã có đánh giá thật hay chưa (reviewCount = 0 thì hiện "No reviews yet", không hiện 5.0) */
export function hasShopReviews(reviewCount: number | null | undefined): boolean {
  return typeof reviewCount === 'number' && Number.isFinite(reviewCount) && reviewCount > 0
}

/** Khớp CreateProductReviewDto của BE: link ảnh http/https, tối đa 2048 ký tự */
export function isValidReviewImageUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed || trimmed.length > REVIEW_IMAGE_URL_MAX_LENGTH) return false
  try {
    const parsed = new URL(trimmed)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && Boolean(parsed.hostname)
  } catch {
    return false
  }
}

export function validateCreateReviewInput(input: {
  rating: number
  comment?: string | null
  imageUrls?: string[]
}): ReviewValidationResult {
  if (!isReviewRating(input.rating)) {
    return { valid: false, error: 'INVALID_RATING' }
  }

  const trimmedComment = (input.comment ?? '').trim()
  if (trimmedComment.length > REVIEW_COMMENT_MAX_LENGTH) {
    return { valid: false, error: 'COMMENT_TOO_LONG' }
  }

  const rawUrls = input.imageUrls ?? []
  if (rawUrls.length > REVIEW_MAX_IMAGES) {
    return { valid: false, error: 'TOO_MANY_IMAGES' }
  }

  const cleanUrls: string[] = []
  for (const rawUrl of rawUrls) {
    if (!isValidReviewImageUrl(rawUrl)) {
      return { valid: false, error: 'INVALID_IMAGE_URL' }
    }
    cleanUrls.push(rawUrl.trim())
  }

  return {
    valid: true,
    normalized: {
      rating: input.rating,
      ...(trimmedComment ? { comment: trimmedComment } : {}),
      ...(cleanUrls.length > 0 ? { imageUrls: cleanUrls } : {}),
    },
  }
}

export function validateReviewReplyInput(reply: string): ReplyValidationResult {
  const trimmed = reply.trim()
  if (!trimmed) {
    return { valid: false, error: 'REPLY_REQUIRED' }
  }
  if (trimmed.length > REVIEW_REPLY_MAX_LENGTH) {
    return { valid: false, error: 'REPLY_TOO_LONG' }
  }
  return { valid: true, reply: trimmed }
}

export function normalizeReviewDistribution(
  raw?: Partial<Record<number | string, number | string>> | null,
): ReviewDistribution {
  const toCount = (star: ReviewRating) => {
    const value = Number(raw?.[star] ?? raw?.[String(star)] ?? 0)
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0
  }
  return {
    1: toCount(1),
    2: toCount(2),
    3: toCount(3),
    4: toCount(4),
    5: toCount(5),
  }
}

export function summarizeReviewDistribution(distribution: ReviewDistribution): ReviewDistributionSummary {
  const normalized = normalizeReviewDistribution(distribution)
  let total = 0
  let weightedSum = 0
  for (const star of STAR_LEVELS) {
    const count = normalized[star]
    total += count
    weightedSum += star * count
  }
  const average = total === 0 ? 0 : Math.round((weightedSum / total) * 100) / 100
  const rows: ReviewDistributionRow[] = STAR_LEVELS.map((rating) => {
    const count = normalized[rating]
    const percent = total === 0 ? 0 : Math.round((count / total) * 100)
    return { rating, count, percent }
  })
  return { total, average, rows }
}
