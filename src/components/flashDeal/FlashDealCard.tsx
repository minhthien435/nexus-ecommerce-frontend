import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/lib/utils'
import type { FlashDealItem } from '@/types'
import { dealStockLabel } from '@/utils/flashDeal'
import { formatMoney } from '@/utils/format'

const CARD =
  'flex h-full min-w-0 flex-col overflow-hidden rounded border border-line bg-surface transition-colors duration-200 hover:border-action'

// Thẻ 1 deal (GET /flash-deals/active): giá Flash, giá gốc gạch ngang, % giảm, thanh đã bán / số còn lại.
// Không có nút Add to cart: bấm vào xem chi tiết để chọn biến thể (giá Flash áp cho 1 SKU, giới hạn mỗi người)
export default function FlashDealCard({ deal }: { deal: FlashDealItem }) {
  const { t } = useTranslation('catalog')
  const href = ROUTES.product(deal.slug)
  const soldOut = deal.availableQuantity <= 0
  const lowStock = !soldOut && deal.availableQuantity <= 10

  return (
    <article className={CARD}>
      <Link to={href} className="relative block aspect-square bg-white">
        <img
          src={deal.imageUrl || FALLBACK_PRODUCT_IMAGE}
          alt={deal.name}
          loading="lazy"
          width="300"
          height="300"
          className={cn('size-full object-cover', soldOut && 'opacity-50')}
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
          }}
        />
        {deal.discountPercent > 0 && (
          <span className="absolute top-2 left-2 rounded bg-price px-1.5 py-0.5 text-xs font-bold text-white">-{deal.discountPercent}%</span>
        )}
        {soldOut && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/80 py-1 text-center text-xs font-semibold text-white">{t('flash.soldOut')}</span>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link to={href} className="line-clamp-2 min-h-[2.8em] text-[13px] leading-[1.4] hover:text-action">
          {deal.name}
        </Link>
        <p className="m-0 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <strong className="text-base font-semibold text-price">{formatMoney(deal.price, deal.currency)}</strong>
          {deal.originalPrice != null && deal.originalPrice > deal.price && (
            <s className="text-xs text-muted">{formatMoney(deal.originalPrice, deal.currency)}</s>
          )}
        </p>
        <div className="mt-auto flex flex-col gap-1">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-brand-tint"
            role="progressbar"
            aria-valuenow={deal.dealSoldPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('flash.sold')}
          >
            <span className="block h-full bg-brand" style={{ width: `${deal.dealSoldPercent}%` }} />
          </div>
          <p className="m-0 flex justify-between text-xs text-muted">
            <span>{t('flash.soldPercent', { percent: deal.dealSoldPercent })}</span>
            <span className={cn((lowStock || soldOut) && 'font-semibold text-price')}>{dealStockLabel(deal.availableQuantity)}</span>
          </p>
        </div>
      </div>
    </article>
  )
}
