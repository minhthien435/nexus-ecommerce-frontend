import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'
import './FlashDealsSection.css'

const LIMIT = 4

// Đồng hồ flash sale dạng 3 ô giờ / phút / giây
function FlashCountdown({ endTime }) {
  const remaining = useCountdown(endTime)
  const parts = [Math.floor(remaining / 3600), Math.floor((remaining % 3600) / 60), remaining % 60]
  return (
    <span className="flash-countdown" aria-label="Flash sale ends in">
      {parts.map((value, i) => (
        <span key={i} className="flash-countdown__box">
          {String(value).padStart(2, '0')}
        </span>
      ))}
    </span>
  )
}

export default function FlashDealsSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getFlashDeals({ limit: LIMIT }), [])

  return (
    <Section
      id="deals"
      title="Flash Deals"
      icon="bolt"
      aside={data && <FlashCountdown endTime={data.endTime} />}
      action={
        <Link to={ROUTES.search} className="section-link">
          View all deals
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
        <SectionEmpty icon="bolt" message="No flash deals right now." />
      ) : (
        <div className="card-grid card-grid--4">
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} variant="deal" />
          ))}
        </div>
      )}
    </Section>
  )
}
