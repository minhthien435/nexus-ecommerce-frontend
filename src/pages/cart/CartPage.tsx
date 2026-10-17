import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { toApiError } from '@/api'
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
  const { cart, isLoading, updateQuantity, removeItem } = useCart()
  const { showToast } = useToast()
  const [deselectedIds, setDeselectedIds] = useState<Set<string>>(new Set())
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const allAvailableItems = useMemo(
    () => cart.items.filter((item) => !item.isOutOfStock),
    [cart.items],
  )

  const selectedItems = useMemo(
    () => allAvailableItems.filter((item) => !deselectedIds.has(item.variantId)),
    [allAvailableItems, deselectedIds],
  )

  const isAllSelected =
    allAvailableItems.length > 0 && selectedItems.length === allAvailableItems.length

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setDeselectedIds(new Set(allAvailableItems.map((item) => item.variantId)))
    } else {
      setDeselectedIds(new Set())
    }
  }

  const handleToggleSelect = (variantId: string) => {
    setDeselectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(variantId)) next.delete(variantId)
      else next.add(variantId)
      return next
    })
  }

  const handleUpdateQuantity = async (variantId: string, nextQty: number) => {
    setUpdatingId(variantId)
    try {
      await updateQuantity(variantId, nextQty)
      showToast({ type: 'success', title: 'Cart updated', message: 'Item quantity updated.' })
    } catch (err) {
      showToast({ type: 'error', title: 'Update failed', message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleRemove = async (variantId: string) => {
    setUpdatingId(variantId)
    try {
      await removeItem(variantId)
      showToast({ type: 'success', title: 'Item removed', message: 'Item was removed from your cart.' })
    } catch (err) {
      showToast({ type: 'error', title: 'Removal failed', message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedItems.length === 0) return
    const ids = selectedItems.map((item) => item.variantId)
    setUpdatingId('bulk')
    try {
      for (const id of ids) {
        await removeItem(id)
      }
      setDeselectedIds(new Set())
      showToast({ type: 'success', title: 'Items removed', message: 'Selected items were removed.' })
    } catch (err) {
      showToast({ type: 'error', title: 'Error', message: toApiError(err).message })
    } finally {
      setUpdatingId(null)
    }
  }

  // Selected subtotal and counts
  const { selectedCount, selectedSubtotal, hasOutOfStockSelected } = useMemo(() => {
    let count = 0
    let subtotal = 0
    let hasOutOfStock = false

    cart.items.forEach((item) => {
      const isSelected = !deselectedIds.has(item.variantId) && !item.isOutOfStock
      if (isSelected) {
        count += item.quantity
        subtotal += item.subtotal
      }
      if (item.isOutOfStock && !deselectedIds.has(item.variantId)) {
        hasOutOfStock = true
      }
    })

    return { selectedCount: count, selectedSubtotal: subtotal, hasOutOfStockSelected: hasOutOfStock }
  }, [cart.items, deselectedIds])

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
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-secondary mb-3">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          Home
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">Shopping Cart</span>
      </nav>

      {/* Page Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
        <h1 className="text-2xl font-bold text-text flex items-center gap-2">
          <span>Shopping Cart</span>
          <span className="text-sm font-normal text-text-secondary">
            ({cart.totalItems} item{cart.totalItems === 1 ? '' : 's'})
          </span>
        </h1>
        <div className="flex items-center gap-4 text-xs text-text-secondary">
          <span className="flex items-center gap-1 text-success">
            <Icon name="lock" className="text-[15px]" />
            256-bit SSL Escrow Encrypted
          </span>
          <span className="hidden sm:inline text-line">|</span>
          <span className="hidden sm:flex items-center gap-1">
            <Icon name="schedule" className="text-[15px]" />
            Prices locked for 30 minutes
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
                  Add <span className="text-price-red font-bold font-mono">{formatVND(remainingForFreeShipping)}</span> more to unlock{' '}
                  <span className="text-success font-bold">Free 24h Express Shipping!</span>
                </>
              ) : (
                <span className="text-success font-bold">🎉 Congratulations! You have unlocked Free 24h Express Shipping!</span>
              )}
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              Eligible on all Nexus Mall and Escrow Verified storefront orders.
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="w-full md:w-64 flex flex-col justify-center gap-1">
          <div className="flex justify-between text-xs">
            <span className="text-text-secondary">Progress: {shippingProgress}%</span>
            <span className="font-semibold text-text font-mono">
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
              <span>Select All ({allAvailableItems.length} available items)</span>
            </label>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={handleDeleteSelected}
                disabled={selectedItems.length === 0 || updatingId !== null}
                className="text-text-secondary hover:text-danger flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Icon name="delete" className="text-[16px]" />
                <span>Delete selected ({selectedItems.length})</span>
              </button>
            </div>
          </div>

          {/* Items Container */}
          <div className="rounded border border-line bg-surface overflow-hidden shadow-2xs">
            {cart.items.map((item) => (
              <CartItemRow
                key={item.variantId}
                item={item}
                isSelected={!deselectedIds.has(item.variantId) && !item.isOutOfStock}
                isUpdating={updatingId === item.variantId || updatingId === 'bulk'}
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
            hasOutOfStockSelected={hasOutOfStockSelected}
          />
        </div>
      </div>
    </main>
  )
}
