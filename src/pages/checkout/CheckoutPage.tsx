import { useMemo, useRef, useState } from 'react'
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
import { STRIPE_MIN_ORDER_VND } from '@/constants/business'
import { ROUTES } from '@/constants/routes'
import { useAsync } from '@/hooks/useAsync'
import { useCart } from '@/hooks/useCart'
import { useToast } from '@/hooks/useToast'
import type { Address, CartItem, CheckoutLocationState, PaymentMethod } from '@/types'
import { formatVND } from '@/utils/format'

export default function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { cart, isLoading: isCartLoading, refresh: refreshCart } = useCart()
  const { showToast } = useToast()

  // Giỏ hàng truyền id các dòng đã tick. Không có (vào thẳng /checkout) thì đặt mọi món đặt được
  const selectedItemIds = (location.state as CheckoutLocationState | null)?.selectedItemIds

  // Fetch delivery addresses
  const addressesQuery = useAsync<Address[]>(() => usersApi.getAddresses(), [])
  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data])

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [chosenMethod, setPaymentMethod] = useState<PaymentMethod>('STRIPE')
  const [isSubmitting, setIsSubmitting] = useState(false)
  // Khoá đồng bộ: 2 cú bấm sát nhau vẫn chạy trước khi React kịp render nút disabled
  const submittingRef = useRef(false)

  // Pick default address when loaded
  const currentAddressId = useMemo(() => {
    if (selectedAddressId) return selectedAddressId
    const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0]
    return defaultAddr?.id ?? null
  }, [addresses, selectedAddressId])

  // Filter items to checkout. Bỏ món hết hàng và món đang bị giữ cho 1 đơn chờ thanh toán (BE trả 409)
  const checkoutItems = useMemo<CartItem[]>(() => {
    const available = cart.items.filter((item) => !item.isOutOfStock && !item.isReserved)
    if (!selectedItemIds) return available
    const selectedSet = new Set(selectedItemIds)
    return available.filter((item) => selectedSet.has(item.id ?? item.skuId) || selectedSet.has(item.skuId))
  }, [cart.items, selectedItemIds])

  // Calculations. BE chưa tính phí ship (0₫) và chưa có voucher
  const subtotal = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.subtotal, 0),
    [checkoutItems],
  )
  const shippingFee = 0
  const totalAmount = subtotal + shippingFee
  // Đơn dưới mức tối thiểu của Stripe: khoá thẻ, dùng COD (lựa chọn của người mua giữ nguyên, thêm hàng thì tự quay lại)
  const cardTooSmall = totalAmount < STRIPE_MIN_ORDER_VND
  const paymentMethod: PaymentMethod = cardTooSmall ? 'COD' : chosenMethod

  const handleAddressCreated = (newAddress: Address) => {
    addressesQuery.setData((prev = []) => [newAddress, ...prev])
    setSelectedAddressId(newAddress.id)
  }

  const handleSubmitCheckout = async () => {
    if (submittingRef.current) return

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

    submittingRef.current = true
    setIsSubmitting(true)
    try {
      const result = await ordersApi.checkout({
        selectedCartItemIds: checkoutItems.map((item) => item.id ?? item.skuId),
        addressId: currentAddressId,
        paymentMethod,
      })

      // Rời trang ngay (replace: bấm Back không quay lại form vừa đặt). Nút giữ trạng thái khoá tới lúc đó
      const [firstOrder] = result.orders
      if (result.orders.length > 1) {
        // Giỏ có hàng của nhiều shop → BE tách mỗi shop 1 đơn, mỗi đơn thanh toán riêng
        showToast({
          type: 'success',
          title: `${result.orders.length} orders placed`,
          message:
            paymentMethod === 'STRIPE'
              ? 'Your items come from different shops, so each shop has its own order. Pay each one below.'
              : 'Your items come from different shops, so each shop has its own order.',
        })
        const status = paymentMethod === 'STRIPE' ? '?status=PENDING_PAYMENT' : ''
        navigate(`${ROUTES.account.orders}${status}`, { replace: true })
      } else if (paymentMethod === 'STRIPE') {
        navigate(`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(firstOrder.id)}`, { replace: true })
      } else {
        navigate(`${ROUTES.checkoutResult}?paymentMethod=COD&orderId=${encodeURIComponent(firstOrder.id)}`, { replace: true })
      }
      // Giỏ đã đổi (COD: món bị xoá, Stripe: món bị giữ). Tải lại sau khi đã chuyển trang
      void refreshCart()
    } catch (err) {
      submittingRef.current = false
      setIsSubmitting(false)
      const apiError = toApiError(err)
      if (apiError.errorCode === 'CART_ITEM_RESERVED') {
        showToast({
          type: 'error',
          title: 'Items already in a pending order',
          message: 'Some items are held for an order waiting for payment. Pay or cancel that order in My orders.',
        })
        await refreshCart()
      } else if (apiError.statusCode === 409) {
        showToast({
          type: 'error',
          title: 'Stock or Price Changed',
          message: 'Some items in your cart had stock or price updates. Please review your cart.',
        })
        await refreshCart()
      } else {
        showToast({
          type: 'error',
          title: 'Checkout Failed',
          message: apiError.message || 'Could not place order. Please try again.',
        })
      }
    }
  }

  if (isCartLoading) {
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
      <CheckoutSteps currentStep="shipping" back={{ to: ROUTES.cart, label: 'Back to cart' }} />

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
            cardDisabledReason={cardTooSmall ? `Card payment needs an order of at least ${formatVND(STRIPE_MIN_ORDER_VND)}.` : null}
          />
        </div>

        {/* Right Sticky Sidebar Area */}
        <div className="lg:col-span-4">
          <CheckoutSummaryCard
            itemsCount={checkoutItems.length}
            subtotal={subtotal}
            shippingFee={shippingFee}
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
