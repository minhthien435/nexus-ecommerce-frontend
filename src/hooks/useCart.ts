import { useContext, useEffect } from 'react'
import { CartContext } from '@/contexts/CartContext'

// const { cart, totalItems, addItem, updateQuantity, removeItem } = useCart()
export function useCart() {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used inside <CartProvider>')
  // Báo Provider là trang này cần giỏ hàng (lần đầu mới tải)
  const { requestLoad } = context
  useEffect(requestLoad, [requestLoad])
  return context
}
