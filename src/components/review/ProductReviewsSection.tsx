import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { reviewsApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import { Button } from '@/components/ui/button'
import { useAsync } from '@/hooks/useAsync'
import type { ReviewRating, ReviewReplyResult } from '@/types'
import { hasShopReviews, normalizeReviewDistribution } from '@/utils/review'
import RatingSummary from './RatingSummary'
import ReviewList from './ReviewList'

const PAGE_LIMIT = 10

interface ProductReviewsSectionProps {
  productSlug: string
  productRating: number
  productReviewCount: number
  shopName?: string
  canReply?: boolean
}

export default function ProductReviewsSection({
  productSlug,
  productRating,
  productReviewCount,
  shopName,
  canReply = false,
}: ProductReviewsSectionProps) {
  const { t } = useTranslation('engagement')
  const [selectedRating, setSelectedRating] = useState<ReviewRating | undefined>(undefined)
  const [page, setPage] = useState(1)
  const [repliesById, setRepliesById] = useState<Record<string, ReviewReplyResult>>({})

  const query = useAsync(
    () => reviewsApi.getProductReviews(productSlug, { rating: selectedRating, page, limit: PAGE_LIMIT }),
    [productSlug, selectedRating, page],
  )

  const handleSelectRating = (next: ReviewRating | undefined) => {
    setSelectedRating(next)
    setPage(1)
  }

  const handleReplied = (result: ReviewReplyResult) => {
    setRepliesById((prev) => ({ ...prev, [result.id]: result }))
  }

  const data = query.data
  const distribution = data ? data.distribution : normalizeReviewDistribution(null)
  const items = (data?.items ?? []).map((item) => {
    const localReply = repliesById[item.id]
    return localReply
      ? { ...item, sellerReply: localReply.sellerReply, sellerRepliedAt: localReply.sellerRepliedAt }
      : item
  })

  const totalUnfiltered = data
    ? Object.values(data.distribution).reduce((sum, n) => sum + n, 0)
    : productReviewCount
  const anyReviews = hasShopReviews(totalUnfiltered)

  return (
    <section aria-labelledby="product-reviews-title" className="flex flex-col gap-4">
      <h2 id="product-reviews-title" className="m-0 text-lg font-semibold text-ink">
        {t('reviews.sectionTitle')}
      </h2>

      {query.error ? (
        <SectionError error={query.error} onRetry={query.reload} />
      ) : !data && query.loading ? (
        <div className="rounded border border-line bg-surface p-6 space-y-4" aria-busy="true">
          <div className="skeleton h-20 w-full" />
          <div className="skeleton h-24 w-full" />
        </div>
      ) : (
        <>
          <RatingSummary
            distribution={distribution}
            ratingAvg={productRating}
            reviewCount={totalUnfiltered}
            selectedRating={selectedRating}
            onSelectRating={handleSelectRating}
          />

          {!anyReviews ? (
            <div className="rounded border border-line bg-surface p-8">
              <EmptyState
                icon="star"
                title={t('reviews.emptyTitle')}
                description={t('reviews.emptyProductDesc')}
              />
            </div>
          ) : items.length === 0 && selectedRating !== undefined ? (
            <div className="rounded border border-line bg-surface p-8">
              <EmptyState
                icon="star"
                title={t('reviews.emptyFilteredTitle', { star: selectedRating })}
                description={t('reviews.emptyFilteredDesc')}
                action={
                  <Button type="button" variant="secondary" size="sm" onClick={() => handleSelectRating(undefined)}>
                    {t('reviews.clearFilter')}
                  </Button>
                }
              />
            </div>
          ) : items.length > 0 ? (
            <>
              <ReviewList
                items={items}
                shopName={shopName}
                canReply={canReply}
                onReplied={handleReplied}
              />
              {data && (
                <Pagination
                  meta={{
                    page: data.meta.page,
                    totalPages: data.meta.totalPages,
                    hasNextPage: data.meta.page < data.meta.totalPages,
                    hasPrevPage: data.meta.page > 1,
                  }}
                  onPageChange={setPage}
                />
              )}
            </>
          ) : null}
        </>
      )}
    </section>
  )
}
