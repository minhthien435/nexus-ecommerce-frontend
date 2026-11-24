import { MIN_SELLER_REPUTATION } from '@/constants/business'
import type { MyShop } from '@/types'

export interface ShopAuctionBlockI18n {
  key: 'auctions.blockReason.noShop' | 'auctions.blockReason.inactive' | 'auctions.blockReason.lowReputation'
  status?: MyShop['status']
  params?: Record<string, string | number>
}

/**
 * Kiểm tra shop có đủ điều kiện tạo phiên đấu giá mới không (BE isSellerEligible).
 * Trả về lý do tiếng Anh nếu bị chặn, hoặc null nếu hợp lệ.
 */
export function getShopAuctionBlockReason(shop: Pick<MyShop, 'status' | 'reputationScore'> | null | undefined): string | null {
  if (!shop) return 'Open an active shop to create new auctions.'
  if (shop.status !== 'ACTIVE') {
    return `Your shop is currently ${shop.status.toLowerCase()} and must be active to create auctions.`
  }
  if (shop.reputationScore < MIN_SELLER_REPUTATION) {
    return `Requires shop reputation ${MIN_SELLER_REPUTATION}/100 (current: ${shop.reputationScore}/100).`
  }
  return null
}

/** Trả key i18n + params cho component dịch theo ngôn ngữ đang chọn */
export function getShopAuctionBlockReasonI18n(
  shop: Pick<MyShop, 'status' | 'reputationScore'> | null | undefined,
): ShopAuctionBlockI18n | null {
  if (!shop) return { key: 'auctions.blockReason.noShop' }
  if (shop.status !== 'ACTIVE') {
    return { key: 'auctions.blockReason.inactive', status: shop.status }
  }
  if (shop.reputationScore < MIN_SELLER_REPUTATION) {
    return {
      key: 'auctions.blockReason.lowReputation',
      params: { min: MIN_SELLER_REPUTATION, current: shop.reputationScore },
    }
  }
  return null
}
