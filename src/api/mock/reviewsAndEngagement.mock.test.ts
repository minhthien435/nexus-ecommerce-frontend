import { afterEach, describe, expect, it } from 'vitest'
import { tokenStore } from '../client/tokenStore'
import { addToWishlist, followShop, getFollowStatus, getWishlist, removeFromWishlist, unfollowShop } from './engagement.mock'
import { getOrder } from './orders.mock'
import { createReview, getShopReviews, replyToReview } from './reviews.mock'
import { allShops, shopOfSeller } from './shopData'

const signAs = (userId: string) => {
  tokenStore.set(`mock.${btoa(JSON.stringify({ sub: userId }))}.sig`)
}

describe('reviews & engagement mock flows (FE-REV-01)', () => {
  afterEach(() => {
    tokenStore.clear()
  })

  it('enforces COMPLETED order eligibility, sets reviewId on item, and blocks duplicate reviews', async () => {
    signAs('usr-001')

    // Đơn chưa COMPLETED (ord-4 đang DELIVERED) → 409 REVIEW_ORDER_NOT_COMPLETED
    const deliveredOrder = await getOrder('ord-4')
    await expect(
      createReview({ orderItemId: deliveredOrder.items[0].id, rating: 5, comment: 'Too early' }),
    ).rejects.toMatchObject({ statusCode: 409, errorCode: 'REVIEW_ORDER_NOT_COMPLETED' })

    // Đơn COMPLETED (ord-11) → tạo thành công và gắn reviewId lên item
    const completedOrder = await getOrder('ord-11')
    const targetItem = completedOrder.items[0]
    expect(targetItem.reviewId).toBeNull()

    const created = await createReview({
      orderItemId: targetItem.id,
      rating: 5,
      comment: 'Giao hàng rất nhanh!',
      imageUrls: ['https://cdn.nexus.vn/review-1.jpg'],
    })
    expect(created.orderItemId).toBe(targetItem.id)
    expect(created.rating).toBe(5)

    const refreshed = await getOrder('ord-11')
    expect(refreshed.items[0].reviewId).toBe(created.id)

    // Đánh giá lần 2 cùng orderItemId → 409 REVIEW_ALREADY_EXISTS
    await expect(
      createReview({ orderItemId: targetItem.id, rating: 4 }),
    ).rejects.toMatchObject({ statusCode: 409, errorCode: 'REVIEW_ALREADY_EXISTS' })
  })

  it('allows shop owner to reply once and rejects second reply or non-owner reply', async () => {
    const sellerShop = shopOfSeller('usr-002')!
    const page = await getShopReviews(sellerShop.slug, { limit: 20 })
    const unreplied = page.items.find((r) => r.sellerReply === null)!
    expect(unreplied).toBeDefined()

    // Người mua thường không phải chủ shop → 404 REVIEW_NOT_FOUND
    signAs('usr-001')
    await expect(replyToReview(unreplied.id, { reply: 'Fake reply' })).rejects.toMatchObject({
      statusCode: 404,
      errorCode: 'REVIEW_NOT_FOUND',
    })

    // Chủ shop trả lời lần đầu thành công
    signAs('usr-002')
    const replied = await replyToReview(unreplied.id, { reply: 'Shop cảm ơn bạn nhiều nhé!' })
    expect(replied.sellerReply).toBe('Shop cảm ơn bạn nhiều nhé!')

    // Trả lời lần 2 → 409 REVIEW_ALREADY_REPLIED
    await expect(replyToReview(unreplied.id, { reply: 'Reply again' })).rejects.toMatchObject({
      statusCode: 409,
      errorCode: 'REVIEW_ALREADY_REPLIED',
    })
  })

  it('toggles shop follow status, updates followerCount, and blocks following own shop', async () => {
    const sellerShop = shopOfSeller('usr-002')!
    const otherShop = allShops().find((s) => s.sellerId !== 'usr-001')!

    // Chủ shop tự follow → 403 CANNOT_FOLLOW_OWN_SHOP
    signAs('usr-002')
    await expect(followShop(sellerShop.slug)).rejects.toMatchObject({
      statusCode: 403,
      errorCode: 'CANNOT_FOLLOW_OWN_SHOP',
    })

    // Buyer follow / unfollow shop khác
    signAs('usr-001')
    const initialCount = otherShop.followerCount
    expect(await getFollowStatus(otherShop.slug)).toEqual({ following: false })

    expect(await followShop(otherShop.slug)).toEqual({ following: true })
    expect(await getFollowStatus(otherShop.slug)).toEqual({ following: true })
    expect(allShops().find((s) => s.id === otherShop.id)!.followerCount).toBe(initialCount + 1)

    expect(await unfollowShop(otherShop.slug)).toEqual({ following: false })
    expect(allShops().find((s) => s.id === otherShop.id)!.followerCount).toBe(initialCount)
  })

  it('supports listing, adding, and removing wishlist items', async () => {
    signAs('usr-002')
    const empty = await getWishlist({ page: 1, limit: 10 })
    expect(empty.items).toHaveLength(0)

    const initialBuyer = await (async () => {
      signAs('usr-001')
      return getWishlist({ page: 1, limit: 10 })
    })()
    expect(initialBuyer.items.length).toBeGreaterThanOrEqual(2)
    const firstId = initialBuyer.items[0].id

    signAs('usr-002')
    expect(await addToWishlist(firstId)).toEqual({ wishlisted: true })
    const afterAdd = await getWishlist({ page: 1, limit: 10 })
    expect(afterAdd.items.map((i) => i.id)).toContain(firstId)

    expect(await removeFromWishlist(firstId)).toEqual({ wishlisted: false })
    const afterRemove = await getWishlist({ page: 1, limit: 10 })
    expect(afterRemove.items.map((i) => i.id)).not.toContain(firstId)
  })
})
