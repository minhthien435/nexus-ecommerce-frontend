import { useTranslation } from 'react-i18next'
import { landingApi } from '@/api'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import FlashCountdown from '@/components/flashDeal/FlashCountdown'
import FlashDealCard from '@/components/flashDeal/FlashDealCard'
import { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'

const LIMIT = 4

// Khối Flash Deals ở Home (FE-FD-01): 4 deal của đợt đang chạy (GET /flash-deals/active) + đồng hồ tới giờ kết thúc.
// Không có đợt nào đang chạy: hiện trạng thái trống, ẩn đồng hồ (không phải lỗi)
export default function FlashDealsSection() {
  const { t } = useTranslation('home')
  const { data, error, reload } = useAsync(() => landingApi.getFlashDeals({ limit: LIMIT }), [])

  return (
    <Section
      id="deals"
      title={t('flashDeals.title')}
      icon="bolt"
      iconClassName="text-price"
      aside={data?.endTime && data.items.length > 0 && <FlashCountdown to={data.endTime} label={t('flash.saleEndsIn', { ns: 'catalog' })} />}
      action={<SectionLink to={ROUTES.flashDeals}>{t('flashDeals.viewAll')}</SectionLink>}
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : !data ? (
        <CardGrid columns={4}>
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : data.items.length === 0 ? (
        <SectionEmpty icon="bolt" message={t('flashDeals.empty')} />
      ) : (
        <CardGrid columns={4}>
          {data.items.map((deal) => (
            <FlashDealCard key={deal.flashDealItemId} deal={deal} />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
