import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import type { SkuFlashDeal } from '@/types'
import { flashDiscountPercent } from '@/utils/flashDeal'
import { formatMoney } from '@/utils/format'
import FlashCountdown from './FlashCountdown'

// Khung giá Flash Deal ở chi tiết sản phẩm (FE-FD-01): dải "FLASH DEAL" + đồng hồ, giá Flash, giá gốc gạch ngang,
// thanh đã bán / suất. Chỉ hiện khi SKU đang chọn có activeFlashDeal còn hiệu lực (trang tự quay về giá thường khi hết)
export default function FlashDealPanel({ deal, currency }: { deal: SkuFlashDeal; currency?: string }) {
  const { t } = useTranslation('catalog')
  const discount = flashDiscountPercent(deal.flashPrice, deal.originalPrice)
  return (
    <div className="overflow-hidden rounded border border-price/40">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-price px-4 py-2 text-white">
        <span className="flex items-center gap-1.5 text-sm font-bold tracking-wide">
          <Icon name="bolt" className="text-[20px]" />
          {t('flash.badge')}
        </span>
        <span className="flex items-center gap-2 text-xs">
          {t('flash.endsIn')} <FlashCountdown to={deal.endsAt} label={t('flash.endsInLabel')} tone="light" />
        </span>
      </div>
      <div className="flex flex-col gap-2 bg-price/5 px-4 py-3">
        <p className="m-0 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-3xl font-bold text-price tabular-nums">{formatMoney(deal.flashPrice, currency)}</span>
          {discount > 0 && (
            <>
              <span className="text-sm text-muted tabular-nums line-through">{formatMoney(deal.originalPrice, currency)}</span>
              <span className="rounded bg-price px-1.5 py-0.5 text-xs font-bold text-white">-{discount}%</span>
            </>
          )}
        </p>
        <div className="flex flex-col gap-1">
          <div
            className="h-2 overflow-hidden rounded-full bg-white"
            role="progressbar"
            aria-valuenow={deal.soldPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t('flash.soldAtFlash')}
          >
            <span className="block h-full bg-price" style={{ width: `${deal.soldPercent}%` }} />
          </div>
          <p className="m-0 flex justify-between text-xs text-muted">
            <span>{t('flash.soldPercent', { percent: deal.soldPercent })}</span>
            <span className="font-semibold text-price">
              {t(deal.remainingQuota <= 10 ? 'flash.onlyLeftAtPrice' : 'flash.leftAtPrice', { count: deal.remainingQuota })}
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}
