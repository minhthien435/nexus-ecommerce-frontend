// The guest cart: items added by a visitor who is not logged in.
// The backend team has not answered yet whether it stores guest carts (Sprint 2 question 6),
// so the browser keeps it. It is shared by the real and the mock cart API.
import type { GuestCartItem } from '@/types'
import { createLocalCart } from './localCart'

export const guestCart = createLocalCart('nexus-guest-cart', 'guest-cart')

/** Lines to send to the backend after login so it can merge them into the user's cart (NEX-204 AC-3) */
export const getGuestCartItems = (): GuestCartItem[] =>
  guestCart.lines().map(({ variantId, quantity }) => ({ variantId, quantity }))

export const clearGuestCart = () => guestCart.clear()
