import { useTranslation } from 'react-i18next'
import EmptyState from '@/components/common/EmptyState'
import Icon from '@/components/common/Icon'
import { currentIntlLocale } from '@/utils/format'
import type { ShopProfile } from '@/types'

interface ShopReviewsTabProps {
  shop: ShopProfile
}

export default function ShopReviewsTab({ shop }: ShopReviewsTabProps) {
  const { t } = useTranslation('shop')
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
                {t('reviews.basedOnReviews', {
                  count: shop.reviewCount,
                  formattedCount: shop.reviewCount.toLocaleString(currentIntlLocale()),
                })}
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* 2. Empty State / Under Development Placeholder */}
      <div className="rounded-xl border border-line bg-surface p-8 shadow-xs">
        <EmptyState
          icon="star"
          title={t('reviews.comingSoonTitle')}
          description={
            <span className="block space-y-1">
              <span>
                {t('reviews.comingSoonDesc', { name: shop.name })}
              </span>
              <span className="block text-xs text-muted">
                {t('reviews.comingSoonNote', { score: shop.reputationScore })}
              </span>
            </span>
          }
        />
      </div>
    </div>
  )
}
