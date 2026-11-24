import { useTranslation } from 'react-i18next'
import { useContext } from 'react'
import { isSampleData, landingApi } from '@/api'
import AuctionCard from '@/components/auction/AuctionCard'
import Badge from '@/components/common/Badge'
import SampleDataNote from '@/components/common/SampleDataNote'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'
import { applyAuctionFilters, HomeAuctionFiltersContext } from './auctionFilters'

const LIMIT = 5
// Lấy dư để còn đủ thẻ sau khi lọc ở thanh bên Home (Auction Filters). Cùng limit với thanh bên
// (HomeSidebar) để 2 khối dùng chung 1 request (landingApi.getAuctions nhớ theo tham số)
const FETCH_LIMIT = 100

export default function LiveAuctionsSection() {
  const { data, error, reload } = useAsync(() => landingApi.getAuctions({ status: 'LIVE', limit: FETCH_LIMIT }), [])
  const { t } = useTranslation('home')
  const { placeBid } = useShopActions()
  const { filters } = useContext(HomeAuctionFiltersContext)
  const filtered = filters.endingSoon || filters.verifiedOnly
  const items = data ? applyAuctionFilters(data.items, filters).slice(0, LIMIT) : []

  return (
    <Section
      id="auctions"
      title={t('liveAuctions.title')}
      badge={
        <Badge variant="live">
          <span className="live-dot bg-white" />
          {t('liveAuctions.liveNow')}
        </Badge>
      }
      action={<SectionLink to={ROUTES.auctions}>{data ? t('liveAuctions.viewAllCount', { count: data.meta.totalItems }) : t('actions.viewAll', { ns: 'common' })}</SectionLink>}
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
          message={filtered ? t('liveAuctions.emptyFiltered') : t('liveAuctions.empty')}
        />
      ) : (
        <>
          {isSampleData('auctions') && <SampleDataNote subject="auction" className="mb-3" />}
          <CardGrid>
            {items.map((auction) => (
              <AuctionCard key={auction.id} auction={auction} onPlaceBid={placeBid} />
            ))}
          </CardGrid>
        </>
      )}
    </Section>
  )
}
