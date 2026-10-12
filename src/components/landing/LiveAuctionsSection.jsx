import { landingApi } from '@/api'
import AuctionCard from '@/components/auction/AuctionCard'
import Badge from '@/components/common/Badge'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'

const LIMIT = 5

export default function LiveAuctionsSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: LIMIT }), [])
  const { placeBid } = useShopActions()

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
      ) : loading && !data ? (
        <CardGrid>
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : data.items.length === 0 ? (
        <SectionEmpty icon="gavel" message="No live auctions right now. Check back soon!" />
      ) : (
        <CardGrid>
          {data.items.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} onPlaceBid={placeBid} />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
