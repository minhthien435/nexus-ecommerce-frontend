import { useState } from 'react'
import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useShopActions } from '@/hooks/useShopActions'
import './FeaturedProductsSection.css'

const LIMIT = 10
// Các tab lọc theo danh mục gốc (id trong seed categories.json / API categories)
const TABS = [
  { id: null, label: 'All' },
  { id: 'cat-electronics', label: 'Electronics' },
  { id: 'cat-handicrafts', label: 'Crafts & Art' },
  { id: 'cat-apparel', label: 'Fashion & Silk' },
  { id: 'cat-coffee-tea', label: 'Coffee & Tea' },
]

export default function FeaturedProductsSection() {
  const [categoryId, setCategoryId] = useState(null)
  const { data, error, loading, reload } = useAsync(
    () => landingApi.getFeaturedProducts({ categoryId, limit: LIMIT }),
    [categoryId],
  )
  const { addToCart } = useShopActions()

  return (
    <Section
      id="products"
      title="Featured Products"
      aside={
        <div className="tabs" role="tablist" aria-label="Filter by category">
          {TABS.map((tab) => (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={categoryId === tab.id}
              className={`tabs__item${categoryId === tab.id ? ' is-active' : ''}`}
              onClick={() => setCategoryId(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      }
      action={
        <Link to={ROUTES.search} className="section-link">
          View all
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
        <SectionEmpty message="No featured products in this category yet." />
      ) : (
        <div className={`card-grid${loading ? ' is-refreshing' : ''}`} aria-busy={loading}>
          {data.items.map((product) => (
            <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
          ))}
        </div>
      )}
    </Section>
  )
}
