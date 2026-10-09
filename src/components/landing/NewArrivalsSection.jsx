import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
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
      badge={<span className="badge badge--new">JUST IN</span>}
      action={
        <Link to={`${ROUTES.search}?sort=newest`} className="section-link">
          View all new
          <span className="material-symbols-outlined" aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      }
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="card-grid card-grid--4">
          {Array.from({ length: LIMIT }, (_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <SectionEmpty message="No new arrivals this week." />
      ) : (
        <div className="card-grid card-grid--4">
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} variant="new" onAddToCart={addToCart} />
          ))}
        </div>
      )}
    </Section>
  )
}
