import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { reviewsApi, sellerShopApi } from '@/api'
import EmptyState from '@/components/common/EmptyState'
import Pagination from '@/components/common/Pagination'
import { SectionError } from '@/components/common/Section'
import RatingSummary from '@/components/review/RatingSummary'
import ReviewList from '@/components/review/ReviewList'
import { Button } from '@/components/ui/button'
import { useAsync } from '@/hooks/useAsync'
import { useAuth } from '@/hooks/useAuth'
import type { ReviewRating, ReviewReplyResult, ShopProfile } from '@/types'
import { hasShopReviews, normalizeReviewDistribution } from '@/utils/review'

const PAGE_LIMIT = 10

interface ShopReviewsTabProps {
  shop: ShopProfile
  isOwnShop?: boolean
}

export default function ShopReviewsTab({ shop, isOwnShop: isOwnShopProp }: ShopReviewsTabProps) {
  const { t } = useTranslation('engagement')
  const { user } = useAuth()
  const isSeller = Boolean(user?.roles.includes('SELLER'))
  const shouldFetchMyShop = isOwnShopProp === undefined && isSeller
  const myShop = useAsync(
    () => (shouldFetchMyShop ? sellerShopApi.getMyShop() : Promise.resolve(null)),
    [shouldFetchMyShop, user?.id],
  )
  const isOwnShop =
    isOwnShopProp ??
    Boolean(
      isSeller &&
        !myShop.loading &&
        (myShop.data?.id === shop.id || (Boolean(myShop.data?.slug) && myShop.data?.slug === shop.slug)),
    )

  const [selectedRating, setSelectedRating] = useState<ReviewRating | undefined>(undefined)
  const [page, setPage] = useState(1)
  const [repliesById, setRepliesById] = useState<Record<string, ReviewReplyResult>>({})

  const shopRef = shop.slug || shop.id
  const query = useAsync(
    () => reviewsApi.getShopReviews(shopRef, { rating: selectedRating, page, limit: PAGE_LIMIT }),
    [shopRef, selectedRating, page],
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
    : shop.reviewCount
  const anyReviews = hasShopReviews(totalUnfiltered)

  if (query.error) {
    return <SectionError error={query.error} onRetry={query.reload} />
  }

  if (!data && query.loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="skeleton h-32 w-full rounded" />
        <div className="skeleton h-28 w-full rounded" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <RatingSummary
        distribution={distribution}
        ratingAvg={shop.ratingAvg}
        reviewCount={totalUnfiltered}
        selectedRating={selectedRating}
        onSelectRating={handleSelectRating}
      />

      {!anyReviews ? (
        <div className="rounded border border-line bg-surface p-8">
          <EmptyState
            icon="star"
            title={t('reviews.emptyTitle')}
            description={t('reviews.emptyShopDesc', { name: shop.name })}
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
            shopName={shop.name}
            canReply={isOwnShop}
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
    </div>
  )
}
