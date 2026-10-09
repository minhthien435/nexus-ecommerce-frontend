import { Link } from 'react-router'
import { landingApi } from '@/api'
import AuctionCard from '@/components/auction/AuctionCard'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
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
        <span className="badge badge--live">
          <span className="live-dot" style={{ background: '#fff' }} />
          LIVE NOW
        </span>
      }
      action={
        <Link to={ROUTES.auctions} className="section-link">
          View all{data ? ` (${data.meta.totalItems})` : ''}
          <span className="material-symbols-outlined" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      }
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="card-grid">
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <SectionEmpty icon="gavel" message="No live auctions right now. Check back soon!" />
      ) : (
        <div className="card-grid">
          {data.items.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} onPlaceBid={placeBid} />
          ))}
        </div>
      )}
    </Section>
  )
}
