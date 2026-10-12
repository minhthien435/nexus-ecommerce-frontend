import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { checkBidEligibility, ROLES } from '@/constants/business'
import type { Auction, Product } from '@/types'
import { ROUTES } from '@/constants/routes'
import { formatVND } from '@/utils/format'
import { useAuth } from './useAuth'
import { useToast } from './useToast'

// Hành động dùng chung cho thẻ sản phẩm / đấu giá.
export function useShopActions() {
  const { status, user } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()

  // SRS cho phép khách chưa đăng nhập có giỏ hàng (ALLOW_GUEST_CART).
  // BR-03.2: thêm vào giỏ KHÔNG giữ tồn kho, chỉ trừ kho khi đặt hàng.
  // TODO (Sprint 4): gọi cartApi.addItem khi có module giỏ hàng.
  const addToCart = useCallback(
    (product: Pick<Product, 'name'>) => showToast({ type: 'success', title: 'Added to your cart', message: product.name }),
    [showToast],
  )

  // Đặt giá: cần đăng nhập, là BUYER (quyền AUCTION.BID) và đủ uy tín theo BR-02.1.
  // Đăng nhập xong, trang Login nên quay lại state.from.
  const placeBid = useCallback(
    (auction: Auction) => {
      if (status !== 'authenticated') {
        showToast({ type: 'info', title: 'Log in to place a bid', message: auction.product.name })
        navigate(ROUTES.login, { state: { from: location } })
        return
      }
      if (!user?.roles?.includes(ROLES.BUYER)) {
        showToast({ type: 'error', title: 'Only buyer accounts can place bids' })
        return
      }
      const { allowed, reason } = checkBidEligibility(user, auction.minNextBid ?? auction.currentPrice)
      if (!allowed) {
        showToast({
          type: 'error',
          title: 'You cannot bid on this auction',
          message: `${reason} Next bid: ${formatVND(auction.minNextBid ?? auction.currentPrice)}.`,
        })
        return
      }
      navigate(ROUTES.auction(auction.id))
    },
    [status, user, showToast, navigate, location],
  )

  return { addToCart, placeBid }
}
