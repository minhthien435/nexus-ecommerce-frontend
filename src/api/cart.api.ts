// Cart calls the real backend, API doc §4.2.
// A visitor who is not logged in has no access token: their cart lives in the browser (see guestCart.ts).
// Every function returns the up-to-date Cart so the UI never has to guess the new totals.
import type { AddToCartBody, Cart, CartItem, UpdateCartItemBody } from '@/types'
import { cartFlashDealWarningText, toCartItemFlashDeal, type RawCartItemFlashDeal } from '@/utils/flashDeal'
import { ApiError } from './client/errors'
import { http } from './client/http'
import { tokenStore } from './client/tokenStore'
import { ENDPOINTS } from './endpoints'
import { guestCart } from './guestCart'

const isLoggedIn = () => !!tokenStore.get()

interface RawBackendCartItem {
  id?: string
  cartId?: string
  skuId: string
  productId?: string
  productName?: string
  productSlug?: string
  skuCode?: string
  variantAttributes?: Record<string, unknown> | null
  quantity: number
  currency?: string | null
  unitPrice?: string | number | null
  unitPriceSnapshot?: string | number
  currentPrice?: string | number | null
  lineTotal?: string | number | null
  priceChanged?: boolean
  availableQuantity?: number
  isAvailable?: boolean
  includedInSubtotal?: boolean
  exclusionReason?: string | null
  warning?: string | null
  isReserved?: boolean
  reservedOrderId?: string | null
  reservationExpiresAt?: string | null
  flashDeal?: RawCartItemFlashDeal | null
  flashDealWarningCode?: string | null
  flashDealWarning?: string | null
  imageUrl?: string
  primaryImageUrl?: string | null
  weightGrams?: number | string | null
  sku?:
    | string
    | {
        id?: string
        skuCode?: string
        productName?: string
        primaryImageUrl?: string | null
        weightGrams?: number | string | null
        variantAttributes?: Record<string, string>
      }
    | null
  subtotal?: number
}

interface RawBackendCart {
  id?: string
  cartId?: string
  userId?: string
  status?: string
  items?: RawBackendCartItem[]
  totalItems?: number
  subtotal?: string | number
  grandTotal?: number
  currency?: string
}

function toCart(raw: RawBackendCart): Cart {
  const items: CartItem[] = (raw.items ?? []).map((it) => {
    const skuObj = typeof it.sku === 'object' && it.sku !== null ? it.sku : null
    const productName = it.productName ?? skuObj?.productName ?? 'Product'
    const skuCode = it.skuCode ?? (typeof it.sku === 'string' ? it.sku : (skuObj?.skuCode ?? it.skuId))
    const unitPrice = Number(it.unitPrice ?? it.currentPrice ?? it.unitPriceSnapshot ?? 0)
    const subtotal = Number(it.lineTotal ?? it.subtotal ?? unitPrice * it.quantity)
    const imageUrl = it.imageUrl ?? it.primaryImageUrl ?? skuObj?.primaryImageUrl ?? ''
    const rawWeight = Number(it.weightGrams ?? skuObj?.weightGrams ?? 0)
    const weightGrams = rawWeight > 0 ? rawWeight : undefined
    const isOutOfStock =
      it.isAvailable !== undefined
        ? !it.isAvailable
        : it.availableQuantity !== undefined
          ? it.availableQuantity <= 0
          : false
    const isPriceChanged = it.priceChanged ?? false
    const previousPrice = it.unitPriceSnapshot ? Number(it.unitPriceSnapshot) : undefined
    // BE chỉ nhả món khi có thao tác ghi (sửa / xoá / checkout) sau hạn giữ, lúc đọc giỏ vẫn báo isReserved.
    // Quá hạn giữ thì coi như đã nhả (BE cho sửa / xoá / đặt lại), tránh khoá mãi món của đơn đã huỷ
    const reservationOver = it.reservationExpiresAt != null && new Date(it.reservationExpiresAt).getTime() <= Date.now()
    const isReserved = !reservationOver && (it.isReserved ?? Boolean(it.reservedOrderId))
    const flashDeal = toCartItemFlashDeal(it.flashDeal)
    const flashDealWarning = it.flashDealWarning ?? cartFlashDealWarningText(it.flashDealWarningCode, it.warning)

    return {
      id: it.id ?? it.skuId,
      skuId: it.skuId,
      productName,
      productSlug: it.productSlug,
      sku: skuCode,
      quantity: it.quantity,
      unitPrice,
      subtotal,
      imageUrl,
      weightGrams,
      isOutOfStock,
      isPriceChanged,
      previousPrice,
      isReserved,
      reservedOrderId: isReserved ? (it.reservedOrderId ?? null) : null,
      reservationExpiresAt: isReserved ? (it.reservationExpiresAt ?? null) : null,
      flashDeal,
      flashDealWarningCode: it.flashDealWarningCode ?? null,
      flashDealWarning,
    }
  })

  const totalItems = raw.totalItems ?? items.reduce((sum, item) => sum + item.quantity, 0)
  const grandTotal = Number(raw.grandTotal ?? raw.subtotal ?? items.reduce((sum, item) => sum + item.subtotal, 0))

  return {
    cartId: raw.cartId ?? raw.id ?? '',
    items,
    totalItems,
    grandTotal,
  }
}

export async function getMyCart(): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.get()
  const { data } = await http.get<RawBackendCart>(ENDPOINTS.cart.root)
  return toCart(data)
}

export async function addItem(body: AddToCartBody): Promise<Cart> {
  if (!isLoggedIn()) {
    // A guest cart cannot ask the server about the product, so the caller must pass its display info
    if (!body.snapshot) {
      throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'We could not add this item. Please try again.' })
    }
    return guestCart.add({ skuId: body.skuId, ...body.snapshot }, body.quantity)
  }
  // BE trả về toàn bộ trạng thái giỏ hàng (Full Cart State) - Single Source of Truth
  const { data } = await http.post<RawBackendCart>(ENDPOINTS.cart.items, { skuId: body.skuId, quantity: body.quantity })
  return data ? toCart(data) : getMyCart()
}

export async function updateQuantity(skuId: string, quantity: UpdateCartItemBody['quantity']): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.update(skuId, quantity)
  const { data } = await http.patch<RawBackendCart>(ENDPOINTS.cart.items, { skuId, quantity } satisfies UpdateCartItemBody)
  return data ? toCart(data) : getMyCart()
}

// BE không còn API xoá riêng: xoá món = đổi số lượng về 0
export async function removeItem(skuId: string): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.remove(skuId)
  return updateQuantity(skuId, 0)
}
