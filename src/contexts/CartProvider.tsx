import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { cartApi, clearGuestCart, getGuestCartItems, takeCartMerge } from '@/api'
import { useAuth } from '@/hooks/useAuth'
import { useToast } from '@/hooks/useToast'
import type { AddToCartBody, Cart } from '@/types'
import { CartContext } from './CartContext'

const EMPTY_CART: Cart = { cartId: '', items: [], totalItems: 0, grandTotal: 0 }

// Keeps the cart for the whole app, so every page (and the header badge) sees the same numbers.
// Loaded lazily: only once a component calls useCart() (marketplace header, cart, checkout, orders). Staff pages
// (Seller Hub, Admin, Support) never use it, so they do not call GET /commerce/cart.
export default function CartProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const { showToast } = useToast()
  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [isLoading, setIsLoading] = useState(true)
  const previousStatus = useRef(status)
  const [wanted, setWanted] = useState(false)
  const requestLoad = useCallback(() => setWanted(true), [])

  const refresh = useCallback(async () => {
    try {
      setCart(await cartApi.getMyCart())
    } catch {
      // The badge is not worth an error popup; the next cart action shows a proper error
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Load the cart once a page needs it and we know who the user is (guest or logged in), and again when that changes.
  // Not needed yet: return before touching previousStatus, so a login made meanwhile still merges the guest cart later
  useEffect(() => {
    if (status === 'loading' || !wanted) return
    const justLoggedIn = previousStatus.current !== 'authenticated' && status === 'authenticated'
    previousStatus.current = status

    let active = true
    const load = async () => {
      // NEX-204 AC-3: after login, move the items the visitor added as a guest into the account cart.
      // The real API sends `guestCartItems` with the login request and the backend merges them (auth.api.ts);
      // the result is read here once. Without a result (mock API, or the backend could not merge) the
      // items are added one by one instead.
      const merge = justLoggedIn ? takeCartMerge() : null
      if (merge && (merge.status === 'merged' || merge.status === 'partial')) {
        clearGuestCart()
        if (active) {
          showToast(
            merge.status === 'merged'
              ? { type: 'success', title: 'Your cart was updated', message: 'Items you added before logging in are now in your cart.' }
              : {
                  type: 'warning',
                  title: 'Your cart was updated',
                  message: `${merge.skipped.length} item(s) could not be added because they are sold out or no longer available.`,
                },
          )
        }
      } else if (justLoggedIn && merge?.status !== 'forbidden') {
        const guestItems = getGuestCartItems()
        if (guestItems.length) {
          let merged = 0
          for (const { skuId, quantity } of guestItems) {
            try {
              await cartApi.addItem({ skuId, quantity })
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
  }, [status, showToast, wanted])

  // Another browser tab changed the cart (only matters once this tab shows a cart)
  useEffect(() => {
    if (!wanted) return undefined
    const onStorage = (event: StorageEvent) => {
      if (event.key?.includes('cart')) void refresh()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [refresh, wanted])

  // Each action returns the new cart from the API, and the state is replaced at once (no extra request)
  const addItem = useCallback(async (body: AddToCartBody) => {
    const next = await cartApi.addItem(body)
    setCart(next)
    return next
  }, [])

  const updateQuantity = useCallback(async (skuId: string, quantity: number) => {
    const next = await cartApi.updateQuantity(skuId, quantity)
    setCart(next)
    return next
  }, [])

  const removeItem = useCallback(async (skuId: string) => {
    const next = await cartApi.removeItem(skuId)
    setCart(next)
    return next
  }, [])

  const value = useMemo(
    () => ({ cart, totalItems: cart.totalItems, isLoading, addItem, updateQuantity, removeItem, refresh, requestLoad }),
    [cart, isLoading, addItem, updateQuantity, removeItem, refresh, requestLoad],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
