import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import Icon from '@/components/common/Icon'
import type { CartItem } from '@/types'
import { cartFlashDealWarningI18n, flashDiscountPercent } from '@/utils/flashDeal'
import { formatVND } from '@/utils/format'

interface CheckoutItemsSectionProps {
  items: readonly CartItem[]
}

interface ShopGroup {
  shopName: string
  items: CartItem[]
}

const DEFAULT_SHOP_NAME = 'Nexus Official Store'

export default function CheckoutItemsSection({ items }: CheckoutItemsSectionProps) {
  const { t } = useTranslation('checkout')
  const { t: tCart } = useTranslation('cart')

  const shopGroups = useMemo<ShopGroup[]>(() => {
    const groups = new Map<string, CartItem[]>()

    items.forEach((item) => {
      const shopName = item.shopName || DEFAULT_SHOP_NAME
      const existing = groups.get(shopName) ?? []
      existing.push(item)
      groups.set(shopName, existing)
    })

    return Array.from(groups.entries()).map(([shopName, shopItems]) => ({
      shopName,
      items: shopItems,
    }))
  }, [items])

  return (
    <section className="rounded border border-line bg-surface p-4 sm:p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-line">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-text text-surface flex items-center justify-center text-xs font-bold">
            2
          </span>
          <h2 className="text-base font-bold text-text">{t('items.title')}</h2>
        </div>
        <span className="text-xs text-text-secondary">
          {t('items.count', { count: items.length })}
        </span>
      </div>

      <div className="space-y-4">
        {shopGroups.map((group) => (
          <div key={group.shopName} className="rounded border border-line overflow-hidden bg-surface">
            {/* Shop Header */}
            <div className="bg-surface-container-low px-4 py-2.5 border-b border-line flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-price-red text-white text-[10px] font-bold rounded tracking-wide uppercase">
                  {t('items.mall')}
                </span>
                <span className="font-semibold text-xs sm:text-sm text-text flex items-center gap-1">
                  {group.shopName}
                  <Icon name="verified" className="text-[14px] text-success" label={t('items.verifiedSeller')} />
                </span>
              </div>
              <div className="flex items-center gap-1 text-xs text-success font-medium">
                <Icon name="shield" className="text-[14px]" />
                <span className="hidden sm:inline">{t('items.escrowProtected')}</span>
              </div>
            </div>

            {/* Shop Item Rows */}
            <div className="divide-y divide-line">
              {group.items.map((item) => {
                const flashDeal = item.flashDeal ?? null
                const flashDiscount = flashDeal ? flashDiscountPercent(flashDeal.flashPrice, flashDeal.regularPrice) : 0
                const warningI18n = cartFlashDealWarningI18n(item)
                const warningText = !warningI18n
                  ? item.flashDealWarning
                  : warningI18n.key === 'warnings.mockLimitPerBuyer'
                    ? tCart(warningI18n.key, warningI18n.params)
                    : warningI18n.key === 'warnings.mockRemainingQuota'
                      ? tCart(warningI18n.key, warningI18n.params)
                      : tCart(warningI18n.key)
                return (
                  <div key={item.skuId} className="p-3.5 sm:p-4 flex items-center gap-3.5">
                    <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 bg-white border border-line rounded overflow-hidden flex items-center justify-center p-1">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.productName} className="w-full h-full object-contain" />
                      ) : (
                        <Icon name="image" className="text-2xl text-text-secondary/40" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <h3 className="font-semibold text-xs sm:text-sm text-text line-clamp-2 leading-snug" title={item.productName}>
                        {item.productName}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {item.sku && (
                          <div className="inline-block max-w-full truncate align-bottom px-1.5 py-0.5 rounded bg-surface-container text-[11px] text-text-secondary" title={item.sku}>
                            {item.sku}
                          </div>
                        )}
                        {flashDeal && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-danger/10 text-danger text-[10px] font-bold border border-danger/25">
                            <Icon name="bolt" className="text-[12px]" />
                            {t('items.flashDeal')}{flashDiscount > 0 ? ` -${flashDiscount}%` : ''}
                          </span>
                        )}
                      </div>
                      {warningText && (
                        <p className="m-0 text-[11px] font-medium text-amber-800">{warningText}</p>
                      )}
                      <div className="text-xs text-text-secondary sm:hidden">
                        {t('items.quantity', { count: item.quantity })}
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-semibold text-xs sm:text-sm text-price-red tabular-nums">
                        {formatVND(item.unitPrice)}
                      </div>
                      {flashDeal && flashDeal.regularPrice > item.unitPrice && (
                        <div className="text-[11px] text-text-secondary line-through tabular-nums">
                          {formatVND(flashDeal.regularPrice)}
                        </div>
                      )}
                      <div className="text-[11px] text-text-secondary hidden sm:block">
                        x {item.quantity}
                      </div>
                      <div className="font-bold text-xs sm:text-sm text-text tabular-nums mt-0.5">
                        {formatVND(item.subtotal)}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
