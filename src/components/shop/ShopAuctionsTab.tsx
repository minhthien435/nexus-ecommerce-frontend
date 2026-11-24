import { useTranslation } from 'react-i18next'
import { useAsync } from '@/hooks/useAsync'
import { shopsApi } from '@/api'
import AuctionCard from '@/components/auction/AuctionCard'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import NexusLoader from '@/components/common/NexusLoader'
import type { Auction, ShopAuction, ShopProfile } from '@/types'

interface ShopAuctionsTabProps {
  shop: ShopProfile
}

const toCardAuction = (sa: ShopAuction): Auction => ({
  id: sa.id,
  status: 'LIVE',
  product: {
    name: sa.title,
    slug: sa.productSlug,
    imageUrl: sa.imageUrl || '',
    categoryId: '',
  },
  seller: { id: '', shopName: '', trustLevel: 'STANDARD', reputationScore: 0 },
  startPrice: sa.startPrice,
  currentPrice: sa.currentPrice,
  bidStep: sa.bidIncrement,
  minNextBid: sa.currentPrice + sa.bidIncrement,
  bidCount: 0,
  bidderCount: 0,
  highestBidderId: null,
  highestBidderMasked: null,
  isSpotlight: false,
  startTime: sa.startsAt,
  endTime: sa.endsAt,
})

export default function ShopAuctionsTab({ shop }: ShopAuctionsTabProps) {
  const { t } = useTranslation('shop')
  const { data: rawAuctions = [], loading } = useAsync(() => shopsApi.getShopAuctions(shop.id), [shop.id])

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <NexusLoader />
      </div>
    )
  }

  const list = (rawAuctions ?? []).map(toCardAuction)

  return (
    <div className="space-y-6">
      {/* Tab Header Banner / Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
            <Icon name="gavel" className="text-xl" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">{t('auctions.title')}</h2>
            <p className="text-xs text-muted">
              {t('auctions.subtitle', { name: shop.name })}
            </p>
          </div>
        </div>

        {list.length > 0 && (
          <div className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 border border-rose-200">
            <span className="size-2 rounded-full bg-rose-500 animate-pulse" />
            <span>{t('auctions.liveSessions', { count: list.length })}</span>
          </div>
        )}
      </div>

      {/* Auction Grid or Empty State */}
      {list.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-8">
          <EmptyState
            icon="gavel"
            title={t('auctions.emptyTitle')}
            description={t('auctions.emptyDesc')}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {list.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} />
          ))}
        </div>
      )}
    </div>
  )
}
