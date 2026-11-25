import { useState } from 'react'
import { Store } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import UserAvatar from '@/components/common/UserAvatar'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import type { ProductReviewItem, ReviewReplyResult, ShopReviewItem } from '@/types'
import { formatDateTime } from '@/utils/format'
import ReviewReplyForm from './ReviewReplyForm'
import { StarDisplay } from './StarRating'

type AnyReviewItem = ProductReviewItem | ShopReviewItem

function isShopReview(item: AnyReviewItem): item is ShopReviewItem {
  return 'productSlug' in item && Boolean(item.productName)
}

interface ReviewListProps {
  items: AnyReviewItem[]
  shopName?: string
  canReply?: boolean
  onReplied?: (result: ReviewReplyResult) => void
}

export default function ReviewList({ items, shopName, canReply = false, onReplied }: ReviewListProps) {
  const { t } = useTranslation('engagement')
  const [previewImage, setPreviewImage] = useState<string | null>(null)

  return (
    <>
      <ul className="m-0 list-none divide-y divide-line rounded border border-line bg-surface p-0">
        {items.map((item) => {
          const buyerName = item.buyerName?.trim() || t('reviews.anonymousBuyer')
          return (
            <li key={item.id} className="flex flex-col gap-3 p-4 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar fullName={buyerName} avatarUrl={item.buyerAvatarUrl} size="md" />
                  <div className="min-w-0">
                    <p className="m-0 truncate text-sm font-semibold text-ink">{buyerName}</p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <StarDisplay rating={item.rating} size="xs" />
                      <span className="text-xs text-muted tabular-nums">{formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Ở trang Shop: hiện sản phẩm mà khách đã đánh giá */}
              {isShopReview(item) && (
                <Link
                  to={item.productSlug ? ROUTES.product(item.productSlug) : '#'}
                  className="inline-flex max-w-full items-center gap-2 self-start rounded border border-line bg-canvas px-2.5 py-1.5 text-xs text-ink transition-colors hover:border-action hover:text-action"
                >
                  <img
                    src={item.productImageUrl || FALLBACK_PRODUCT_IMAGE}
                    alt=""
                    loading="lazy"
                    className="size-7 shrink-0 rounded border border-line bg-white object-cover"
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                        e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                      }
                    }}
                  />
                  <span className="text-muted">{t('reviews.productLabel')}</span>
                  <span className="truncate font-medium">{item.productName}</span>
                </Link>
              )}

              {item.comment && (
                <p className="m-0 text-sm leading-relaxed whitespace-pre-line text-ink">{item.comment}</p>
              )}

              {item.imageUrls.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {item.imageUrls.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setPreviewImage(url)}
                      className="size-16 cursor-pointer overflow-hidden rounded border border-line bg-canvas transition-colors hover:border-action sm:size-20"
                    >
                      <img
                        src={url}
                        alt={t('reviews.photoAlt', { index: idx + 1 })}
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}

              {/* Phản hồi của shop (chỉ 1 lần) hoặc nút Reply cho chủ shop */}
              {item.sellerReply ? (
                <div className="rounded border border-line bg-canvas p-3 sm:p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-action">
                      <Store className="size-3.5 shrink-0" />
                      {shopName ? t('reviews.sellerReplyNamed', { name: shopName }) : t('reviews.sellerReplyTitle')}
                    </span>
                    {item.sellerRepliedAt && (
                      <span className="text-[11px] text-muted tabular-nums">
                        {formatDateTime(item.sellerRepliedAt)}
                      </span>
                    )}
                  </div>
                  <p className="m-0 mt-1.5 text-sm leading-relaxed whitespace-pre-line text-ink">
                    {item.sellerReply}
                  </p>
                </div>
              ) : canReply && onReplied ? (
                <ReviewReplyForm reviewId={item.id} onReplied={onReplied} />
              ) : null}
            </li>
          )
        })}
      </ul>

      <Dialog open={Boolean(previewImage)} onOpenChange={(open) => !open && setPreviewImage(null)}>
        <DialogContent className="max-w-2xl p-3 sm:p-4">
          <DialogHeader className="sr-only">
            <DialogTitle>{t('reviews.previewTitle')}</DialogTitle>
          </DialogHeader>
          {previewImage && (
            <img
              src={previewImage}
              alt={t('reviews.previewTitle')}
              className="max-h-[80vh] w-full rounded object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
