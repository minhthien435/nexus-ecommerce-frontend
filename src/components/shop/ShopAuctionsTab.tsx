import { useMemo } from 'react'
import AuctionCard from '@/components/auction/AuctionCard'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { getMockShopAuctions, type ShopProfile } from '@/pages/shop/_temp_shop_data'

interface ShopAuctionsTabProps {
  shop: ShopProfile
}

export default function ShopAuctionsTab({ shop }: ShopAuctionsTabProps) {
  const auctions = useMemo(() => getMockShopAuctions(shop.id), [shop.id])

  return (
    <div className="space-y-6">
      {/* Tab Header Banner / Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600 dark:bg-rose-500/20">
            <Icon name="gavel" className="text-xl" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">Live & Upcoming Auctions</h2>
            <p className="text-xs text-muted">
              Bid on exclusive, authenticated items hosted by {shop.name}
            </p>
          </div>
        </div>

        {auctions.length > 0 && (
          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
            <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
            <span>{auctions.length} Live Session{auctions.length > 1 ? 's' : ''}</span>
          </div>
        )}
      </div>

      {/* Auction Grid or Empty State */}
      {auctions.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8">
          <EmptyState
            icon="gavel"
            title="No active auctions"
            description="This shop currently does not have any active or scheduled auction sessions. Please check back later or explore their available products!"
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {auctions.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} />
          ))}
        </div>
      )}
    </div>
  )
}

