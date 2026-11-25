import { describe, expect, it } from 'vitest'
import {
  canReviewOrderItem,
  hasShopReviews,
  isReviewRating,
  isValidReviewImageUrl,
  normalizeReviewDistribution,
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_IMAGE_URL_MAX_LENGTH,
  REVIEW_MAX_IMAGES,
  REVIEW_REPLY_MAX_LENGTH,
  summarizeReviewDistribution,
  validateCreateReviewInput,
  validateReviewReplyInput,
} from './review'

describe('review utils', () => {
  describe('isReviewRating', () => {
    it('accepts integers from 1 to 5 and rejects others', () => {
      expect(isReviewRating(1)).toBe(true)
      expect(isReviewRating(5)).toBe(true)
      expect(isReviewRating(0)).toBe(false)
      expect(isReviewRating(6)).toBe(false)
      expect(isReviewRating(4.5)).toBe(false)
      expect(isReviewRating(Number.NaN)).toBe(false)
    })
  })

  describe('canReviewOrderItem', () => {
    it('returns true only when order is COMPLETED and reviewId is null/empty', () => {
      expect(canReviewOrderItem('COMPLETED', null)).toBe(true)
      expect(canReviewOrderItem('COMPLETED', undefined)).toBe(true)
      expect(canReviewOrderItem('COMPLETED', '')).toBe(true)
    })

    it('returns false when order is not COMPLETED or item already has reviewId', () => {
      expect(canReviewOrderItem('DELIVERED', null)).toBe(false)
      expect(canReviewOrderItem('PAID', null)).toBe(false)
      expect(canReviewOrderItem('CANCELLED', null)).toBe(false)
      expect(canReviewOrderItem('COMPLETED', 'rev-123')).toBe(false)
    })
  })

  describe('hasShopReviews', () => {
    it('distinguishes shops with reviews from zero-review shops', () => {
      expect(hasShopReviews(0)).toBe(false)
      expect(hasShopReviews(null)).toBe(false)
      expect(hasShopReviews(undefined)).toBe(false)
      expect(hasShopReviews(-1)).toBe(false)
      expect(hasShopReviews(1)).toBe(true)
      expect(hasShopReviews(42)).toBe(true)
    })
  })

  describe('isValidReviewImageUrl', () => {
    it('accepts http and https URLs up to max length', () => {
      expect(isValidReviewImageUrl('https://cdn.nexus.vn/reviews/photo-1.jpg')).toBe(true)
      expect(isValidReviewImageUrl('  http://localhost:3000/uploads/a.png  ')).toBe(true)
    })

    it('rejects non-http protocols, invalid URLs, empty strings, and overly long URLs', () => {
      expect(isValidReviewImageUrl('')).toBe(false)
      expect(isValidReviewImageUrl('   ')).toBe(false)
      expect(isValidReviewImageUrl('ftp://cdn.nexus.vn/a.jpg')).toBe(false)
      expect(isValidReviewImageUrl('javascript:alert(1)')).toBe(false)
      expect(isValidReviewImageUrl('not a url')).toBe(false)
      const tooLong = `https://cdn.nexus.vn/${'a'.repeat(REVIEW_IMAGE_URL_MAX_LENGTH)}`
      expect(isValidReviewImageUrl(tooLong)).toBe(false)
    })
  })

  describe('validateCreateReviewInput', () => {
    it('normalizes valid input and omits blank comment or empty imageUrls', () => {
      const res = validateCreateReviewInput({
        rating: 5,
        comment: '  Đóng gói rất kỹ!  ',
        imageUrls: [' https://cdn.nexus.vn/1.jpg '],
      })
      expect(res).toEqual({
        valid: true,
        normalized: {
          rating: 5,
          comment: 'Đóng gói rất kỹ!',
          imageUrls: ['https://cdn.nexus.vn/1.jpg'],
        },
      })

      const minimal = validateCreateReviewInput({ rating: 4, comment: '   ', imageUrls: [] })
      expect(minimal).toEqual({
        valid: true,
        normalized: { rating: 4 },
      })
    })

    it('rejects invalid rating, overly long comment, > 5 images, or invalid image URL', () => {
      expect(validateCreateReviewInput({ rating: 0 })).toEqual({
        valid: false,
        error: 'INVALID_RATING',
      })
      expect(
        validateCreateReviewInput({
          rating: 5,
          comment: 'x'.repeat(REVIEW_COMMENT_MAX_LENGTH + 1),
        }),
      ).toEqual({
        valid: false,
        error: 'COMMENT_TOO_LONG',
      })
      expect(
        validateCreateReviewInput({
          rating: 5,
          imageUrls: Array.from({ length: REVIEW_MAX_IMAGES + 1 }, (_, i) => `https://cdn.nexus.vn/${i}.jpg`),
        }),
      ).toEqual({
        valid: false,
        error: 'TOO_MANY_IMAGES',
      })
      expect(
        validateCreateReviewInput({
          rating: 5,
          imageUrls: ['https://cdn.nexus.vn/ok.jpg', 'blob:http://localhost/abc'],
        }),
      ).toEqual({
        valid: false,
        error: 'INVALID_IMAGE_URL',
      })
    })
  })

  describe('validateReviewReplyInput', () => {
    it('trims valid replies and rejects empty or overly long replies', () => {
      expect(validateReviewReplyInput('  Cảm ơn bạn đã ủng hộ shop!  ')).toEqual({
        valid: true,
        reply: 'Cảm ơn bạn đã ủng hộ shop!',
      })
      expect(validateReviewReplyInput('   ')).toEqual({
        valid: false,
        error: 'REPLY_REQUIRED',
      })
      expect(validateReviewReplyInput('r'.repeat(REVIEW_REPLY_MAX_LENGTH + 1))).toEqual({
        valid: false,
        error: 'REPLY_TOO_LONG',
      })
    })
  })

  describe('normalizeReviewDistribution & summarizeReviewDistribution', () => {
    it('normalizes missing/string/negative counts and computes average + percentages from 5 down to 1', () => {
      const dist = normalizeReviewDistribution({ '5': '6', 4: 2, 3: -1, 1: 2 })
      expect(dist).toEqual({ 1: 2, 2: 0, 3: 0, 4: 2, 5: 6 })

      const summary = summarizeReviewDistribution(dist)
      expect(summary.total).toBe(10)
      expect(summary.average).toBe(4)
      expect(summary.rows).toEqual([
        { rating: 5, count: 6, percent: 60 },
        { rating: 4, count: 2, percent: 20 },
        { rating: 3, count: 0, percent: 0 },
        { rating: 2, count: 0, percent: 0 },
        { rating: 1, count: 2, percent: 20 },
      ])
    })

    it('returns safe zeros when distribution is empty', () => {
      const summary = summarizeReviewDistribution(normalizeReviewDistribution(null))
      expect(summary.total).toBe(0)
      expect(summary.average).toBe(0)
      expect(summary.rows.every((r) => r.count === 0 && r.percent === 0)).toBe(true)
    })
  })
})
