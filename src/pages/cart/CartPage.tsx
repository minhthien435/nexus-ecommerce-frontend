import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toApiError } from '@/api'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import Icon from '@/components/common/Icon'
import CartItemRow from '@/components/cart/CartItemRow'
import CartSkeleton from '@/components/cart/CartSkeleton'
import CartSummary from '@/components/cart/CartSummary'
import EmptyCart from '@/components/cart/EmptyCart'
import { ROUTES } from '@/constants/routes'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import { formatVND } from '@/utils/format'

const FREE_SHIPPING_THRESHOLD = 1000000 // 1.000.000₫

export default function CartPage() {
  const { t } = useTranslation('cart')
  const { cart, isLoading, updateQuantity, removeItem, refresh } = useCart()

  useEffect(() => {
    void refresh()
  }, [refresh])
  const { showToast } = useToast()
  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set())
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  // Món hết hàng hoặc đang bị giữ cho 1 đơn chờ thanh toán thì không tick / checkout được
  const allAvailableItems = useMemo(
    () => cart.items.filter((item) => !item.isOutOfStock && !item.isReserved),
    [cart.items],
  )

  const selectedItems = useMemo(
    () => allAvailableItems.filter((item) => !deselectedIds.has(item.skuId)),
    [allAvailableItems, deselectedIds],
  )

  const isAllSelected =
    allAvailableItems.length > 0 && selectedItems.length === allAvailableItems.length

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setDeselectedIds(new Set(allAvailableItems.map((item) => item.skuId)))
    } else {
      setDeselectedIds(new Set())
    }
  }

  const handleToggleSelect = (skuId: string) => {
    setDeselectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(skuId)) next.delete(skuId)
      else next.add(skuId)
      return next
    })
  }

  const handleUpdateQuantity = async (skuId: string, nextQty: number) => {
    setUpdatingId(skuId)
    try {
      await updateQuantity(skuId, nextQty)
      showToast({ type: 'success', title: t('toast.updatedTitle'), message: t('toast.updatedMessage') })
    } catch (err) {
      showToast({ type: 'error', title: t('toast.updateFailedTitle'), message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleRemove = async (skuId: string) => {
    setUpdatingId(skuId)
    try {
      await removeItem(skuId)
      showToast({ type: 'success', title: t('toast.removedTitle'), message: t('toast.removedMessage') })
    } catch (err) {
      showToast({ type: 'error', title: t('toast.removalFailedTitle'), message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedItems.length === 0) return
    const ids = selectedItems.map((item) => item.skuId)
    setUpdatingId('bulk')
    try {
      for (const id of ids) {
        await removeItem(id)
      }
      setDeselectedIds(new Set())
      showToast({ type: 'success', title: t('toast.bulkRemovedTitle'), message: t('toast.bulkRemovedMessage') })
    } catch (err) {
      showToast({ type: 'error', title: t('toast.errorTitle'), message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  // Selected subtotal and counts
  const selectedCount = selectedItems.reduce((sum, item) => sum + item.quantity, 0)
  const selectedSubtotal = selectedItems.reduce((sum, item) => sum + item.subtotal, 0)
  const selectedItemIds = useMemo(() => selectedItems.map((item) => item.id ?? item.skuId), [selectedItems])

  // Free shipping progress calculation
  const shippingProgress = Math.min(100, Math.round((selectedSubtotal / FREE_SHIPPING_THRESHOLD) * 100))
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - selectedSubtotal)

  if (isLoading) {
    return (
      <main className="page-container py-6">
        <CartSkeleton />
      </main>
    )
  }

  if (cart.items.length === 0) {
    return (
      <main className="page-container py-8">
        <EmptyCart />
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8">
      {/* Breadcrumb */}
      <nav aria-label={t('page.breadcrumbAria')} className="flex items-center gap-1.5 text-xs text-text-secondary mb-3">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          {t('nav.home', { ns: 'common' })}
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">{t('page.title')}</span>
      </nav>

      {/* Stepper */}
      <CheckoutSteps currentStep="cart" />

      {/* Page Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h1 className="text-2xl font-bold text-text flex items-center gap-2">
          <span>{t('page.title')}</span>
          <span className="text-sm font-normal text-text-secondary">
            {t('page.itemCount', { count: cart.totalItems })}
          </span>
        </h1>
        <div className="flex items-center gap-4 text-xs text-text-secondary">
          <span className="flex items-center gap-1 text-success">
            <Icon name="lock" className="text-[15px]" />
            {t('page.sslEncrypted')}
          </span>
          <span className="hidden sm:inline text-line">|</span>
          <span className="hidden sm:flex items-center gap-1">
            <Icon name="schedule" className="text-[15px]" />
            {t('page.pricesLocked')}
          </span>
        </div>
      </div>

      {/* Free Shipping Progress Banner */}
      <div className="rounded border border-line border-l-4 border-l-brand bg-surface p-3.5 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-brand/10 flex items-center justify-center text-action shrink-0">
            <Icon name="local_shipping" className="text-[20px]" />
          </div>
          <div>
            <div className="font-semibold text-xs sm:text-sm text-text">
              {remainingForFreeShipping > 0 ? (
                <>
                  {t('page.freeShippingAddPrefix')}{' '}
                  <span className="text-price-red font-bold tabular-nums">{formatVND(remainingForFreeShipping)}</span>{' '}
                  {t('page.freeShippingAddMiddle')}{' '}
                  <span className="text-success font-bold">{t('page.freeShippingAddHighlight')}</span>
                </>
              ) : (
                <span className="text-success font-bold">{t('page.freeShippingUnlocked')}</span>
              )}
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              {t('page.freeShippingEligible')}
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full md:w-64 flex flex-col justify-center gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-text-secondary">{t('page.progress', { percent: shippingProgress })}</span>
            <span className="font-semibold text-text tabular-nums">
              {formatVND(selectedSubtotal)} / {formatVND(FREE_SHIPPING_THRESHOLD)}
            </span>
          </div>
          <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
            <div
              className="bg-brand h-2 rounded-full transition-all duration-300"
              style={{ width: `${shippingProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Cart Items */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* Bulk Selection Action Bar */}
          <div className="rounded border border-line bg-surface px-4 py-2.5 flex items-center justify-between text-xs sm:text-sm shadow-2xs">
            <label className="flex items-center gap-2 cursor-pointer select-none font-semibold text-text">
              <input
                type="checkbox"
                checked={isAllSelected}
                onChange={handleToggleSelectAll}
                className="w-4 h-4 rounded text-brand border-line focus:ring-0 cursor-pointer"
              />
              <span>{t('page.selectAll', { count: allAvailableItems.length })}</span>
            </label>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={selectedItems.length === 0 || updatingId !== null}
                className="text-text-secondary hover:text-danger flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Icon name="delete" className="text-[16px]" />
                <span>{t('page.deleteSelected', { count: selectedItems.length })}</span>
              </button>
            </div>
          </div>

          {/* Items Container */}
          <div className="rounded border border-line bg-surface overflow-hidden shadow-2xs">
            {cart.items.map((item) => (
              <CartItemRow
                key={item.skuId}
                item={item}
                isSelected={!deselectedIds.has(item.skuId) && !item.isOutOfStock && !item.isReserved}
                isUpdating={updatingId === item.skuId || updatingId === 'bulk'}
                onToggleSelect={handleToggleSelect}
                onUpdateQuantity={handleUpdateQuantity}
                onRemove={handleRemove}
              />
            ))}
          </div>
        </div>

        {/* Right Column: Order Summary */}
        <div className="lg:col-span-4">
          <CartSummary
            selectedCount={selectedCount}
            selectedSubtotal={selectedSubtotal}
            selectedItemIds={selectedItemIds}
          />
        </div>
      </div>
    </main>
  )
}
