// Trang shop công khai, bản mock (cùng dạng shops.api.ts).
import type { Auction, Paginated, Product, ShopProductQuery, ShopProfile } from '@/types'
import { ApiError } from '../client/errors'
import { listAuctions } from './auction.mock'
import { paginate } from './query'
import { findShop, productsOfShop, toPublic } from './shopData'
import { mockDelay } from './store'

const notFound = () => new ApiError({ statusCode: 404, errorCode: 'SHOP_NOT_FOUND', message: 'Shop not found' })

export async function getShop(idOrSlug: string): Promise<ShopProfile> {
  await mockDelay()
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  return structuredClone(toPublic(shop))
}

export async function getShopProducts(
  idOrSlug: string,
  { page = 1, limit = 20, keyword, categoryId, minPrice, maxPrice, sort = 'newest' }: ShopProductQuery = {},
): Promise<Paginated<Product>> {
  await mockDelay()
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  const q = keyword?.trim().toLowerCase()
  const list = productsOfShop(shop)
    .map((p, idx) => {
      // Mock 1 sản phẩm có availableQuantity = 0 để người dùng test trực tiếp trạng thái Hết hàng
      const isOutOfStockMock = idx === 1
      const availableQuantity = isOutOfStockMock ? 0 : (p.availableQuantity || 99)
      return {
        ...p,
        // Không hiện số sao cho sản phẩm trong shop
        rating: 0,
        reviewCount: 0,
        availableQuantity,
        status: isOutOfStockMock ? ('OUT_OF_STOCK' as const) : p.status,
      }
    })
    .filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q)) &&
        (!categoryId || p.categoryId === categoryId) &&
        (minPrice == null || p.price >= minPrice) &&
        (maxPrice == null || p.price <= maxPrice),
    )
  const sorted = [...list].sort((a, b) =>
    sort === 'price_asc' ? a.price - b.price : sort === 'price_desc' ? b.price - a.price : sort === 'popular' ? b.soldCount - a.soldCount : b.createdAt.localeCompare(a.createdAt),
  )
  return structuredClone(paginate(sorted, { page, limit }))
}

export async function getShopAuctions(idOrSlug: string): Promise<Auction[]> {
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  if (!shop.activeAuctionsCount) return []
  return (await listAuctions({ status: 'LIVE', limit: shop.activeAuctionsCount })).items
}
