import { createContext } from 'react'
import type { AddToCartBody, Cart } from '@/types'

export interface CartContextValue {
  cart: Cart
  /** Sum of all item quantities, shown on the header badge */
  totalItems: number
  isLoading: boolean
  /** Errors (ApiError) are thrown so the caller can show them */
  addItem: (body: AddToCartBody) => Promise<Cart>
  updateQuantity: (variantId: string, quantity: number) => Promise<Cart>
  removeItem: (variantId: string) => Promise<Cart>
  refresh: () => Promise<void>
}

// Use through the useCart() hook.
export const CartContext = createContext<CartContextValue | null>(null)
