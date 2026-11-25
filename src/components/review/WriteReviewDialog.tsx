import { useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { reviewsApi, toApiError } from '@/api'
import ImageDropzone from '@/components/common/ImageDropzone'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useToast } from '@/hooks/useToast'
import type { CreatedProductReview, OrderItem, ReviewRating } from '@/types'
import {
  isValidReviewImageUrl,
  REVIEW_COMMENT_MAX_LENGTH,
  REVIEW_MAX_IMAGES,
  validateCreateReviewInput,
} from '@/utils/review'
import { StarPicker } from './StarRating'

interface WriteReviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  orderCode: string
  item: OrderItem | null
  onCreated: (review: CreatedProductReview) => void
  onAlreadyReviewed?: (orderItemId: string) => void
}

export default function WriteReviewDialog({
  open,
  onOpenChange,
  orderCode,
  item,
  onCreated,
  onAlreadyReviewed,
}: WriteReviewDialogProps) {
  return (
    <Dialog open={open && Boolean(item)} onOpenChange={onOpenChange}>
      {item && (
        <WriteReviewForm
          key={item.id}
          orderCode={orderCode}
          item={item}
          onClose={() => onOpenChange(false)}
          onCreated={onCreated}
          onAlreadyReviewed={onAlreadyReviewed}
        />
      )}
    </Dialog>
  )
}

function WriteReviewForm({
  orderCode,
  item,
  onClose,
  onCreated,
  onAlreadyReviewed,
}: {
  orderCode: string
  item: OrderItem
  onClose: () => void
  onCreated: (review: CreatedProductReview) => void
  onAlreadyReviewed?: (orderItemId: string) => void
}) {
  const { t } = useTranslation('engagement')
  const { showToast } = useToast()
  const [rating, setRating] = useState<ReviewRating>(5)
  const [comment, setComment] = useState('')
  const [imageUrls, setImageUrls] = useState<string[]>([])
  const [showUrlField, setShowUrlField] = useState(false)
  const [manualUrl, setManualUrl] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const remainingSlots = Math.max(0, REVIEW_MAX_IMAGES - imageUrls.length)
  const trimmedCommentLen = comment.trim().length

  const handleAddManualUrl = () => {
    const clean = manualUrl.trim()
    if (!clean || imageUrls.length >= REVIEW_MAX_IMAGES) return
    if (!isValidReviewImageUrl(clean)) {
      setFormError(t('reviews.validation.INVALID_IMAGE_URL'))
      return
    }
    setFormError(null)
    setImageUrls((prev) => [...prev, clean].slice(0, REVIEW_MAX_IMAGES))
    setManualUrl('')
  }

  const handleRemoveImage = (index: number) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== index))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return

    const check = validateCreateReviewInput({
      rating,
      comment,
      imageUrls,
    })

    if (!check.valid) {
      if (check.error === 'INVALID_RATING') {
        setFormError(t('reviews.validation.INVALID_RATING'))
      } else if (check.error === 'COMMENT_TOO_LONG') {
        setFormError(t('reviews.validation.COMMENT_TOO_LONG', { max: REVIEW_COMMENT_MAX_LENGTH }))
      } else if (check.error === 'TOO_MANY_IMAGES') {
        setFormError(t('reviews.validation.TOO_MANY_IMAGES', { max: REVIEW_MAX_IMAGES }))
      } else {
        setFormError(t('reviews.validation.INVALID_IMAGE_URL'))
      }
      return
    }

    setSubmitting(true)
    setFormError(null)
    try {
      const created = await reviewsApi.createReview({
        orderItemId: item.id,
        ...check.normalized,
      })
      showToast({
        type: 'success',
        title: t('reviews.submittedTitle'),
        message: t('reviews.submittedDesc'),
      })
      onCreated(created)
      onClose()
    } catch (err) {
      const apiErr = toApiError(err)
      if (apiErr.errorCode === 'REVIEW_ALREADY_EXISTS') {
        showToast({
          type: 'error',
          title: t('reviews.submitFailedTitle'),
          message: apiErr.message,
        })
        onAlreadyReviewed?.(item.id)
        onClose()
        return
      }
      setFormError(apiErr.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <DialogContent className="max-w-lg">
      <DialogHeader>
        <DialogTitle>{t('reviews.dialogTitle')}</DialogTitle>
        <DialogDescription>{t('reviews.dialogDesc', { code: orderCode })}</DialogDescription>
      </DialogHeader>

      <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {/* Món hàng đang đánh giá */}
        <div className="flex items-center gap-3 rounded border border-line bg-canvas p-3">
          <img
            src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
            alt=""
            className="size-14 shrink-0 rounded border border-line bg-white object-cover"
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
              }
            }}
          />
          <div className="min-w-0 flex-1">
            <p className="m-0 line-clamp-2 text-sm font-medium text-ink">{item.productName}</p>
            {item.variant && <p className="m-0 mt-0.5 text-xs text-muted">{item.variant}</p>}
          </div>
        </div>

        {/* Chọn 1–5 sao */}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-ink">
            {t('reviews.ratingLabel')} <span className="text-danger">*</span>
          </span>
          <StarPicker value={rating} onChange={setRating} disabled={submitting} />
        </div>

        {/* Nhận xét <= 1000 ký tự */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label htmlFor="review-comment" className="text-[13px] font-semibold text-ink">
              {t('reviews.commentLabel')}{' '}
              <span className="font-normal text-muted">{t('reviews.commentOptional')}</span>
            </label>
            <span className="text-xs text-muted tabular-nums">
              {trimmedCommentLen}/{REVIEW_COMMENT_MAX_LENGTH}
            </span>
          </div>
          <textarea
            id="review-comment"
            rows={4}
            maxLength={REVIEW_COMMENT_MAX_LENGTH}
            value={comment}
            disabled={submitting}
            onChange={(e) => {
              setComment(e.target.value)
              if (formError) setFormError(null)
            }}
            placeholder={t('reviews.commentPlaceholder')}
            className="w-full rounded border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-action focus:outline-none"
          />
        </div>

        {/* Upload <= 5 ảnh */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-ink">
              {t('reviews.photosLabel', { count: imageUrls.length, max: REVIEW_MAX_IMAGES })}
            </span>
            {!showUrlField && remainingSlots > 0 && (
              <button
                type="button"
                onClick={() => setShowUrlField(true)}
                className="cursor-pointer text-xs font-medium text-action hover:underline"
              >
                {t('reviews.pasteImageLink')}
              </button>
            )}
          </div>

          {imageUrls.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {imageUrls.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative size-16 overflow-hidden rounded border border-line bg-canvas">
                  <img src={url} alt={t('reviews.photoAlt', { index: idx + 1 })} className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={t('reviews.removePhotoAria', { index: idx + 1 })}
                    disabled={submitting}
                    onClick={() => handleRemoveImage(idx)}
                    className="absolute top-0.5 right-0.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-ink/80 text-white hover:bg-danger"
                  >
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {remainingSlots > 0 && (
            <ImageDropzone
              multiple
              compact
              maxFiles={remainingSlots}
              disabled={submitting}
              onUploaded={(url) => setImageUrls((prev) => [...prev, url].slice(0, REVIEW_MAX_IMAGES))}
              onUnavailable={() => setShowUrlField(true)}
            />
          )}

          {showUrlField && remainingSlots > 0 && (
            <div className="flex items-center gap-2">
              <Input
                type="url"
                value={manualUrl}
                disabled={submitting}
                onChange={(e) => setManualUrl(e.target.value)}
                placeholder={t('reviews.imageLinkPlaceholder')}
                className="h-9 flex-1 text-sm"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddManualUrl()
                  }
                }}
              />
              <Button type="button" variant="secondary" size="sm" disabled={submitting} onClick={handleAddManualUrl}>
                {t('reviews.addImageBtn')}
              </Button>
            </div>
          )}
        </div>

        {formError && (
          <p role="alert" className="m-0 text-xs font-medium text-danger">
            {formError}
          </p>
        )}

        <DialogFooter>
          <Button type="button" variant="secondary" disabled={submitting} onClick={onClose}>
            {t('reviews.cancelBtn')}
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting ? t('reviews.submittingBtn') : t('reviews.submitBtn')}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}
