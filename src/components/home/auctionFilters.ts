import { createContext } from 'react'
import type { Auction } from '@/types'

// Bộ lọc "Auction Filters" ở thanh bên Home, áp lên mục Live Auctions của Home.
export interface AuctionFilterState {
  /** Còn dưới 15 phút */
  endingSoon: boolean
  /** Người bán cấp TRUSTED hoặc VIP (BR-02) */
  verifiedOnly: boolean
}

export const NO_AUCTION_FILTERS: AuctionFilterState = { endingSoon: false, verifiedOnly: false }

const ENDING_SOON_MS = 15 * 60_000

export const isEndingSoon = (auction: Auction, now = Date.now()) => {
  const left = new Date(auction.endTime).getTime() - now
  return left > 0 && left <= ENDING_SOON_MS
}

export const isVerifiedSeller = (auction: Auction) => auction.seller.trustLevel === 'VIP' || auction.seller.trustLevel === 'TRUSTED'

export function applyAuctionFilters(auctions: Auction[], filters: AuctionFilterState, now = Date.now()) {
  return auctions.filter((a) => (!filters.endingSoon || isEndingSoon(a, now)) && (!filters.verifiedOnly || isVerifiedSeller(a)))
}

/** HomePage giữ state; thanh bên đổi, LiveAuctionsSection đọc. Ngoài Home thì không lọc gì */
export const HomeAuctionFiltersContext = createContext<{
  filters: AuctionFilterState
  setFilters: (next: AuctionFilterState) => void
}>({ filters: NO_AUCTION_FILTERS, setFilters: () => undefined })
