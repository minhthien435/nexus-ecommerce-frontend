import type { Product, WishlistItem } from '@/types'

export interface FollowStateSnapshot {
  following: boolean
  followerCount: number
}

/** Cập nhật lạc quan trạng thái theo dõi shop & bộ đếm người theo dõi (không bao giờ âm) */
export function applyFollowToggle(
  current: FollowStateSnapshot,
  nextFollowing: boolean,
): FollowStateSnapshot {
  const safeBase = Math.max(0, Math.floor(current.followerCount))
  if (current.following === nextFollowing) {
    return { following: current.following, followerCount: safeBase }
  }
  return {
    following: nextFollowing,
    followerCount: nextFollowing ? safeBase + 1 : Math.max(0, safeBase - 1),
  }
}

/** Bật / tắt hoặc ép trạng thái yêu thích của 1 productId trên tập bất biến */
export function toggleWishlistSet(
  currentIds: ReadonlySet<string>,
  productId: string,
  forceWishlisted?: boolean,
): { nextIds: Set<string>; wishlisted: boolean } {
  const cleanId = productId.trim()
  const nextIds = new Set(currentIds)
  if (!cleanId) {
    return { nextIds, wishlisted: false }
  }
  const shouldWishlist = forceWishlisted ?? !nextIds.has(cleanId)
  if (shouldWishlist) {
    nextIds.add(cleanId)
  } else {
    nextIds.delete(cleanId)
  }
  return { nextIds, wishlisted: shouldWishlist }
}

/** Đổi dòng kết quả GET /catalog/wishlist của BE sang kiểu Product để tái sử dụng ProductCard */
export function wishlistItemToCardProduct(item: WishlistItem): Product {
  const noSellableSku = item.price === null || item.price === undefined
  const price = noSellableSku ? 0 : Number(item.price)
  const originalPrice = item.originalPrice != null ? Number(item.originalPrice) : null
  const discountPercent =
    !noSellableSku && originalPrice != null && originalPrice > price && price > 0
      ? Math.round((1 - price / originalPrice) * 100)
      : 0

  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    brand: null,
    imageUrl: item.imageUrl ?? '',
    currency: item.currency ?? 'VND',
    price,
    originalPrice,
    discountPercent,
    rating: 0,
    reviewCount: 0,
    soldCount: 0,
    availableQuantity: noSellableSku ? 0 : 99,
    freeShipping: false,
    categoryId: '',
    category: null,
    defaultSkuId: null,
    seller: {
      id: '',
      shopName: '',
      trustLevel: 'STANDARD',
      reputationScore: 0,
    },
    isFeatured: false,
    isAuctionEligible: false,
    isDeal: false,
    isNew: false,
    dealSoldPercent: null,
    status: noSellableSku ? 'OUT_OF_STOCK' : 'ACTIVE',
    createdAt: item.createdAt,
  }
}
