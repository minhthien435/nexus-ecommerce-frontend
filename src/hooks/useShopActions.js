import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ROUTES } from '@/constants/routes'
import { useAuth } from './useAuth'
import { useToast } from './useToast'

// Hành động dùng chung cho thẻ sản phẩm / đấu giá.
export function useShopActions() {
  const { status } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  // SRS cho phép khách chưa đăng nhập có giỏ hàng (ALLOW_GUEST_CART).
  // TODO (Sprint 4): gọi cartApi.addItem khi có module giỏ hàng.
  const addToCart = useCallback(
    (product) => showToast({ type: 'success', title: 'Added to your cart', message: product.name }),
    [showToast],
  )

  // Đặt giá cần đăng nhập (quyền AUCTION.BID). Đăng nhập xong, trang Login nên quay lại state.from.
  const placeBid = useCallback(
    (auction) => {
      if (status !== 'authenticated') {
        showToast({ type: 'info', title: 'Log in to place a bid', message: auction.product.name })
        navigate(ROUTES.login, { state: { from: location } })
        return
      }
      navigate(ROUTES.auction(auction.id))
    },
    [status, showToast, navigate, location],
  )

  return { addToCart, placeBid }
}
