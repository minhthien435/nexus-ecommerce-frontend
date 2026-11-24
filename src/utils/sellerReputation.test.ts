import { describe, expect, it } from 'vitest'
import { MIN_SELLER_REPUTATION } from '@/constants/business'
import { getShopAuctionBlockReason, getShopAuctionBlockReasonI18n } from './sellerReputation'

describe('getShopAuctionBlockReason', () => {
  it('blocks when the seller has no shop', () => {
    expect(getShopAuctionBlockReason(null)).toBe('Open an active shop to create new auctions.')
    expect(getShopAuctionBlockReason(undefined)).toBe('Open an active shop to create new auctions.')
    expect(getShopAuctionBlockReasonI18n(null)).toEqual({ key: 'auctions.blockReason.noShop' })
  })

  it('blocks when the shop status is not ACTIVE', () => {
    expect(getShopAuctionBlockReason({ status: 'SUSPENDED', reputationScore: 90 })).toContain('suspended')
    expect(getShopAuctionBlockReason({ status: 'PENDING', reputationScore: 90 })).toContain('pending')
    expect(getShopAuctionBlockReasonI18n({ status: 'SUSPENDED', reputationScore: 90 })).toEqual({
      key: 'auctions.blockReason.inactive',
      status: 'SUSPENDED',
    })
  })

  it('blocks when the shop reputation is below MIN_SELLER_REPUTATION', () => {
    const lowScore = MIN_SELLER_REPUTATION - 1
    expect(getShopAuctionBlockReason({ status: 'ACTIVE', reputationScore: lowScore })).toBe(
      `Requires shop reputation ${MIN_SELLER_REPUTATION}/100 (current: ${lowScore}/100).`,
    )
    expect(getShopAuctionBlockReasonI18n({ status: 'ACTIVE', reputationScore: lowScore })).toEqual({
      key: 'auctions.blockReason.lowReputation',
      params: { min: MIN_SELLER_REPUTATION, current: lowScore },
    })
  })

  it('allows an active shop at or above MIN_SELLER_REPUTATION', () => {
    expect(getShopAuctionBlockReason({ status: 'ACTIVE', reputationScore: MIN_SELLER_REPUTATION })).toBeNull()
    expect(getShopAuctionBlockReason({ status: 'ACTIVE', reputationScore: 100 })).toBeNull()
    expect(getShopAuctionBlockReasonI18n({ status: 'ACTIVE', reputationScore: MIN_SELLER_REPUTATION })).toBeNull()
  })
})
