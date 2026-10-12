import { landingApi } from '@/api'
import Section, { CardGrid, SectionEmpty, SectionError, SectionLink } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCountdown } from '@/hooks/useCountdown'

const LIMIT = 4

// Đồng hồ flash sale dạng 3 ô giờ / phút / giây
function FlashCountdown({ endTime }: { endTime: string }) {
  const remaining = useCountdown(endTime)
  const parts = [Math.floor(remaining / 3600), Math.floor((remaining % 3600) / 60), remaining % 60]
  return (
    <span className="inline-flex items-center gap-1" aria-label="Flash sale ends in">
      {parts.map((value, i) => (
        <span
          key={i}
          className="min-w-7 rounded bg-ink px-1 py-0.5 text-center text-[13px] font-bold text-white tabular-nums"
        >
          {String(value).padStart(2, '0')}
        </span>
      ))}
    </span>
  )
}

export default function FlashDealsSection() {
  const { data, error, reload } = useAsync(() => landingApi.getFlashDeals({ limit: LIMIT }), [])

  return (
    <Section
      id="deals"
      title="Flash Deals"
      icon="bolt"
      iconClassName="text-price"
      aside={data && <FlashCountdown endTime={data.endTime} />}
      action={<SectionLink to={ROUTES.search}>View all deals</SectionLink>}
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
        <SectionEmpty icon="bolt" message="No flash deals right now." />
      ) : (
        <CardGrid columns={4}>
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} variant="deal" />
          ))}
        </CardGrid>
      )}
    </Section>
  )
}
