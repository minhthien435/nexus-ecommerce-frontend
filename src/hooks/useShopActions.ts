import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { catalogApi, toApiError } from '@/api'
import { checkBidEligibility, ROLES } from '@/constants/business'
import type { Auction, Product, ProductSku } from '@/types'
import { variantLabel } from '@/utils/sku'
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
  // Thẻ sản phẩm không có SKU: tự động tải chi tiết sản phẩm để lấy SKU mặc định đầu tiên.
  // Returns true when the item was added, so the caller can e.g. go to the cart afterwards.
  const addToCart = useCallback(
    async (product: Product, options: { sku?: ProductSku; quantity?: number } = {}) => {
      const { quantity = 1 } = options
      let targetSku = options.sku
      if (!targetSku) {
        try {
          const detail = await catalogApi.getProductBySlug(product.slug)
          targetSku = detail.skus?.[0]
        } catch {
          targetSku = undefined
        }
      }

      if (!targetSku) {
        showToast({ type: 'error', title: 'Could not add to cart', message: 'Product has no available SKU' })
        return false
      }

      try {
        await addItem({
          skuId: targetSku.id,
          quantity,
          snapshot: {
            productName: product.name,
            sku: variantLabel(targetSku),
            unitPrice: targetSku.price ?? product.price,
            imageUrl: targetSku.imageUrl ?? product.imageUrl,
          },
        })
        showToast({ type: 'success', title: 'Added to your cart', message: product.name })
        return true
      } catch (error) {
        showToast({ type: 'error', title: 'Could not add to cart', message: toApiError(error).message })
        return false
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
