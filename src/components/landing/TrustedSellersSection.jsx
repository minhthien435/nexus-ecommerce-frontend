import { Link } from 'react-router'
import { landingApi } from '@/api'
import Section, { SectionEmpty, SectionError } from '@/components/common/Section'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { formatCompact } from '@/utils/format'
import './TrustedSellersSection.css'

const LIMIT = 4

function SellerCard({ seller }) {
  return (
    <article className="seller-card">
      <header className="seller-card__header">
        {seller.avatarUrl ? (
          <img className="seller-card__avatar" src={seller.avatarUrl} alt="" width="48" height="48" loading="lazy" />
        ) : (
          <span className="seller-card__avatar seller-card__avatar--initials" aria-hidden="true">
            {seller.initials}
          </span>
        )}
        <div className="seller-card__name">
          <h3>
            {seller.shopName}
            <span className="material-symbols-outlined" aria-label="Verified seller">
              verified
            </span>
          </h3>
          <span className="badge badge--soft">{seller.badge}</span>
        </div>
      </header>

      <dl className="seller-card__stats">
        <div>
          <dt>Reputation</dt>
          <dd className="is-positive">{seller.positiveRate}% positive</dd>
        </div>
        <div>
          <dt>Rating</dt>
          <dd>
            {seller.rating.toFixed(1)} <span className="seller-card__star">★</span> ({formatCompact(seller.reviewCount)}{' '}
            reviews)
          </dd>
        </div>
        <div>
          <dt>Response</dt>
          <dd>{seller.responseRate}</dd>
        </div>
      </dl>

      <Link to={ROUTES.shop(seller.id)} className="btn btn-secondary btn-sm seller-card__cta">
        Visit shop
      </Link>
    </article>
  )
}

function SellerCardSkeleton() {
  return (
    <div className="seller-card" aria-hidden="true">
      <div className="seller-card__header">
        <div className="skeleton seller-card__avatar" />
        <div className="seller-card__name" style={{ flex: 1 }}>
          <div className="skeleton" style={{ height: 16, width: '80%' }} />
          <div className="skeleton" style={{ height: 16, width: '40%' }} />
        </div>
      </div>
      <div className="skeleton" style={{ height: 64 }} />
      <div className="skeleton" style={{ height: 32 }} />
    </div>
  )
}

export default function TrustedSellersSection() {
  const { data, error, loading, reload } = useAsync(() => landingApi.getTrustedSellers({ limit: LIMIT }), [])

  return (
    <Section
      id="sellers"
      title="Top Rated & Trusted Sellers"
      badge={
        <span className="badge badge--soft">
          <span className="material-symbols-outlined" aria-hidden="true" style={{ fontSize: 14 }}>
            verified
          </span>
          Nexus Verified Guarantee
        </span>
      }
    >
      {error ? (
        <SectionError error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="seller-grid">
          {Array.from({ length: LIMIT }, (_, i) => (
            <SellerCardSkeleton key={i} />
          ))}
        </div>
      ) : data.length === 0 ? (
        <SectionEmpty icon="storefront" message="No trusted sellers yet." />
      ) : (
        <div className="seller-grid">
          {data.map((seller) => (
            <SellerCard key={seller.id} seller={seller} />
          ))}
        </div>
      )}
    </Section>
  )
}
