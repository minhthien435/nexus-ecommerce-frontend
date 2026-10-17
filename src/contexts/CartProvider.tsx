import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cartApi, clearGuestCart, getGuestCartItems } from '@/api'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { AddToCartBody, Cart } from '@/types'
import { CartContext } from './CartContext'

const EMPTY_CART: Cart = { cartId: '', items: [], totalItems: 0, grandTotal: 0 }

// Keeps the cart for the whole app, so every page (and the header badge) sees the same numbers.
export default function CartProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const { showToast } = useToast()
  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [isLoading, setIsLoading] = useState(true)
  const previousStatus = useRef(status)

  const refresh = useCallback(async () => {
    try {
      setCart(await cartApi.getMyCart())
    } catch {
      // The badge is not worth an error popup; the next cart action shows a proper error
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Load the cart once we know who the user is (guest or logged in), and again when that changes
  useEffect(() => {
    if (status === 'loading') return
    const justLoggedIn = previousStatus.current !== 'authenticated' && status === 'authenticated'
    previousStatus.current = status

    let active = true
    const load = async () => {
      // NEX-204 AC-3: after login, move the items the visitor added as a guest into the account cart.
      // TODO: when the backend answers where `guestCartItems` is sent (Sprint 2 question 5), send them with the login request instead.
      if (justLoggedIn) {
        const guestItems = getGuestCartItems()
        if (guestItems.length) {
          let merged = 0
          for (const { variantId, quantity } of guestItems) {
            try {
              await cartApi.addItem({ variantId, quantity })
              merged += quantity
            } catch {
              // Item gone or out of stock: skip it, the rest of the cart is still merged
            }
          }
          clearGuestCart()
          if (active && merged > 0) {
            showToast({ type: 'success', title: 'Your cart was updated', message: 'Items you added before logging in are now in your cart.' })
          }
        }
      }
      const next = await cartApi.getMyCart().catch(() => null)
      if (!active) return
      if (next) setCart(next)
      setIsLoading(false)
    }
    void load()
    return () => {
      active = false
    }
  }, [status, showToast])

  // Another browser tab changed the cart
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key?.includes('cart')) void refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refresh])

  // Each action returns the new cart from the API, and the state is replaced at once (no extra request)
  const addItem = useCallback(async (body: AddToCartBody) => {
    const next = await cartApi.addItem(body)
    setCart(next)
    return next
  }, [])

  const updateQuantity = useCallback(async (variantId: string, quantity: number) => {
    const next = await cartApi.updateQuantity(variantId, quantity)
    setCart(next)
    return next
  }, [])

  const removeItem = useCallback(async (variantId: string) => {
    const next = await cartApi.removeItem(variantId)
    setCart(next)
    return next
  }, [])

  const value = useMemo(
    () => ({ cart, totalItems: cart.totalItems, isLoading, addItem, updateQuantity, removeItem, refresh }),
    [cart, isLoading, addItem, updateQuantity, removeItem, refresh],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
