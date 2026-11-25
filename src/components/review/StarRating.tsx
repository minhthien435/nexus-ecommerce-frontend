import { useState } from 'react'
import { Star } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ReviewRating } from '@/types'

const STARS: readonly ReviewRating[] = [1, 2, 3, 4, 5]

export function StarDisplay({
  rating,
  size = 'sm',
  className,
}: {
  rating: number
  size?: 'xs' | 'sm' | 'md'
  className?: string
}) {
  const rounded = Math.round(rating)
  const iconClass = size === 'xs' ? 'size-3.5' : size === 'md' ? 'size-5' : 'size-4'

  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-hidden="true">
      {STARS.map((star) => (
        <Star
          key={star}
          className={cn(
            iconClass,
            star <= rounded ? 'fill-amber text-amber' : 'text-line dark:text-slate-600',
          )}
        />
      ))}
    </span>
  )
}

export function StarPicker({
  value,
  onChange,
  disabled = false,
}: {
  value: ReviewRating
  onChange: (next: ReviewRating) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('engagement')
  const [hovered, setHovered] = useState<ReviewRating | null>(null)
  const active = hovered ?? value

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div
        role="radiogroup"
        aria-label={t('reviews.ratingLabel')}
        className="inline-flex items-center gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {STARS.map((star) => {
          const filled = star <= active
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={value === star}
              aria-label={t('reviews.starAria', { count: star })}
              disabled={disabled}
              onMouseEnter={() => !disabled && setHovered(star)}
              onClick={() => onChange(star)}
              className="cursor-pointer rounded p-1 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-action/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Star
                className={cn(
                  'size-7 transition-colors',
                  filled ? 'fill-amber text-amber' : 'text-line dark:text-slate-600',
                )}
              />
            </button>
          )
        })}
      </div>
      <span className="text-sm font-semibold text-amber-on-white">
        {t(`reviews.ratingHints.${active}`)}
      </span>
    </div>
  )
}
