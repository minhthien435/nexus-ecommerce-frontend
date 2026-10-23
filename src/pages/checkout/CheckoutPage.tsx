import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ordersApi, toApiError, usersApi } from '@/api'
import CheckoutAddressSection from '@/components/checkout/CheckoutAddressSection'
import CheckoutItemsSection from '@/components/checkout/CheckoutItemsSection'
import CheckoutPaymentMethod from '@/components/checkout/CheckoutPaymentMethod'
import CheckoutSteps from '@/components/checkout/CheckoutSteps'
import CheckoutSummaryCard from '@/components/checkout/CheckoutSummaryCard'
import NexusLoader from '@/components/common/NexusLoader'
import Icon from '@/components/common/Icon'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import type { Address, CartItem, PaymentMethod } from '@/types'

const DEFAULT_SHIPPING_FEE = 30000 // 30.000₫
const FREE_SHIPPING_THRESHOLD = 1000000 // 1.000.000₫

interface CheckoutLocationState {
  selectedItemIds?: string[]
  discountAmount?: number
}

export default function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { cart, isLoading: isCartLoading, refresh: refreshCart } = useCart()
  const { showToast } = useToast()

  const locationState = location.state as CheckoutLocationState | null
  const selectedItemIds = locationState?.selectedItemIds

  // Fetch delivery addresses
  const addressesQuery = useAsync<Address[]>(() => usersApi.getAddresses(), [])
  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data])

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('STRIPE')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isInitialLoading, setIsInitialLoading] = useState(true)

  // Ensure 3D spinning logo displays gracefully on initial mount / reload
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false)
    }, 700)
    return () => clearTimeout(timer)
  }, [])

  // Pick default address when loaded
  const currentAddressId = useMemo(() => {
    if (selectedAddressId) return selectedAddressId
    const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0]
    return defaultAddr?.id ?? null
  }, [addresses, selectedAddressId])

  // Filter items to checkout
  const checkoutItems = useMemo<CartItem[]>(() => {
    const available = cart.items.filter((item) => !item.isOutOfStock)
    if (!selectedItemIds || selectedItemIds.length === 0) {
      return available
    }

    const selectedSet = new Set(selectedItemIds)
    const filtered = available.filter(
      (item) => selectedSet.has(item.id ?? '') || selectedSet.has(item.skuId),
    )
    return filtered.length > 0 ? filtered : available
  }, [cart.items, selectedItemIds])

  // Calculations
  const subtotal = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.subtotal, 0),
    [checkoutItems],
  )
  const discountAmount = locationState?.discountAmount ?? 0
  const shippingFee = subtotal >= FREE_SHIPPING_THRESHOLD || subtotal === 0 ? 0 : DEFAULT_SHIPPING_FEE
  const totalAmount = Math.max(0, subtotal + shippingFee - discountAmount)

  const handleAddressCreated = (newAddress: Address) => {
    addressesQuery.setData((prev = []) => [newAddress, ...prev])
    setSelectedAddressId(newAddress.id)
  }

  const handleSubmitCheckout = async () => {
    if (!currentAddressId) {
      showToast({
        type: 'error',
        title: 'Missing shipping address',
        message: 'Please select or add a delivery address to complete your order.',
      })
      return
    }

    if (checkoutItems.length === 0) {
      showToast({
        type: 'error',
        title: 'Cart is empty',
        message: 'Please add items to your cart before proceeding to checkout.',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const selectedCartItemIds = checkoutItems.map((item) => item.id ?? item.skuId)

      const result = await ordersApi.checkout({
        selectedCartItemIds,
        addressId: currentAddressId,
        paymentMethod,
      })

      showToast({
        type: 'success',
        title: 'Order initiated',
        message: 'Order created successfully. Proceeding to payment.',
      })

      // Refresh cart to reflect removed/reserved items
      await refreshCart()

      if (paymentMethod === 'STRIPE') {
        navigate(
          `${ROUTES.checkoutPayment}?sessionId=${encodeURIComponent(result.checkoutSessionId)}&amount=${result.totalAmount}`,
        )
      } else {
        const firstOrderId = result.orders[0]?.id ?? ''
        navigate(
          `${ROUTES.checkoutResult}?status=success&sessionId=${encodeURIComponent(result.checkoutSessionId)}&orderId=${firstOrderId}`,
        )
      }
    } catch (err) {
      const apiError = toApiError(err)
      if (apiError.statusCode === 409) {
        showToast({
          type: 'error',
          title: 'Stock or Price Changed',
          message:
            apiError.message ||
            'Some items in your cart had stock or price updates. Please review your cart.',
        })
        await refreshCart()
      } else {
        showToast({
          type: 'error',
          title: 'Checkout Failed',
          message: apiError.message || 'Could not place order. Please try again.',
        })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isCartLoading || isInitialLoading) {
    return (
      <main className="page-container py-16">
        <NexusLoader fullScreen />
      </main>
    )
  }

  if (checkoutItems.length === 0) {
    return (
      <main className="page-container py-12 text-center max-w-md mx-auto">
        <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center mx-auto text-text-secondary mb-4">
          <Icon name="shopping_cart" className="text-3xl" />
        </div>
        <h1 className="text-xl font-bold text-text mb-2">No items to checkout</h1>
        <p className="text-sm text-text-secondary mb-6 leading-relaxed">
          Your selected checkout items are no longer available or your cart is empty.
        </p>
        <Link to={ROUTES.cart}>
          <Button className="bg-brand hover:bg-brand/90 text-white font-semibold text-xs">
            Return to Shopping Cart
          </Button>
        </Link>
      </main>
    )
  }

  return (
    <main className="page-container py-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-text-secondary mb-4">
        <Link to={ROUTES.home} className="hover:text-action transition-colors">
          Home
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <Link to={ROUTES.cart} className="hover:text-action transition-colors">
          Cart
        </Link>
        <Icon name="chevron_right" className="text-[14px]" />
        <span className="text-text font-semibold">Checkout & Review</span>
      </nav>

      {/* Stepper */}
      <CheckoutSteps currentStep="shipping" />

      {/* Main Grid: 8 Cols Form / 4 Cols Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Area */}
        <div className="lg:col-span-8 space-y-6">
          <CheckoutAddressSection
            addresses={addresses}
            selectedAddressId={currentAddressId}
            isLoading={addressesQuery.loading}
            onSelectAddress={setSelectedAddressId}
            onAddressCreated={handleAddressCreated}
          />

          <CheckoutItemsSection items={checkoutItems} />

          <CheckoutPaymentMethod
            selectedMethod={paymentMethod}
            onChangeMethod={setPaymentMethod}
          />
        </div>

        {/* Right Sticky Sidebar Area */}
        <div className="lg:col-span-4">
          <CheckoutSummaryCard
            itemsCount={checkoutItems.length}
            subtotal={subtotal}
            shippingFee={shippingFee}
            discountAmount={discountAmount}
            totalAmount={totalAmount}
            paymentMethod={paymentMethod}
            isSubmitting={isSubmitting}
            disabled={!currentAddressId || isSubmitting}
            onSubmit={handleSubmitCheckout}
          />
        </div>
      </div>
    </main>
  )
}
