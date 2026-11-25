import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { catalogApi, toApiError } from '@/api'
import i18n from '@/i18n'
import { checkBidEligibility, ROLES } from '@/constants/business'
import type { Auction, Product, ProductSku } from '@/types'
import { variantLabel } from '@/utils/sku'
import { ROUTES } from '@/constants/routes'
import { formatVND } from '@/utils/format'
import { useAuth } from './useAuth'
import { useCart } from './useCart'
import { useToast } from './useToast'

// Chữ toast: catalog.json → shopActions (i18n.t lấy đúng ngôn ngữ lúc bấm, không cần thêm t vào deps của useCallback)
const ta = (key: 'addFailed' | 'noSku' | 'added' | 'loginToBid' | 'buyerOnly' | 'cannotBid') => i18n.t(`shopActions.${key}`, { ns: 'catalog' })

// Hành động dùng chung cho thẻ sản phẩm / đấu giá.
export function useShopActions() {
  const { status, user } = useAuth()
  const { showToast } = useToast()
  const { addItem } = useCart()
  const navigate = useNavigate()
  const location = useLocation()

  // SRS allows guests to have a cart (ALLOW_GUEST_CART): a guest cart is kept in the browser and merged on login.
  // BR-03.2: adding to the cart does NOT reserve stock, stock is only deducted at checkout.
  // Thẻ sản phẩm: BE trả defaultSkuId (SKU rẻ nhất còn hàng) trong danh sách nên thêm thẳng vào giỏ, chỉ 1 request.
  // Chưa có defaultSkuId (mock, sản phẩm hết hàng) thì tải chi tiết sản phẩm để lấy SKU đầu tiên như trước.
  // Returns true when the item was added, so the caller can e.g. go to the cart afterwards.
  const addToCart = useCallback(
    async (product: Product, options: { sku?: ProductSku; quantity?: number } = {}) => {
      let { sku } = options
      const { quantity = 1 } = options
      try {
        if (!sku && !product.defaultSkuId) {
          const detail = await catalogApi.getProductBySlug(product.slug)
          sku = detail.skus?.[0]
        }

        const skuId = sku?.id ?? product.defaultSkuId
        if (!skuId) {
          showToast({ type: 'error', title: ta('addFailed'), message: ta('noSku') })
          return false
        }

        await addItem({
          skuId,
          quantity,
          snapshot: {
            productName: product.name,
            // Giỏ của khách hiện dòng biến thể này; chỉ có defaultSkuId thì chưa biết tên biến thể
            sku: sku ? variantLabel(sku) : 'Default',
            unitPrice: sku?.price ?? product.price,
            imageUrl: sku?.imageUrl ?? product.imageUrl,
          },
        })
        showToast({ type: 'success', title: ta('added'), message: product.name })
        return true
      } catch (error) {
        showToast({ type: 'error', title: ta('addFailed'), message: toApiError(error).message })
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
        showToast({ type: 'info', icon: 'login', title: ta('loginToBid'), message: auction.product.name })
        navigate(ROUTES.login, { state: { from: location } })
        return
      }
      if (!user?.roles?.includes(ROLES.BUYER)) {
        showToast({ type: 'error', title: ta('buyerOnly') })
        return
      }
      const eligibility = checkBidEligibility(user, auction.minNextBid ?? auction.currentPrice)
      if (!eligibility.allowed) {
        const levelLabel = i18n.t(`trustLevels.${eligibility.levelKey ?? 'STANDARD'}` as 'trustLevels.STANDARD', {
          ns: 'common',
        })
        const localizedReason =
          eligibility.reasonKey === 'belowThreshold'
            ? i18n.t('shopActions.reasonBelowThreshold', { ns: 'catalog' })
            : eligibility.reasonKey === 'maxBidExceeded'
              ? i18n.t('shopActions.reasonMaxBidExceeded', {
                  ns: 'catalog',
                  level: levelLabel,
                  max: formatVND(eligibility.maxBidAmount ?? 0),
                })
              : eligibility.reason
        showToast({
          type: 'error',
          title: ta('cannotBid'),
          message: i18n.t('shopActions.nextBid', {
            ns: 'catalog',
            reason: localizedReason,
            amount: formatVND(auction.minNextBid ?? auction.currentPrice),
          }),
        })
        return
      }
      navigate(ROUTES.auction(auction.id))
    },
    [status, user, showToast, navigate, location],
  )

  return { addToCart, placeBid }
}
