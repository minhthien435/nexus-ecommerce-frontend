import { describe, expect, it } from 'vitest'
import { applyFollowToggle, toggleWishlistSet, wishlistItemToCardProduct } from './engagement'

describe('engagement utils', () => {
  describe('applyFollowToggle', () => {
    it('increments and decrements followerCount safely and never drops below 0', () => {
      expect(applyFollowToggle({ following: false, followerCount: 10 }, true)).toEqual({
        following: true,
        followerCount: 11,
      })
      expect(applyFollowToggle({ following: true, followerCount: 10 }, false)).toEqual({
        following: false,
        followerCount: 9,
      })
      expect(applyFollowToggle({ following: true, followerCount: 0 }, false)).toEqual({
        following: false,
        followerCount: 0,
      })
    })

    it('is idempotent when nextFollowing equals current following', () => {
      expect(applyFollowToggle({ following: true, followerCount: 5 }, true)).toEqual({
        following: true,
        followerCount: 5,
      })
      expect(applyFollowToggle({ following: false, followerCount: -3 }, false)).toEqual({
        following: false,
        followerCount: 0,
      })
    })
  })

  describe('toggleWishlistSet', () => {
    it('adds, removes, and forces wishlisted state without mutating original set', () => {
      const initial = new Set(['prod-1'])

      const added = toggleWishlistSet(initial, 'prod-2')
      expect(added.wishlisted).toBe(true)
      expect([...added.nextIds]).toEqual(['prod-1', 'prod-2'])
      expect([...initial]).toEqual(['prod-1'])

      const removed = toggleWishlistSet(added.nextIds, 'prod-1')
      expect(removed.wishlisted).toBe(false)
      expect([...removed.nextIds]).toEqual(['prod-2'])

      const forced = toggleWishlistSet(removed.nextIds, 'prod-2', true)
      expect(forced.wishlisted).toBe(true)
      expect([...forced.nextIds]).toEqual(['prod-2'])

      const blank = toggleWishlistSet(initial, '   ')
      expect(blank.wishlisted).toBe(false)
      expect([...blank.nextIds]).toEqual(['prod-1'])
    })
  })

  describe('wishlistItemToCardProduct', () => {
    it('maps active wishlist item with discount to Product shape', () => {
      const card = wishlistItemToCardProduct({
        id: 'p-1',
        slug: 'mechanical-keyboard',
        name: 'Mechanical Keyboard',
        createdAt: '2026-11-20T00:00:00.000Z',
        imageUrl: 'https://cdn.nexus.vn/kb.jpg',
        price: 800_000,
        originalPrice: 1_000_000,
        currency: 'VND',
      })
      expect(card.id).toBe('p-1')
      expect(card.price).toBe(800_000)
      expect(card.originalPrice).toBe(1_000_000)
      expect(card.discountPercent).toBe(20)
      expect(card.status).toBe('ACTIVE')
      expect(card.availableQuantity).toBeGreaterThan(0)
    })

    it('marks wishlist item as OUT_OF_STOCK when price is null (no sellable SKU)', () => {
      const card = wishlistItemToCardProduct({
        id: 'p-2',
        slug: 'sold-out-mouse',
        name: 'Sold Out Mouse',
        createdAt: '2026-11-20T00:00:00.000Z',
        imageUrl: null,
        price: null,
        originalPrice: null,
        currency: null,
      })
      expect(card.price).toBe(0)
      expect(card.discountPercent).toBe(0)
      expect(card.availableQuantity).toBe(0)
      expect(card.status).toBe('OUT_OF_STOCK')
      expect(card.currency).toBe('VND')
      expect(card.imageUrl).toBe('')
    })
  })
})
