import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Badge from '@/components/common/Badge'
import Icon from '@/components/common/Icon'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'
import { dealStockLabel } from '@/utils/flashDeal'
import { formatCompact, formatMoney } from '@/utils/format'
import { isOutOfStock } from '@/utils/product'
import type { Product } from '@/types'
import { Button } from '@/components/ui/button'
import WishlistButton from './WishlistButton'

export const FALLBACK_PRODUCT_IMAGE =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300" fill="%23f3f4f6"><rect width="300" height="300" fill="%23f3f4f6"/><path d="M150 120a20 20 0 100-40 20 20 0 000 40zm-50 80h100l-30-40-20 25-15-18-35 33z" fill="%239ca3af"/><text x="50%" y="235" font-family="sans-serif" font-size="14" fill="%239ca3af" text-anchor="middle">No image</text></svg>'

interface ProductCardProps {
  product: Product
  variant?: 'default' | 'deal' | 'new'
  onAddToCart?: (product: Product) => void
  showRating?: boolean
}

const CARD =
  'flex h-full min-w-0 flex-col overflow-hidden rounded border border-line bg-surface transition-colors duration-200 hover:border-action'

// Thẻ sản phẩm. variant:
//  - default: giá, đánh giá, đã bán, freeship, nút Add to cart
//  - deal:    thanh "% đã bán" và số còn lại (Flash Deals)
//  - new:     nhãn NEW, tên shop (New Arrivals)
export default function ProductCard({
  product,
  variant = 'default',
  onAddToCart,
  showRating = true,
}: ProductCardProps) {
  const { t } = useTranslation('catalog')
  const href = ROUTES.product(product.slug)
  const soldOut = isOutOfStock(product)
  const lowStock = !soldOut && product.availableQuantity <= 10
  const hasRating = showRating && product.reviewCount > 0 && product.rating > 0

  return (
    <article className={CARD}>
      <div className="relative">
        <Link to={href} className="relative block aspect-square bg-white">
          <img
            src={product.imageUrl || FALLBACK_PRODUCT_IMAGE}
            alt={product.name}
            loading="lazy"
            width="300"
            height="300"
            className={cn('size-full object-cover', soldOut && 'opacity-50')}
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
              }
            }}
          />
          {variant === 'new' ? (
            <Badge variant="new" className="absolute top-2 left-2">
              {t('card.new')}
            </Badge>
          ) : (
            product.discountPercent > 0 && (
              <span className="absolute top-2 left-2 rounded bg-price px-1.5 py-0.5 text-xs font-bold text-white">
                -{product.discountPercent}%
              </span>
            )
          )}
          {soldOut && (
            <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1 text-center text-xs font-semibold text-white">
              {t('card.outOfStock')}
            </span>
          )}
        </Link>
        <WishlistButton product={product} className="absolute top-2 right-2 z-10" />
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        {variant === 'new' && (
          <p className="m-0 truncate text-xs text-muted">
            {product.seller.shopName} • <span className="text-success">{t('card.verified')}</span>
          </p>
        )}

        <Link to={href} className="line-clamp-2 min-h-[2.8em] text-[13px] leading-[1.4] hover:text-action">
          {product.name}
        </Link>

        {/* BE chưa trả rating / soldCount (danh sách sản phẩm): không có số liệu thì ẩn, không hiện "★ 0.0 • 0 sold" */}
        {variant === 'default' && (hasRating || product.soldCount > 0) && (
          <p className="m-0 text-xs text-muted">
            {hasRating && (
              <>
                <span className="mr-0.5 text-amber" aria-hidden="true">
                  ★
                </span>
                {product.rating.toFixed(1)}
              </>
            )}
            {hasRating && product.soldCount > 0 && ' • '}
            {product.soldCount > 0 && t('soldCount', { ns: 'common', amount: formatCompact(product.soldCount) })}
          </p>
        )}

        {/* Hết hàng mà BE không trả giá: bỏ dòng giá (không hiện 0₫); ảnh và nút đã ghi "Out of stock" */}
        {soldOut && product.price <= 0 ? null : (
          <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
            <strong className="text-base font-semibold text-price">{formatMoney(product.price, product.currency)}</strong>
            {variant !== 'new' && product.originalPrice != null && product.originalPrice > product.price && (
              <s className="text-xs text-muted">{formatMoney(product.originalPrice, product.currency)}</s>
            )}
          </p>
        )}

        {variant === 'deal' && (
          <div className="mt-auto flex flex-col gap-1">
            <div
              className="h-1.5 overflow-hidden rounded-full bg-brand-tint"
              role="progressbar"
              aria-valuenow={product.dealSoldPercent ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t('flash.sold')}
            >
              <span className="block h-full bg-brand" style={{ width: `${product.dealSoldPercent}%` }} />
            </div>
            <p className="m-0 flex justify-between text-xs text-muted">
              <span>{t('flash.soldPercent', { percent: product.dealSoldPercent })}</span>
              <span className={cn((lowStock || soldOut) && 'font-semibold text-price')}>
                {soldOut ? t('flash.soldOut') : dealStockLabel(product.availableQuantity)}
              </span>
            </p>
          </div>
        )}

        {variant === 'default' && product.freeShipping && (
          <p className="m-0 flex items-center gap-1 text-xs text-success">
            <Icon name="local_shipping" className="text-[16px]" />
            {t('card.freeShipping')}
          </p>
        )}

        {variant !== 'deal' && (
          <Button variant="secondary" size="sm" className="mt-auto w-full" type="button" disabled={soldOut} onClick={() => onAddToCart?.(product)}>
            <Icon name="add_shopping_cart" className="text-[18px]" />
            {soldOut ? t('card.outOfStock') : t('card.addToCart')}
          </Button>
        )}
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className={CARD} aria-hidden="true">
      <div className="skeleton aspect-square rounded-none" />
      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <div className="skeleton h-3.5" />
        <div className="skeleton h-3.5 w-[70%]" />
        <div className="skeleton mt-1 h-5 w-1/2" />
        <div className="skeleton mt-auto h-8" />
      </div>
    </div>
  )
}
