import { useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { coinApi, ordersApi, shippingApi, toApiError, usersApi } from '@/api'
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
import type { Address, CartItem, CheckoutLocationState, CoinWallet, PaymentMethod, ShippingQuote } from '@/types'
import { applyCoinDiscount, maxRedeemableCoins } from '@/utils/coin'
import { buildExpectedFlashDeals } from '@/utils/flashDeal'
import { formatVND } from '@/utils/format'
import { addressQuoteKey } from '@/utils/address'
import { isGhnAddress } from '@/utils/shipment'

const isFlashDealError = (errorCode: string) => errorCode.startsWith('FLASH_DEAL_')

export default function CheckoutPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { cart, isLoading: isCartLoading, refresh: refreshCart } = useCart()
  const { showToast } = useToast()

  // Giỏ hàng truyền id các dòng đã tick. Không có (vào thẳng /checkout) thì đặt mọi món đặt được
  const selectedItemIds = (location.state as CheckoutLocationState | null)?.selectedItemIds

  // Fetch delivery addresses & Nexus Coin wallet
  const addressesQuery = useAsync<Address[]>(() => usersApi.getAddresses(), [])
  const addresses = useMemo(() => addressesQuery.data ?? [], [addressesQuery.data])
  const walletQuery = useAsync<CoinWallet>(() => coinApi.getWallet(), [])

  const [selectedAddressId, setSelectedAddressId] = useState<string | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('PAYOS')
  const [useCoinsEnabled, setUseCoinsEnabled] = useState(false)
  const [requestedCoins, setRequestedCoins] = useState<number | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [flashDealError, setFlashDealError] = useState<string | null>(null)
  const [isReloadingCart, setIsReloadingCart] = useState(false)
  // Khoá đồng bộ: 2 cú bấm sát nhau vẫn chạy trước khi React kịp render nút disabled
  const submittingRef = useRef(false)

  // Pick default address when loaded
  const currentAddressId = useMemo(() => {
    if (selectedAddressId) return selectedAddressId
    const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0]
    return defaultAddr?.id ?? null
  }, [addresses, selectedAddressId])

  const selectedAddress = useMemo(
    () => addresses.find((a) => a.id === currentAddressId) ?? null,
    [addresses, currentAddressId],
  )

  // Filter items to checkout. Bỏ món hết hàng và món đang bị giữ cho 1 đơn chờ thanh toán (BE trả 409)
  const checkoutItems = useMemo<CartItem[]>(() => {
    const available = cart.items.filter((item) => !item.isOutOfStock && !item.isReserved)
    if (!selectedItemIds) return available
    const selectedSet = new Set(selectedItemIds)
    return available.filter((item) => selectedSet.has(item.id ?? item.skuId) || selectedSet.has(item.skuId))
  }, [cart.items, selectedItemIds])

  // Trạng thái tính phí vận chuyển GHN (FE-01b)
  const ghnAddressValid = Boolean(selectedAddress && isGhnAddress(selectedAddress))
  const canQuoteFee = ghnAddressValid && checkoutItems.length > 0

  // Báo giá GHN (BE ee83576): BE tự tính cân nặng từ sản phẩm, mỗi shop 1 kiện; tổng phí = cộng phí các shop.
  // Đổi / SỬA địa chỉ hoặc đổi món đang chọn thì báo giá lại ngay (addressQuoteKey đổi cả khi sửa tỉnh / phường của
  // địa chỉ đang chọn, không chỉ khi đổi id). Khi đặt hàng BE tự lấy báo giá mới
  const selectedCartItemIds = useMemo(() => checkoutItems.map((item) => item.id ?? item.skuId), [checkoutItems])
  const quoteAddressKey = addressQuoteKey(selectedAddress)
  const feeQuery = useAsync<ShippingQuote | null>(
    () =>
      canQuoteFee && selectedAddress
        ? shippingApi.quoteShipping({ addressId: selectedAddress.id, selectedCartItemIds })
        : Promise.resolve(null),
    [canQuoteFee, quoteAddressKey, selectedCartItemIds.join(',')],
  )

  const feeApiError = useMemo(() => {
    if (!feeQuery.error) return null
    console.error('[checkout] GHN shipping quote failed:', feeQuery.error)
    return toApiError(feeQuery.error)
  }, [feeQuery.error])

  const isCalculatingFee = canQuoteFee && feeQuery.loading
  // Địa chỉ cũ 3 cấp: BE từ chối báo giá (400 "An upgraded GHN two-level saved address is required")
  const isLegacyAddress = Boolean(selectedAddress && !ghnAddressValid)
  // Mã lỗi BE → câu cho người mua. Từ BE ab82834 GHN từ chối địa chỉ (vd tên đường không nằm trong phường đã chọn)
  // có mã riêng GHN_ADDRESS_INVALID; GHN_REQUEST_FAILED chỉ còn là GHN tạm lỗi
  const shippingFeeError = !feeApiError
    ? null
    : feeApiError.errorCode === 'SHIPPING_WEIGHT_MISSING'
      ? 'An item in your order has no shipping weight yet, so GHN cannot quote it. Please contact the shop or remove the item.'
      : feeApiError.errorCode === 'GHN_ORIGIN_UNAVAILABLE' || feeApiError.errorCode === 'GHN_CONFIG_MISSING'
        ? 'Shipping is not set up yet. Please contact Nexus Support.'
        : feeApiError.errorCode === 'GHN_ADDRESS_INVALID'
          ? 'GHN cannot deliver to this address. Check that the street belongs to the selected ward, then edit the address.'
          : 'Could not calculate GHN shipping fee right now. Please try again.'
  const shippingQuote = canQuoteFee && !feeApiError ? (feeQuery.data ?? null) : null

  // Tổng tiền hiển thị = Tạm tính + Phí ship GHN (khi đặt hàng BE tự tính lại phí ship)
  const subtotal = useMemo(
    () => checkoutItems.reduce((sum, item) => sum + item.subtotal, 0),
    [checkoutItems],
  )
  const shippingFee = shippingQuote?.totalFee ?? 0
  const totalAmount = subtotal + shippingFee

  // Tính giảm giá bằng Nexus Coins (chỉ áp dụng khi thanh toán PayOS, dùng availableBalance)
  const wallet = walletQuery.data ?? null
  const availableBalance = wallet?.availableBalance ?? 0
  const maxCoins = useMemo(
    () => maxRedeemableCoins({ subtotal, total: totalAmount, availableBalance, policy: wallet ?? undefined }),
    [subtotal, totalAmount, availableBalance, wallet],
  )
  const coinSummary = useMemo(
    () =>
      applyCoinDiscount({
        subtotal,
        shippingFee,
        total: totalAmount,
        requestedCoins: paymentMethod === 'PAYOS' && useCoinsEnabled ? (requestedCoins ?? maxCoins) : 0,
        availableBalance,
        policy: wallet ?? undefined,
      }),
    [subtotal, shippingFee, totalAmount, paymentMethod, useCoinsEnabled, requestedCoins, maxCoins, availableBalance, wallet],
  )

  const handleToggleUseCoins = (enabled: boolean) => {
    setUseCoinsEnabled(enabled)
    setRequestedCoins(enabled ? maxCoins : 0)
  }

  const handleChangeCoins = (coins: number) => {
    setRequestedCoins(coins)
    if (!useCoinsEnabled && coins > 0) setUseCoinsEnabled(true)
  }

  const handleAddressCreated = (newAddress: Address) => {
    addressesQuery.setData((prev = []) => [newAddress, ...prev])
    setSelectedAddressId(newAddress.id)
  }

  const handleAddressUpdated = (updatedAddress: Address) => {
    addressesQuery.setData((prev = []) => prev.map((a) => (a.id === updatedAddress.id ? updatedAddress : a)))
    setSelectedAddressId(updatedAddress.id)
  }

  const handleReloadCart = async () => {
    setIsReloadingCart(true)
    try {
      await refreshCart()
      // Giá hoặc số lượng đổi sau khi tải lại giỏ → đặt lại lựa chọn Coin để tránh vượt trần 30% mới
      setUseCoinsEnabled(false)
      setRequestedCoins(null)
      setFlashDealError(null)
    } finally {
      setIsReloadingCart(false)
    }
  }

  const handleSubmitCheckout = async () => {
    if (submittingRef.current) return
    setFlashDealError(null)

    if (!currentAddressId) {
      showToast({
        type: 'error',
        title: 'Missing shipping address',
        message: 'Please select or add a delivery address to complete your order.',
      })
      return
    }

    if (isLegacyAddress) {
      showToast({
        type: 'error',
        title: 'Address update required',
        message: 'Please update the province, district, and ward of your address to calculate GHN shipping.',
      })
      return
    }

    if (isCalculatingFee || shippingFeeError) {
      showToast({
        type: 'error',
        title: 'Shipping fee unavailable',
        message: 'Please wait for GHN shipping fee calculation or retry before placing your order.',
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
      const expectedFlashDeals = buildExpectedFlashDeals(checkoutItems)
      const result = await ordersApi.checkout({
        selectedCartItemIds: checkoutItems.map((item) => item.id ?? item.skuId),
        addressId: currentAddressId,
        paymentMethod,
        useCoins: paymentMethod === 'PAYOS' && coinSummary.useCoins > 0 ? coinSummary.useCoins : undefined,
        expectedFlashDeals: expectedFlashDeals.length > 0 ? expectedFlashDeals : undefined,
      })

      // Rời trang ngay (replace: bấm Back không quay lại form vừa đặt). Nút giữ trạng thái khoá tới lúc đó
      const [firstOrder] = result.orders
      if (result.coinDiscountAmount && result.coinDiscountAmount > 0 && result.orders.length === 1) {
        showToast({
          type: 'success',
          title: 'Nexus Coins applied',
          message: `Saved ${formatVND(result.coinDiscountAmount)}. Total payable: ${formatVND(result.payableAmount ?? result.totalAmount)}.`,
        })
      }
      if (result.orders.length > 1) {
        // Giỏ có hàng của nhiều shop → BE tách mỗi shop 1 đơn, mỗi đơn thanh toán riêng
        showToast({
          type: 'success',
          title: `${result.orders.length} orders placed`,
          message:
            paymentMethod === 'PAYOS'
              ? 'Your items come from different shops, so each shop has its own order. Pay each one below.'
              : 'Your items come from different shops, so each shop has its own order.',
        })
        const status = paymentMethod === 'PAYOS' ? '?status=PENDING_PAYMENT' : ''
        navigate(`${ROUTES.account.orders}${status}`, { replace: true })
      } else if (paymentMethod === 'PAYOS') {
        navigate(`${ROUTES.checkoutPayment}?orderId=${encodeURIComponent(firstOrder.id)}`, { replace: true })
      } else {
        navigate(`${ROUTES.checkoutResult}?paymentMethod=COD&orderId=${encodeURIComponent(firstOrder.id)}`, { replace: true })
      }
      // Giỏ đã đổi (COD: món bị xoá, PayOS: món bị giữ chờ thanh toán). Tải lại sau khi đã chuyển trang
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
      } else if (apiError.errorCode === 'COIN_INSUFFICIENT_BALANCE' || apiError.errorCode === 'COIN_DISCOUNT_LIMIT_EXCEEDED') {
        showToast({
          type: 'error',
          title: 'Cannot apply Nexus Coins',
          message: apiError.message,
        })
        void walletQuery.reload()
      } else if (isFlashDealError(apiError.errorCode)) {
        setFlashDealError(apiError.message)
        showToast({
          type: 'error',
          title: 'Flash Deal updated',
          message: apiError.message,
        })
      } else if (apiError.statusCode === 409) {
        showToast({
          type: 'error',
          title: 'Stock or Price Changed',
          message: 'Some items in your cart had stock or price updates. Please review your cart.',
        })
        await refreshCart()
        setUseCoinsEnabled(false)
        setRequestedCoins(null)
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

      {flashDealError && (
        <div
          role="alert"
          className="mb-6 flex flex-col gap-3 rounded border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-2.5">
            <Icon name="bolt" className="mt-0.5 shrink-0 text-[20px] text-amber-700" />
            <div>
              <p className="m-0 font-semibold">Flash Deal status changed</p>
              <p className="m-0 mt-0.5 text-xs text-amber-900">{flashDealError}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button type="button" size="sm" onClick={handleReloadCart} disabled={isReloadingCart}>
              <Icon name="refresh" className="text-[16px]" />
              {isReloadingCart ? 'Reloading…' : 'Reload cart'}
            </Button>
            <Button asChild type="button" size="sm" variant="secondary">
              <Link to={ROUTES.cart}>Back to cart</Link>
            </Button>
          </div>
        </div>
      )}

      {/* Main Grid: 8 Cols Form / 4 Cols Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Form Area */}
        <div className="lg:col-span-8 space-y-6">
          <CheckoutAddressSection
            addresses={addresses}
            selectedAddressId={currentAddressId}
            isLoading={addressesQuery.loading}
            isLegacyAddress={isLegacyAddress}
            onSelectAddress={setSelectedAddressId}
            onAddressCreated={handleAddressCreated}
            onAddressUpdated={handleAddressUpdated}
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
            totalWeightGrams={shippingQuote?.sellers.reduce((sum, s) => sum + s.weightGrams, 0) ?? 0}
            subtotal={subtotal}
            shippingFee={shippingFee}
            expectedDeliveryTime={null}
            isCalculatingFee={isCalculatingFee}
            shippingFeeError={shippingFeeError}
            isLegacyAddress={isLegacyAddress}
            onRetryFee={feeQuery.reload}
            hasAddress={Boolean(selectedAddress)}
            totalAmount={totalAmount}
            paymentMethod={paymentMethod}
            isSubmitting={isSubmitting}
            disabled={!currentAddressId || isSubmitting || isCalculatingFee || isLegacyAddress || Boolean(shippingFeeError)}
            onSubmit={handleSubmitCheckout}
            wallet={wallet}
            walletLoading={walletQuery.loading}
            useCoinsEnabled={useCoinsEnabled}
            onToggleUseCoins={handleToggleUseCoins}
            selectedCoins={coinSummary.useCoins}
            maxCoins={coinSummary.maxCoins}
            onChangeCoins={handleChangeCoins}
            coinDiscountAmount={coinSummary.coinDiscountAmount}
            payableAmount={coinSummary.payableAmount}
          />
        </div>
      </div>
    </main>
  )
}
