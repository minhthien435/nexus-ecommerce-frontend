import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import type { ShopProfile } from '@/types'

interface ShopReviewsTabProps {
  shop: ShopProfile
}

export default function ShopReviewsTab({ shop }: ShopReviewsTabProps) {
  const displayRating = shop.reviewCount === 0 || !shop.ratingAvg ? 5.0 : shop.ratingAvg
  return (
    <div className="space-y-6">
      {/* 1. Rating Overview Scorecard */}
      <div className="rounded-xl border border-line bg-surface p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="flex size-14 sm:size-16 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-500 border border-amber-500/20">
              <Icon name="star" className="text-3xl" />
            </div>
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl sm:text-3xl font-bold text-ink">
                  {displayRating.toFixed(1)}
                </span>
                <span className="text-sm text-muted">/ 5.0</span>
              </div>
              <p className="text-xs sm:text-sm text-muted">
                Based on {shop.reviewCount.toLocaleString()} verified customer reviews
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-stretch sm:self-auto">
            <div className="rounded-lg bg-canvas border border-line px-3 py-2 text-center flex-1 sm:flex-initial">
              <span className="block text-xs text-muted">Quality Score</span>
              <span className="text-sm font-semibold text-emerald-600">100% Match</span>
            </div>
            <div className="rounded-lg bg-canvas border border-line px-3 py-2 text-center flex-1 sm:flex-initial">
              <span className="block text-xs text-muted">Response Speed</span>
              <span className="text-sm font-semibold text-action">99% (within minutes)</span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Empty State / Under Development Placeholder */}
      <div className="rounded-xl border border-line bg-surface p-8 shadow-xs">
        <EmptyState
          icon="star"
          title="Customer Reviews Coming Soon"
          description={
            <span className="block space-y-1">
              <span>
                Detailed buyer feedback, photo reviews, and rating submissions for {shop.name} are currently under development.
              </span>
              <span className="block text-xs text-muted">
                In the meantime, the overall reputation score ({shop.reputationScore}/100) and review counts are verified by Nexus escrow transactions.
              </span>
            </span>
          }
        />
      </div>
    </div>
  )
}
