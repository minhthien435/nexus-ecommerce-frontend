// Cart calls the real backend, API doc §4.2.
// A visitor who is not logged in has no access token: their cart lives in the browser (see guestCart.ts).
// Every function returns the up-to-date Cart so the UI never has to guess the new totals.
import type { AddToCartBody, Cart, UpdateCartItemBody } from '@/types'
import { ApiError } from './client/errors'
import { http } from './client/http'
import { tokenStore } from './client/tokenStore'
import { ENDPOINTS } from './endpoints'
import { guestCart } from './guestCart'

const isLoggedIn = () => !!tokenStore.get()

export async function getMyCart(): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.get()
  const { data } = await http.get<Cart>(ENDPOINTS.cart.root)
  return data
}

export async function addItem(body: AddToCartBody): Promise<Cart> {
  if (!isLoggedIn()) {
    // A guest cart cannot ask the server about the product, so the caller must pass its display info
    if (!body.snapshot) {
      throw new ApiError({ statusCode: 400, errorCode: 'VALIDATION_ERROR', message: 'We could not add this item. Please try again.' })
    }
    return guestCart.add({ variantId: body.variantId, ...body.snapshot }, body.quantity)
  }
  await http.post<unknown>(ENDPOINTS.cart.items, { variantId: body.variantId, quantity: body.quantity })
  return getMyCart()
}

export async function updateQuantity(variantId: string, quantity: UpdateCartItemBody['quantity']): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.update(variantId, quantity)
  await http.patch<unknown>(ENDPOINTS.cart.item(variantId), { quantity } satisfies UpdateCartItemBody)
  return getMyCart()
}

export async function removeItem(variantId: string): Promise<Cart> {
  if (!isLoggedIn()) return guestCart.remove(variantId)
  await http.delete<unknown>(ENDPOINTS.cart.item(variantId))
  return getMyCart()
}
