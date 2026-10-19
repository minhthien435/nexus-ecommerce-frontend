// The guest cart: items added by a visitor who is not logged in.
// The backend team has not answered yet whether it stores guest carts (Sprint 2 question 6),
// so the browser keeps it. It is shared by the real and the mock cart API.
import type { CartMergeResult, GuestCartItem } from '@/types'
import { createLocalCart } from './localCart'

export const guestCart = createLocalCart('nexus-guest-cart', 'guest-cart')

/** Lines to send to the backend after login so it can merge them into the user's cart (NEX-204 AC-3) */
export const getGuestCartItems = (): GuestCartItem[] =>
  guestCart.lines().map(({ skuId, quantity }) => ({ skuId, quantity }))

export const clearGuestCart = () => guestCart.clear()

// LoginDto của BE chỉ nhận skuId dạng UUID, tối đa 100 dòng; 1 dòng sai là cả lần đăng nhập bị 400.
// Giỏ cũ có thể còn id dạng mock ("prd-001"), nên chỉ gửi dòng hợp lệ.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const guestCartItemsForLogin = (): GuestCartItem[] | undefined => {
  const items = getGuestCartItems().filter((item) => UUID.test(item.skuId) && Number.isInteger(item.quantity) && item.quantity > 0)
  return items.length ? items.slice(0, 100) : undefined
}

// Kết quả gộp giỏ BE trả về lúc đăng nhập, để CartProvider đọc 1 lần và báo cho người dùng
let lastCartMerge: CartMergeResult | null = null
export const rememberCartMerge = (result: CartMergeResult | undefined) => {
  lastCartMerge = result ?? null
}
export const takeCartMerge = () => {
  const result = lastCartMerge
  lastCartMerge = null
  return result
}
