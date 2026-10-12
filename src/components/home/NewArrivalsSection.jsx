import { landingApi } from '@/api'
import Badge from '@/components/common/Badge'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'

const LIMIT = 4

export default function NewArrivalsSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getNewArrivals({ limit: LIMIT }), [])
  const { addToCart } = useShopActions()

  return (
    <Section
      id="new-arrivals"
      title="New Arrivals"
      badge={<Badge variant="new">JUST IN</Badge>}
      action={<SectionLink to={`${ROUTES.search}?sort=newest`}>View all new</SectionLink>}
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <CardGrid columns={4}>
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </CardGrid>
      ) : data.items.length === 0 ? (
        <SectionEmpty message="No new arrivals this week." />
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
