import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ReviewDistribution, ReviewRating } from '@/types'
import { currentIntlLocale } from '@/utils/format'
import { hasShopReviews, STAR_LEVELS, summarizeReviewDistribution } from '@/utils/review'
import { StarDisplay } from './StarRating'

interface RatingSummaryProps {
  distribution: ReviewDistribution
  ratingAvg?: number
  reviewCount?: number
  selectedRating?: ReviewRating
  onSelectRating: (rating: ReviewRating | undefined) => void
  className?: string
}

export default function RatingSummary({
  distribution,
  ratingAvg,
  reviewCount,
  selectedRating,
  onSelectRating,
  className,
}: RatingSummaryProps) {
  const { t } = useTranslation('engagement')
  const summary = summarizeReviewDistribution(distribution)
  const total = summary.total > 0 ? summary.total : (reviewCount ?? 0)
  const hasReviews = hasShopReviews(total)
  const displayAvg = summary.total > 0 ? summary.average : (ratingAvg ?? 0)

  return (
    <div className={cn('rounded border border-line bg-surface p-4 sm:p-6', className)}>
      <div className="grid gap-6 md:grid-cols-[220px_minmax(0,1fr)] md:items-center">
        {/* Điểm trung bình (reviewCount = 0 thì hiện "No reviews yet", tuyệt đối không hiện 5.0) */}
        <div className="flex flex-col items-start gap-1.5 border-b border-line pb-4 md:border-r md:border-b-0 md:pr-6 md:pb-0">
          {hasReviews ? (
            <>
              <div className="flex items-baseline gap-1.5">
                <span className="text-3xl font-bold text-ink tabular-nums sm:text-4xl">
                  {displayAvg.toFixed(1)}
                </span>
                <span className="text-sm text-muted">{t('reviews.outOfFive')}</span>
              </div>
              <StarDisplay rating={displayAvg} size="md" />
              <p className="m-0 text-xs text-muted tabular-nums">
                {t('reviews.totalReviews', {
                  count: total,
                  formattedCount: total.toLocaleString(currentIntlLocale()),
                })}
              </p>
            </>
          ) : (
            <div className="flex items-center gap-3 py-2">
              <span className="flex size-11 shrink-0 items-center justify-center rounded bg-amber/10 text-amber">
                <Star className="size-6" />
              </span>
              <p className="m-0 text-sm font-semibold text-muted">{t('shopRating.noReviewsYet')}</p>
            </div>
          )}
        </div>

        {/* Phân bố 5 → 1 sao */}
        <div className="flex flex-col gap-2">
          {summary.rows.map((row) => {
            const active = selectedRating === row.rating
            return (
              <button
                key={row.rating}
                type="button"
                onClick={() => onSelectRating(active ? undefined : row.rating)}
                className={cn(
                  'group flex w-full cursor-pointer items-center gap-3 rounded px-2 py-1 text-left text-xs transition-colors hover:bg-canvas',
                  active && 'bg-brand-tint/60 font-semibold text-action',
                )}
              >
                <span className="inline-flex w-10 shrink-0 items-center gap-1 tabular-nums">
                  <span>{row.rating}</span>
                  <Star className="size-3.5 fill-amber text-amber" />
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-amber transition-all duration-300"
                    style={{ width: `${row.percent}%` }}
                  />
                </div>
                <span className="w-12 shrink-0 text-right text-muted tabular-nums">
                  {row.count.toLocaleString(currentIntlLocale())}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Bộ lọc nhanh theo số sao */}
      {hasReviews && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => onSelectRating(undefined)}
            className={cn(
              'h-8 cursor-pointer rounded border px-3 text-xs font-medium transition-colors',
              selectedRating === undefined
                ? 'border-action bg-brand-tint font-semibold text-action'
                : 'border-line bg-surface text-ink hover:border-action/50',
            )}
          >
            {t('reviews.filterAll')}
          </button>
          {STAR_LEVELS.map((star) => {
            const active = selectedRating === star
            const count = distribution[star] ?? 0
            return (
              <button
                key={star}
                type="button"
                onClick={() => onSelectRating(active ? undefined : star)}
                className={cn(
                  'h-8 cursor-pointer rounded border px-3 text-xs font-medium tabular-nums transition-colors',
                  active
                    ? 'border-action bg-brand-tint font-semibold text-action'
                    : 'border-line bg-surface text-ink hover:border-action/50',
                )}
              >
                {t('reviews.filterStar', { star, count })}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
