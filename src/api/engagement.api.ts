// Theo dõi shop & danh sách sản phẩm yêu thích (BE-ENG-01 Hoàng, ShopEngagementController).
// Toàn bộ 6 endpoint đều yêu cầu đăng nhập (AccessTokenGuard).
import type { ShopFollowStatus, WishlistItem, WishlistPage, WishlistQuery, WishlistStatus } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawWishlistItem extends Omit<WishlistItem, 'price' | 'originalPrice'> {
  price?: number | string | null
  originalPrice?: number | string | null
}

interface RawWishlistPage {
  items?: RawWishlistItem[]
  meta?: Partial<WishlistPage['meta']>
}

const normalizeWishlistItem = (raw: RawWishlistItem): WishlistItem => ({
  id: raw.id,
  slug: raw.slug,
  name: raw.name,
  createdAt: raw.createdAt ?? '',
  imageUrl: raw.imageUrl ?? null,
  price: raw.price != null ? Number(raw.price) : null,
  originalPrice: raw.originalPrice != null ? Number(raw.originalPrice) : null,
  currency: raw.currency ?? null,
})

// GET /catalog/shops/:shop/follow → { following }
export async function getFollowStatus(shop: string): Promise<ShopFollowStatus> {
  const { data } = await http.get<ShopFollowStatus>(ENDPOINTS.engagement.shopFollow(shop))
  return { following: Boolean(data.following) }
}

// POST /catalog/shops/:shop/follow → { following: true } (shop của mình → 403 CANNOT_FOLLOW_OWN_SHOP)
export async function followShop(shop: string): Promise<ShopFollowStatus> {
  const { data } = await http.post<ShopFollowStatus>(ENDPOINTS.engagement.shopFollow(shop))
  return { following: Boolean(data.following) }
}

// DELETE /catalog/shops/:shop/follow → { following: false }
export async function unfollowShop(shop: string): Promise<ShopFollowStatus> {
  const { data } = await http.delete<ShopFollowStatus>(ENDPOINTS.engagement.shopFollow(shop))
  return { following: Boolean(data.following) }
}

// GET /catalog/wishlist?page&limit (limit 1..100)
export async function getWishlist({ page = 1, limit = 20 }: WishlistQuery = {}): Promise<WishlistPage> {
  const safePage = Math.max(1, page)
  const safeLimit = Math.min(100, Math.max(1, limit))
  const { data } = await http.get<RawWishlistPage>(ENDPOINTS.engagement.wishlist, {
    params: { page: safePage, limit: safeLimit },
  })
  const items = (data.items ?? []).map(normalizeWishlistItem)
  const totalItems = Number(data.meta?.totalItems ?? items.length)
  return {
    items,
    meta: {
      page: Number(data.meta?.page ?? safePage),
      limit: Number(data.meta?.limit ?? safeLimit),
      totalItems,
      totalPages: Number(data.meta?.totalPages ?? Math.ceil(totalItems / safeLimit)),
    },
  }
}

// POST /catalog/wishlist/:productId → { wishlisted: true }
export async function addToWishlist(productId: string): Promise<WishlistStatus> {
  const { data } = await http.post<WishlistStatus>(ENDPOINTS.engagement.wishlistItem(productId))
  return { wishlisted: Boolean(data.wishlisted) }
}

// DELETE /catalog/wishlist/:productId → { wishlisted: false }
export async function removeFromWishlist(productId: string): Promise<WishlistStatus> {
  const { data } = await http.delete<WishlistStatus>(ENDPOINTS.engagement.wishlistItem(productId))
  return { wishlisted: Boolean(data.wishlisted) }
}
