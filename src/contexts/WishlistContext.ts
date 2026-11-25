import { createContext } from 'react'

export interface WishlistTarget {
  id: string
  name?: string
}

export interface WishlistContextValue {
  isWishlisted: (productId: string) => boolean
  isPending: (productId: string) => boolean
  wishlistedCount: number
  /** Đổi trạng thái yêu thích. Chưa đăng nhập thì mở popup đăng nhập và trả về null */
  toggleWishlist: (product: WishlistTarget) => Promise<boolean | null>
  refreshWishlist: () => Promise<void>
}

export const WishlistContext = createContext<WishlistContextValue>({
  isWishlisted: () => false,
  isPending: () => false,
  wishlistedCount: 0,
  toggleWishlist: async () => null,
  refreshWishlist: async () => {},
})
