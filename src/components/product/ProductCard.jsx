import { Link } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { formatCompact, formatVND } from '@/utils/format'
import './ProductCard.css'

// Thẻ sản phẩm. variant:
//  - default: giá, đánh giá, đã bán, freeship, nút Add to cart
//  - deal:    thanh "% đã bán" và số còn lại (Flash Deals)
//  - new:     nhãn NEW, tên shop (New Arrivals)
export default function ProductCard({ product, variant = 'default', onAddToCart }) {
  const href = ROUTES.product(product.slug)
  const lowStock = product.availableQuantity <= 10

  return (
    <article className={`product-card product-card--${variant}`}>
      <Link to={href} className="product-card__media">
        <img src={product.imageUrl} alt={product.name} loading="lazy" width="300" height="300" />
        {variant === 'new' ? (
          <span className="badge badge--new product-card__badge">NEW</span>
        ) : (
          product.discountPercent > 0 && <span className="product-card__discount">-{product.discountPercent}%</span>
        )}
      </Link>

      <div className="product-card__body">
        {variant === 'new' && (
          <p className="product-card__shop">
            {product.seller.shopName} · <span>Verified</span>
          </p>
        )}

        <Link to={href} className="product-card__title">
          {product.name}
        </Link>

        {variant === 'default' && (
          <p className="product-card__rating">
            <span className="product-card__star" aria-hidden="true">
              ★
            </span>
            {product.rating.toFixed(1)} · {formatCompact(product.soldCount)} sold
          </p>
        )}

        <p className="product-card__price">
          <strong>{formatVND(product.price)}</strong>
          {variant !== 'new' && product.originalPrice > product.price && <s>{formatVND(product.originalPrice)}</s>}
        </p>

        {variant === 'deal' && (
          <div className="product-card__deal">
            <div
              className="product-card__progress"
              role="progressbar"
              aria-valuenow={product.dealSoldPercent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Sold"
            >
              <span style={{ width: `${product.dealSoldPercent}%` }} />
            </div>
            <p>
              <span>{product.dealSoldPercent}% sold</span>
              <span className={lowStock ? 'is-low' : ''}>
                {lowStock ? `Only ${product.availableQuantity} left` : `${product.availableQuantity} left`}
              </span>
            </p>
          </div>
        )}

        {variant === 'default' && product.freeShipping && (
          <p className="product-card__shipping">
            <span className="material-symbols-outlined" aria-hidden="true">
              local_shipping
            </span>
            Free shipping
          </p>
        )}

        {variant !== 'deal' && (
          <button
            type="button"
            className="btn btn-secondary btn-sm product-card__cta"
            onClick={() => onAddToCart?.(product)}
          >
            <span className="material-symbols-outlined" aria-hidden="true">
              add_shopping_cart
            </span>
            Add to cart
          </button>
        )}
      </div>
    </article>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="product-card" aria-hidden="true">
      <div className="skeleton product-card__skeleton-media" />
      <div className="product-card__body">
        <div className="skeleton" style={{ height: 14 }} />
        <div className="skeleton" style={{ height: 14, width: '70%' }} />
        <div className="skeleton" style={{ height: 20, width: '50%', marginTop: 4 }} />
        <div className="skeleton" style={{ height: 32, marginTop: 'auto' }} />
      </div>
    </div>
  )
}
