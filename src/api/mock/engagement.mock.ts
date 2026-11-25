// Theo dõi shop & danh sách yêu thích, bản mock (khớp ShopEngagementService của BE).
import type { Product, ShopFollowStatus, WishlistItem, WishlistPage, WishlistQuery, WishlistStatus } from '@/types'
import { ApiError } from '../client/errors'
import seedProducts from './seed/products.json'
import { currentUser } from './session'
import { findShop, saveShop } from './shopData'
import { mockDelay } from './store'

const products = seedProducts as Product[]

// userId -> Set<shopId>
const followersByUser = new Map<string, Set<string>>()

// userId -> Map<productId, savedAtIso>
const wishlistByUser = new Map<string, Map<string, string>>()

function userFollowSet(userId: string): Set<string> {
  let set = followersByUser.get(userId)
  if (!set) {
    set = new Set<string>()
    followersByUser.set(userId, set)
  }
  return set
}

function userWishlistMap(userId: string): Map<string, string> {
  let map = wishlistByUser.get(userId)
  if (!map) {
    map = new Map<string, string>()
    // Tạo sẵn 2 sản phẩm yêu thích mẫu cho tài khoản buyer mặc định để tiện kiểm thử
    if (userId === 'usr-001' && products.length >= 2) {
      map.set(products[0].id, new Date(Date.now() - 86_400_000).toISOString())
      map.set(products[1].id, new Date(Date.now() - 3_600_000).toISOString())
    }
    wishlistByUser.set(userId, map)
  }
  return map
}

export async function getFollowStatus(shopRef: string): Promise<ShopFollowStatus> {
  await mockDelay()
  const user = await currentUser()
  const shop = findShop(shopRef)
  if (!shop || shop.status !== 'ACTIVE') {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Shop not found' })
  }
  return { following: userFollowSet(user.id).has(shop.id) }
}

export async function followShop(shopRef: string): Promise<ShopFollowStatus> {
  await mockDelay()
  const user = await currentUser()
  const shop = findShop(shopRef)
  if (!shop || shop.status !== 'ACTIVE') {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Shop not found' })
  }
  if (shop.sellerId === user.id) {
    throw new ApiError({
      statusCode: 403,
      errorCode: 'CANNOT_FOLLOW_OWN_SHOP',
      message: 'You cannot follow your own shop',
    })
  }
  const set = userFollowSet(user.id)
  if (!set.has(shop.id)) {
    set.add(shop.id)
    saveShop({ ...shop, followerCount: shop.followerCount + 1 })
  }
  return { following: true }
}

export async function unfollowShop(shopRef: string): Promise<ShopFollowStatus> {
  await mockDelay()
  const user = await currentUser()
  const shop = findShop(shopRef)
  if (!shop || shop.status !== 'ACTIVE') {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Shop not found' })
  }
  const set = userFollowSet(user.id)
  if (set.delete(shop.id)) {
    saveShop({ ...shop, followerCount: Math.max(0, shop.followerCount - 1) })
  }
  return { following: false }
}

export async function getWishlist({ page = 1, limit = 20 }: WishlistQuery = {}): Promise<WishlistPage> {
  await mockDelay()
  const user = await currentUser()
  const saved = userWishlistMap(user.id)
  const safePage = Math.max(1, page)
  const safeLimit = Math.min(100, Math.max(1, limit))

  const entries = [...saved.entries()]
    .map(([productId, savedAt]) => {
      const product = products.find((p) => p.id === productId && p.status !== 'ARCHIVED' && p.status !== 'DRAFT')
      return product ? { product, savedAt } : null
    })
    .filter((entry): entry is { product: Product; savedAt: string } => entry !== null)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.product.id.localeCompare(b.product.id))

  const totalItems = entries.length
  const start = (safePage - 1) * safeLimit
  const items: WishlistItem[] = entries.slice(start, start + safeLimit).map(({ product }) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    createdAt: product.createdAt,
    imageUrl: product.imageUrl || null,
    price: product.status === 'OUT_OF_STOCK' ? null : product.price,
    originalPrice: product.originalPrice,
    currency: product.currency ?? 'VND',
  }))

  return {
    items,
    meta: {
      page: safePage,
      limit: safeLimit,
      totalItems,
      totalPages: Math.ceil(totalItems / safeLimit),
    },
  }
}

export async function addToWishlist(productId: string): Promise<WishlistStatus> {
  await mockDelay()
  const user = await currentUser()
  const product = products.find((p) => p.id === productId && p.status !== 'ARCHIVED' && p.status !== 'DRAFT')
  if (!product) {
    throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Product not found' })
  }
  const saved = userWishlistMap(user.id)
  if (!saved.has(product.id)) {
    saved.set(product.id, new Date().toISOString())
  }
  return { wishlisted: true }
}

export async function removeFromWishlist(productId: string): Promise<WishlistStatus> {
  await mockDelay()
  const user = await currentUser()
  userWishlistMap(user.id).delete(productId)
  return { wishlisted: false }
}
