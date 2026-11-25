import type { PageParams, PaginationMeta } from './index'

/** Kết quả GET / POST / DELETE /catalog/shops/:shop/follow (BE-ENG-01) */
export interface ShopFollowStatus {
  following: boolean
}

/** Kết quả POST / DELETE /catalog/wishlist/:productId (BE-ENG-01) */
export interface WishlistStatus {
  wishlisted: boolean
}

/** 1 sản phẩm yêu thích trong GET /catalog/wishlist (ShopEngagementService.wishlist) */
export interface WishlistItem {
  id: string
  slug: string
  name: string
  createdAt: string
  imageUrl: string | null
  price: number | null
  originalPrice: number | null
  currency: string | null
}

export interface WishlistPage {
  items: WishlistItem[]
  meta: Pick<PaginationMeta, 'page' | 'limit' | 'totalItems' | 'totalPages'>
}

export type WishlistQuery = PageParams
