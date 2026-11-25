// Trang shop công khai /shop/:idOrSlug, đúng PublicShopController của BE (ea3de23). API công khai, không cần đăng nhập.
// :idOrSlug là id shop hoặc slug (không phải sellerId). BE đã đổi số sẵn nên trả nguyên dữ liệu, không thêm trường.
import type { ShopAuction, ShopProductPage, ShopProductQuery, ShopProfile } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

// GET /catalog/shops/:idOrSlug
export async function getShop(idOrSlug: string): Promise<ShopProfile> {
  const { data } = await http.get<ShopProfile>(ENDPOINTS.shops.detail(idOrSlug), { auth: false })
  return {
    ...data,
    ratingAvg: Number(data.ratingAvg ?? 0),
    reviewCount: Number(data.reviewCount ?? 0),
    followerCount: Number(data.followerCount ?? 0),
    reputationScore: Number(data.reputationScore ?? 0),
  }
}

// GET /catalog/shops/:idOrSlug/products?page&limit&keyword&categoryId&brand&minPrice&maxPrice&sort
export async function getShopProducts(idOrSlug: string, { page = 1, limit = 20, ...filters }: ShopProductQuery = {}): Promise<ShopProductPage> {
  const { data } = await http.get<ShopProductPage>(ENDPOINTS.shops.products(idOrSlug), { params: { page, limit, ...filters }, auth: false })
  return {
    ...data,
    items: data.items.map((item) => ({
      ...item,
      price: Number(item.price ?? 0),
      originalPrice: item.originalPrice != null ? Number(item.originalPrice) : null,
      ratingAvg: Number(item.ratingAvg ?? 0),
      reviewCount: Number(item.reviewCount ?? 0),
    })),
  }
}

// GET /catalog/shops/:idOrSlug/auctions: phiên đang diễn ra của shop (mảng, không phân trang)
export async function getShopAuctions(idOrSlug: string): Promise<ShopAuction[]> {
  const { data } = await http.get<ShopAuction[]>(ENDPOINTS.shops.auctions(idOrSlug), { auth: false })
  return data
}
