import { Heart } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useWishlist } from '@/hooks/useWishlist'
import { cn } from '@/lib/utils'

interface WishlistButtonProps {
  product: { id: string; name: string }
  variant?: 'overlay' | 'outline'
  className?: string
}

export default function WishlistButton({ product, variant = 'overlay', className }: WishlistButtonProps) {
  const { t } = useTranslation('engagement')
  const { isWishlisted, isPending, toggleWishlist } = useWishlist()
  if (!product.id) return null

  const wishlisted = isWishlisted(product.id)
  const pending = isPending(product.id)
  const ariaLabel = wishlisted
    ? t('wishlist.removeAria', { name: product.name })
    : t('wishlist.addAria', { name: product.name })

  if (variant === 'outline') {
    return (
      <button
        type="button"
        aria-label={ariaLabel}
        aria-pressed={wishlisted}
        disabled={pending}
        onClick={() => void toggleWishlist(product)}
        className={cn(
          'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border px-3 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-action/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
          wishlisted
            ? 'border-price/30 bg-price/5 text-price hover:bg-price/10'
            : 'border-line bg-surface text-ink hover:border-price/40 hover:text-price',
          className,
        )}
      >
        <Heart className={cn('size-4 shrink-0 transition-transform', wishlisted && 'scale-105 fill-current')} />
        <span>{t(wishlisted ? 'wishlist.saved' : 'wishlist.save')}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={wishlisted}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        void toggleWishlist(product)
      }}
      className={cn(
        'inline-flex size-8 cursor-pointer items-center justify-center rounded bg-white/90 shadow-xs backdrop-blur-xs transition-colors hover:bg-white focus-visible:ring-2 focus-visible:ring-action/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
        wishlisted ? 'text-price' : 'text-muted hover:text-price',
        className,
      )}
    >
      <Heart className={cn('size-4 transition-transform', wishlisted && 'scale-105 fill-current')} />
    </button>
  )
}
