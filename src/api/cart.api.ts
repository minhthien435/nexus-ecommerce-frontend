// Cart calls the real backend, API doc §4.2.
// A visitor who is not logged in has no access token: their cart lives in the browser (see guestCart.ts).
// Every function returns the up-to-date Cart so the UI never has to guess the new totals.
import type { AddToCartBody, Cart, CartItem, UpdateCartItemBody } from '@/types'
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
  quantity: number
  isAvailable?: boolean
  exclusionReason?: string | null
  priceChanged?: boolean
  unitPriceSnapshot?: string | number
  currentPrice?: string | number | null
  lineTotal?: string | number | null
  currency?: string | null
  productName?: string
  sku?:
    | string
    | {
        id?: string
        skuCode?: string
        productName?: string
        primaryImageUrl?: string | null
        variantAttributes?: Record<string, string>
      }
    | null
  imageUrl?: string
  unitPrice?: number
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
    const skuCode = typeof it.sku === 'string' ? it.sku : (skuObj?.skuCode ?? it.skuId)
    const unitPrice = Number(it.unitPrice ?? it.currentPrice ?? it.unitPriceSnapshot ?? 0)
    const subtotal = Number(it.subtotal ?? it.lineTotal ?? unitPrice * it.quantity)
    const imageUrl = it.imageUrl ?? skuObj?.primaryImageUrl ?? ''
    const isOutOfStock = it.isAvailable !== undefined ? !it.isAvailable : false
    const isPriceChanged = it.priceChanged ?? false
    const previousPrice = it.unitPriceSnapshot ? Number(it.unitPriceSnapshot) : undefined

    return {
      skuId: it.skuId,
      productName,
      sku: skuCode,
      quantity: it.quantity,
      unitPrice,
      subtotal,
      imageUrl,
      isOutOfStock,
      isPriceChanged,
      previousPrice,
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
  const { data } = await http.patch<RawBackendCart>(ENDPOINTS.cart.item(skuId), { quantity } satisfies UpdateCartItemBody)
  return data ? toCart(data) : getMyCart()
}

export async function removeItem(skuId: string): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.remove(skuId)
  const { data } = await http.delete<RawBackendCart>(ENDPOINTS.cart.item(skuId))
  return data ? toCart(data) : getMyCart()
}
