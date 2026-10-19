import { useContext } from 'react'
import { landingApi } from '@/api'
import AuctionCard from '@/components/auction/AuctionCard'
import Badge from '@/components/common/Badge'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'
import { applyAuctionFilters, HomeAuctionFiltersContext } from './auctionFilters'

const LIMIT = 5
// Lấy dư để còn đủ thẻ sau khi lọc ở thanh bên Home (Auction Filters)
const FETCH_LIMIT = 30

export default function LiveAuctionsSection() {
  const { data, error, reload } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: FETCH_LIMIT }), [])
  const { placeBid } = useShopActions()
  const { filters } = useContext(HomeAuctionFiltersContext)
  const filtered = filters.endingSoon || filters.verifiedOnly
  const items = data ? applyAuctionFilters(data.items, filters).slice(0, LIMIT) : []

  return (
    <Section
      id="auctions"
      title="Live Auctions"
      badge={
        <Badge variant="live">
          <span className="live-dot bg-white" />
          LIVE NOW
        </Badge>
      }
      action={<SectionLink to={ROUTES.auctions}>View all{data ? ` (${data.meta.totalItems})` : ''}</SectionLink>}
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <CardGrid>
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : items.length === 0 ? (
        <SectionEmpty
          icon="gavel"
          message={filtered ? 'No live auctions match these filters.' : 'No live auctions right now. Check back soon!'}
        />
      ) : (
        <CardGrid>
          {items.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} onPlaceBid={placeBid} />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
