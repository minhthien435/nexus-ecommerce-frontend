import { useTranslation } from 'react-i18next'
import { landingApi } from '@/api'
import Badge from '@/components/common/Badge'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'

const LIMIT = 4

export default function NewArrivalsSection() {
  const { data, error, reload } = useAsync(() => landingApi.getNewArrivals({ limit: LIMIT }), [])
  const { t } = useTranslation('home')
  const { addToCart } = useShopActions()

  return (
    <Section
      id="new-arrivals"
      title={t('newArrivals.title')}
      badge={<Badge variant="new">{t('newArrivals.justIn')}</Badge>}
      action={<SectionLink to={`${ROUTES.search}?sort=newest`}>{t('newArrivals.viewAll')}</SectionLink>}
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
        <SectionEmpty message={t('newArrivals.empty')} />
      ) : (
        <CardGrid columns={4}>
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} variant="new" onAddToCart={addToCart} />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
