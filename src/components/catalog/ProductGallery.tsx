import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'

interface ProductGalleryProps {
  images: string[]
  /** Ảnh đang hiện to (đổi khi chọn biến thể có ảnh riêng) */
  activeImage: string
  onSelect: (image: string) => void
  name: string
  soldOut?: boolean
}

// Ảnh chính + dải ảnh nhỏ, tối đa 5 ảnh (NEX-202)
export default function ProductGallery({ images, activeImage, onSelect, name, soldOut }: ProductGalleryProps) {
  const { t } = useTranslation('catalog')
  return (
    <div className="flex flex-col gap-2">
      <div className="relative aspect-square overflow-hidden rounded border border-line bg-white">
        <img
          src={activeImage || FALLBACK_PRODUCT_IMAGE}
          alt={name}
          className={cn('size-full object-contain', soldOut && 'opacity-50')}
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
              e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
            }
          }}
        />
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-2 text-center text-sm font-semibold text-white">{t('gallery.outOfStock')}</span>
        )}
      </div>
      {images.length > 1 && (
        <ul className="m-0 grid list-none grid-cols-5 gap-2 p-0" aria-label={t('gallery.images')}>
          {images.map((image, index) => {
            const active = image === activeImage
            return (
              <li key={image}>
                <button
                  type="button"
                  aria-label={t('gallery.show', { n: index + 1 })}
                  aria-pressed={active}
                  onClick={() => onSelect(image)}
                  className={cn(
                    'block aspect-square w-full overflow-hidden rounded border bg-white transition-colors',
                    active ? 'border-2 border-action' : 'border-line hover:border-action',
                  )}
                >
                  <img
                    src={image || FALLBACK_PRODUCT_IMAGE}
                    alt=""
                    loading="lazy"
                    className="size-full object-cover"
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                        e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                      }
                    }}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
