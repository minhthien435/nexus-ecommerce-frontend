import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import Icon from '@/components/common/Icon'
import { FALLBACK_PRODUCT_IMAGE } from '@/components/product/ProductCard'
import { ROUTES } from '@/constants/routes'
import type { CartItem } from '@/types'
import { cartFlashDealIncreaseMax, cartFlashDealWarningI18n, flashDiscountPercent } from '@/utils/flashDeal'
import { formatVND } from '@/utils/format'

interface CartItemRowProps {
  item: CartItem
  isSelected: boolean
  isUpdating: boolean
  onToggleSelect: (skuId: string) => void
  onUpdateQuantity: (skuId: string, nextQty: number) => Promise<void>
  onRemove: (skuId: string) => Promise<void>
}

export default function CartItemRow({
  item,
  isSelected,
  isUpdating,
  onToggleSelect,
  onUpdateQuantity,
  onRemove,
}: CartItemRowProps) {
  const { t } = useTranslation('cart')
  const [isRemoving, setIsRemoving] = useState(false)
  const isOutOfStock = Boolean(item.isOutOfStock)
  const isPriceChanged = Boolean(item.isPriceChanged)
  // Đang giữ cho 1 đơn chờ thanh toán: BE trả 409 CART_ITEM_RESERVED nếu sửa / xoá / checkout lại
  const isReserved = Boolean(item.isReserved)
  const isLocked = isOutOfStock || isReserved
  const flashDeal = item.flashDeal ?? null
  const flashDiscount = flashDeal ? flashDiscountPercent(flashDeal.flashPrice, flashDeal.regularPrice) : 0
  const flashIncreaseMax = cartFlashDealIncreaseMax(flashDeal)
  const atFlashLimit = flashIncreaseMax !== null && item.quantity >= flashIncreaseMax
  const warningI18n = cartFlashDealWarningI18n(item)
  const flashWarningText = !warningI18n
    ? item.flashDealWarning
    : warningI18n.key === 'warnings.mockLimitPerBuyer'
      ? t(warningI18n.key, warningI18n.params)
      : warningI18n.key === 'warnings.mockRemainingQuota'
        ? t(warningI18n.key, warningI18n.params)
        : t(warningI18n.key)

  const handleDecrease = async () => {
    if (isUpdating || isLocked || item.quantity <= 1) return
    await onUpdateQuantity(item.skuId, item.quantity - 1)
  }

  const handleIncrease = async () => {
    if (isUpdating || isLocked) return
    await onUpdateQuantity(item.skuId, item.quantity + 1)
  }

  const handleRemove = async () => {
    if (isRemoving || isReserved) return
    setIsRemoving(true)
    try {
      await onRemove(item.skuId)
    } finally {
      setIsRemoving(false)
    }
  }

  return (
    <div
      className={`p-4 border-b border-line last:border-b-0 transition-opacity ${
        isOutOfStock ? 'opacity-60 bg-surface-container-low/50' : 'bg-surface'
      } ${isUpdating ? 'opacity-50 pointer-events-none' : ''}`}
    >
      {/* Price changed warning banner (ẩn khi đã có flashDealWarning giải thích giá Flash chuyển về giá thường) */}
      {isPriceChanged && !flashWarningText && (
        <div className="mb-3 ml-7 flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-900 rounded text-xs font-medium">
          <Icon name="warning" className="text-[16px] text-amber-600 shrink-0" />
          <span>
            <strong>{t('row.priceChangedTitle')}</strong>
            {item.previousPrice
              ? ` ${t('row.priceChangedRange', { from: formatVND(item.previousPrice), to: formatVND(item.unitPrice) })}`
              : ''}{' '}
            {t('row.priceChangedSuffix')}
          </span>
        </div>
      )}

      {/* Reserved by a pending order banner */}
      {isReserved && (
        <div className="mb-3 ml-7 flex flex-wrap items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-900 rounded text-xs font-medium">
          <Icon name="lock_clock" className="text-[16px] text-amber-600 shrink-0" />
          <span>{t('row.reservedBanner')}</span>
          {item.reservedOrderId && (
            <Link to={ROUTES.account.order(item.reservedOrderId)} className="font-semibold text-action hover:underline">
              {t('row.viewOrder')}
            </Link>
          )}
        </div>
      )}

      {/* Flash Deal warning from BE / mock */}
      {flashWarningText && (
        <div role="status" className="mb-3 ml-7 flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-300 text-amber-900 rounded text-xs font-medium">
          <Icon name="warning" className="text-[16px] text-amber-600 shrink-0" />
          <span>{flashWarningText}</span>
        </div>
      )}

      {/* Out of stock warning banner */}
      {isOutOfStock && (
        <div className="mb-3 ml-7 flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 text-red-900 rounded text-xs font-medium">
          <Icon name="error" className="text-[16px] text-danger shrink-0" />
          <span>{t('row.outOfStockBanner')}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 justify-between">
        <div className="flex items-start gap-3 flex-1 min-w-0">
          {/* Checkbox */}
          <input
            type="checkbox"
            checked={isSelected && !isLocked}
            disabled={isLocked}
            onChange={() => onToggleSelect(item.skuId)}
            className="w-4 h-4 rounded text-brand border-line focus:ring-0 cursor-pointer mt-1 disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label={t('row.selectItem', { name: item.productName })}
          />

          {/* Thumbnail */}
          <Link
            to={item.productSlug ? ROUTES.product(item.productSlug) : '#'}
            className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 bg-white border border-line rounded overflow-hidden flex items-center justify-center p-1 relative block group"
          >
            <img
              src={item.imageUrl || FALLBACK_PRODUCT_IMAGE}
              alt={item.productName}
              className={`w-full h-full object-contain transition-transform group-hover:scale-105 ${isOutOfStock ? 'grayscale-[50%]' : ''}`}
              loading="lazy"
              onError={(e) => {
                if (e.currentTarget.src !== FALLBACK_PRODUCT_IMAGE) {
                  e.currentTarget.src = FALLBACK_PRODUCT_IMAGE
                }
              }}
            />
            {isOutOfStock && (
              <span className="absolute inset-0 bg-black/40 flex items-center justify-center text-[10px] font-bold text-white uppercase tracking-wider">
                {t('row.soldOut')}
              </span>
            )}
          </Link>

          {/* Details */}
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="font-semibold text-sm sm:text-base text-text line-clamp-2 leading-snug" title={item.productName}>
              {item.productSlug ? (
                <Link to={ROUTES.product(item.productSlug)} className="hover:text-action transition-colors">
                  {item.productName}
                </Link>
              ) : (
                item.productName
              )}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
              {/* Mã SKU có thể rất dài: 1 dòng, cắt bằng "…", rê chuột để xem đủ */}
              <span className="max-w-full truncate bg-surface-container px-2 py-0.5 rounded border border-line text-text-secondary" title={item.sku}>
                {item.sku}
              </span>
              {flashDeal && (
                <>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-danger/10 text-danger font-bold rounded text-[11px] border border-danger/25">
                    <Icon name="bolt" className="text-[13px]" />
                    {t('row.flashDealBadge')}{flashDiscount > 0 ? ` -${flashDiscount}%` : ''}
                  </span>
                  {flashDeal.maxPerBuyer > 0 && (
                    <span className="text-[11px] font-medium text-text-secondary">
                      {t('row.maxPerBuyer', { max: flashDeal.maxPerBuyer })}
                    </span>
                  )}
                </>
              )}
              {isReserved ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 font-semibold rounded text-[11px] border border-amber-300">
                  <Icon name="lock_clock" className="text-[13px]" />
                  {t('row.awaitingPayment')}
                </span>
              ) : isOutOfStock ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-danger/10 text-danger font-semibold rounded text-[11px] border border-danger/30">
                  <Icon name="error" className="text-[13px]" />
                  {t('row.outOfStock')}
                </span>
              ) : isPriceChanged ? (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-amber-100 text-amber-800 font-semibold rounded text-[11px] border border-amber-300">
                  <Icon name="warning" className="text-[13px]" />
                  {t('row.priceUpdated')}
                </span>
              ) : (
                <span className="text-success font-medium flex items-center gap-0.5 text-xs">
                  <Icon name="check_circle" className="text-[13px]" />
                  {t('row.inStock')}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Pricing, Stepper & Action */}
        <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto mt-2 sm:mt-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-line">
          {/* Unit Price */}
          <div className="text-left sm:text-right">
            <div className={`font-semibold text-sm tabular-nums ${flashDeal ? 'text-price-red' : 'text-text'}`}>
              {formatVND(item.unitPrice)}
            </div>
            {flashDeal && flashDeal.regularPrice > item.unitPrice ? (
              <div className="text-xs text-text-secondary line-through tabular-nums">
                {formatVND(flashDeal.regularPrice)}
              </div>
            ) : (
              isPriceChanged &&
              item.previousPrice && (
                <div className="text-xs text-text-secondary line-through tabular-nums">
                  {formatVND(item.previousPrice)}
                </div>
              )
            )}
          </div>

          {/* Stepper */}
          <div className="flex items-center border border-line rounded bg-surface">
            <button
              type="button"
              onClick={handleDecrease}
              disabled={isUpdating || item.quantity <= 1 || isLocked}
              className="w-7 h-7 flex items-center justify-center text-text-secondary hover:text-text hover:bg-surface-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label={t('row.decreaseQty')}
              title={t('row.decreaseQty')}
            >
              <Icon name="remove" className="text-[14px]" />
            </button>
            <span className="w-8 text-center text-xs font-semibold text-text tabular-nums select-none">
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={handleIncrease}
              disabled={isUpdating || isLocked || atFlashLimit}
              className="w-7 h-7 flex items-center justify-center text-text-secondary hover:text-text hover:bg-surface-container transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label={t('row.increaseQty')}
              title={atFlashLimit && flashIncreaseMax !== null ? t('row.maxPerBuyer', { max: flashIncreaseMax }) : t('row.increaseQty')}
            >
              <Icon name="add" className="text-[14px]" />
            </button>
          </div>

          {/* Line Subtotal */}
          <div className="text-right w-24 hidden md:block">
            <div className="font-bold text-sm text-price-red tabular-nums">
              {isOutOfStock ? '—' : formatVND(item.subtotal)}
            </div>
          </div>

          {/* Delete Button */}
          <button
            type="button"
            onClick={handleRemove}
            disabled={isRemoving || isReserved}
            className="text-text-secondary hover:text-danger p-1.5 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            title={t('row.removeItem')}
            aria-label={t('row.removeItemAria', { name: item.productName })}
          >
            <Icon name="delete" className="text-[18px]" />
          </button>
        </div>
      </div>
    </div>
  )
}
