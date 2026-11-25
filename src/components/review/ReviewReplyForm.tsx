import { useState, type FormEvent } from 'react'
import { CornerDownRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { reviewsApi, toApiError } from '@/api'
import { Button } from '@/components/ui/button'
import { useToast } from '@/hooks/useToast'
import type { ReviewReplyResult } from '@/types'
import { REVIEW_REPLY_MAX_LENGTH, validateReviewReplyInput } from '@/utils/review'

interface ReviewReplyFormProps {
  reviewId: string
  onReplied: (result: ReviewReplyResult) => void
}

export default function ReviewReplyForm({ reviewId, onReplied }: ReviewReplyFormProps) {
  const { t } = useTranslation('engagement')
  const { showToast } = useToast()
  const [open, setOpen] = useState(false)
  const [reply, setReply] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) {
    return (
      <div className="mt-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => setOpen(true)}
          className="h-7 gap-1.5 px-2.5 text-xs"
        >
          <CornerDownRight className="size-3.5 text-action" />
          {t('reviews.replyBtn')}
        </Button>
      </div>
    )
  }

  const trimmedLength = reply.trim().length

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const check = validateReviewReplyInput(reply)
    if (!check.valid) {
      setError(
        check.error === 'REPLY_REQUIRED'
          ? t('reviews.validation.REPLY_REQUIRED')
          : t('reviews.validation.REPLY_TOO_LONG', { max: REVIEW_REPLY_MAX_LENGTH }),
      )
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const result = await reviewsApi.replyToReview(reviewId, { reply: check.reply })
      showToast({
        type: 'success',
        title: t('reviews.replySuccessTitle'),
        message: t('reviews.replySuccessDesc'),
      })
      onReplied(result)
      setOpen(false)
    } catch (err) {
      const apiErr = toApiError(err)
      setError(apiErr.message)
      showToast({
        type: 'error',
        title: t('reviews.replyFailedTitle'),
        message: apiErr.message,
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 rounded border border-line bg-canvas p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-ink">{t('reviews.sellerReplyTitle')}</span>
        <span className="text-[11px] text-muted tabular-nums">
          {trimmedLength}/{REVIEW_REPLY_MAX_LENGTH}
        </span>
      </div>
      <textarea
        rows={3}
        maxLength={REVIEW_REPLY_MAX_LENGTH}
        value={reply}
        disabled={submitting}
        onChange={(e) => {
          setReply(e.target.value)
          if (error) setError(null)
        }}
        placeholder={t('reviews.replyPlaceholder', { max: REVIEW_REPLY_MAX_LENGTH })}
        className="w-full rounded border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted focus:border-action focus:outline-none"
      />
      {error && (
        <p role="alert" className="m-0 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={submitting}
          onClick={() => {
            setOpen(false)
            setError(null)
          }}
        >
          {t('reviews.replyCancel')}
        </Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? t('reviews.replySubmitting') : t('reviews.replySubmit')}
        </Button>
      </div>
    </form>
  )
}
