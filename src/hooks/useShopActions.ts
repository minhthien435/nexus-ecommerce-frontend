import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { toApiError } from '@/api'
import { checkBidEligibility, ROLES } from '@/constants/business'
import type { Auction, Product } from '@/types'
import { ROUTES } from '@/constants/routes'
import { formatVND } from '@/utils/format'
import { useAuth } from './useAuth'
import { useCart } from './useCart'
import { useToast } from './useToast'

// Hành động dùng chung cho thẻ sản phẩm / đấu giá.
export function useShopActions() {
  const { status, user } = useAuth()
  const { showToast } = useToast()
  const { addItem } = useCart()
  const navigate = useNavigate()
  const location = useLocation()

  // SRS allows guests to have a cart (ALLOW_GUEST_CART): a guest cart is kept in the browser and merged on login.
  // BR-03.2: adding to the cart does NOT reserve stock, stock is only deducted at checkout.
  // `variantId` is the SKU to add; until the product page lets the buyer pick one (FE-206) it is the product id.
  const addToCart = useCallback(
    async (product: Product, options: { variantId?: string; quantity?: number } = {}) => {
      try {
        await addItem({
          variantId: options.variantId ?? product.id,
          quantity: options.quantity ?? 1,
          snapshot: { productName: product.name, sku: product.slug, unitPrice: product.price, imageUrl: product.imageUrl },
        })
        showToast({ type: 'success', title: 'Added to your cart', message: product.name })
      } catch (error) {
        showToast({ type: 'error', title: 'Could not add to cart', message: toApiError(error).message })
      }
    },
    [addItem, showToast],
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
