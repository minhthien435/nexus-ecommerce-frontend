import { describe, expect, it } from 'vitest'
import { auctionIdOf, isAuctionPagePath, productSlugOf, resolveAiNavigateTarget, searchPathOf } from './aiLinks'

describe('aiLinks', () => {
  describe('auctionIdOf', () => {
    it('extracts id or code from valid relative auction paths', () => {
      expect(auctionIdOf('/auctions/AUC-2026-001')).toBe('AUC-2026-001')
      expect(auctionIdOf('/auctions/550e8400-e29b-41d4-a716-446655440000/')).toBe('550e8400-e29b-41d4-a716-446655440000')
      expect(auctionIdOf('/auctions/AUC-001?tab=bids#history')).toBe('AUC-001')
      expect(auctionIdOf(' /auctions/auc_99 ')).toBe('auc_99')
    })

    it('rejects bare /auctions, trailing slash without id, and nested subpaths', () => {
      expect(auctionIdOf('/auctions')).toBeNull()
      expect(auctionIdOf('/auctions/')).toBeNull()
      expect(auctionIdOf('/auctions/a')).toBeNull()
      expect(auctionIdOf('/auctions/AUC-001/bids')).toBeNull()
      expect(auctionIdOf('')).toBeNull()
      expect(auctionIdOf('/')).toBeNull()
    })

    it('blocks external origins, protocol-relative, backslash bypasses, and control characters', () => {
      expect(auctionIdOf('https://evil.com/auctions/AUC-001')).toBeNull()
      expect(auctionIdOf('http://evil.com/auctions/AUC-001')).toBeNull()
      expect(auctionIdOf('//evil.com/auctions/AUC-001')).toBeNull()
      expect(auctionIdOf('/\\evil.com/auctions/AUC-001')).toBeNull()
      expect(auctionIdOf('javascript:alert(1)')).toBeNull()
      expect(auctionIdOf('/auctions/AUC-001\n')).toBeNull()
      expect(auctionIdOf('/auctions/AUC\t001')).toBeNull()
      expect(auctionIdOf('/auctions/AUC\x001')).toBeNull()
    })
  })

  describe('productSlugOf', () => {
    it('extracts slug from /products/:slug and /product/:slug', () => {
      expect(productSlugOf('/products/sony-wh1000xm5')).toBe('sony-wh1000xm5')
      expect(productSlugOf('/product/keychron-k2/?ref=ai#specs')).toBe('keychron-k2')
    })

    it('rejects unsafe or malformed product paths', () => {
      expect(productSlugOf('/products')).toBeNull()
      expect(productSlugOf('/products/')).toBeNull()
      expect(productSlugOf('/products/a/b')).toBeNull()
      expect(productSlugOf('https://evil.com/products/x')).toBeNull()
      expect(productSlugOf('//evil.com/products/x')).toBeNull()
      expect(productSlugOf('/\\evil.com/products/x')).toBeNull()
    })
  })

  describe('searchPathOf', () => {
    it('translates ?q= into internal search keyword path', () => {
      expect(searchPathOf('/search?q=camera+lens')).toBe('/search?keyword=camera%20lens')
      expect(searchPathOf('/search')).toBe('/search')
    })

    it('falls back to /search on invalid or external URLs', () => {
      expect(searchPathOf('https://evil.com/search?q=x')).toBe('/search')
      expect(searchPathOf('//evil.com/search?q=x')).toBe('/search')
      expect(searchPathOf('/\\evil.com/search?q=x')).toBe('/search')
      expect(searchPathOf('/other?q=x')).toBe('/search')
    })
  })

  describe('resolveAiNavigateTarget', () => {
    it('resolves product and auction navigation targets safely', () => {
      expect(resolveAiNavigateTarget({ url: '/products/iphone-16' })).toEqual({
        kind: 'product',
        path: '/product/iphone-16',
      })
      expect(resolveAiNavigateTarget({ url: '/auctions/AUC-001?src=ai#room' })).toEqual({
        kind: 'auction',
        path: '/auctions/AUC-001',
      })
      expect(resolveAiNavigateTarget({ auctionIdOrCode: 'AUC-002' })).toEqual({
        kind: 'auction',
        path: '/auctions/AUC-002',
      })
    })

    it('rejects external urls even if auctionIdOrCode is set, and rejects invalid codes', () => {
      expect(resolveAiNavigateTarget({ url: 'https://evil.com/auctions/AUC-1', auctionIdOrCode: 'AUC-1' })).toBeNull()
      expect(resolveAiNavigateTarget({ url: '//evil.com/auctions/x' })).toBeNull()
      expect(resolveAiNavigateTarget({ url: '/\\evil.com/auctions/x' })).toBeNull()
      expect(resolveAiNavigateTarget({ url: '/auctions' })).toBeNull()
      expect(resolveAiNavigateTarget({ auctionIdOrCode: '../etc' })).toBeNull()
      expect(resolveAiNavigateTarget({})).toBeNull()
    })
  })

  describe('isAuctionPagePath', () => {
    it('detects auction list and detail pages', () => {
      expect(isAuctionPagePath('/auctions')).toBe(true)
      expect(isAuctionPagePath('/auctions/AUC-001')).toBe(true)
      expect(isAuctionPagePath('/home')).toBe(false)
      expect(isAuctionPagePath('/auctions-other')).toBe(false)
    })
  })
})
