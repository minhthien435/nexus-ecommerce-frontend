// Trang shop công khai, bản mock (cùng dạng shops.api.ts / PublicShopService của BE).
import type { Category, Product, ShopAuction, ShopProduct, ShopProductPage, ShopProductQuery, ShopProfile } from '@/types'
import { ApiError } from '../client/errors'
import { listAuctions } from './auction.mock'
import { allCategories } from './catalogData'
import { findShop, productsOfShop, toPublic } from './shopData'
import { mockDelay } from './store'

const notFound = () => new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Shop not found' })

const flatten = (nodes: Category[]): Category[] => nodes.flatMap((c) => [c, ...flatten(c.children ?? [])])

// Sản phẩm mẫu (dạng Product) đổi về đúng các trường BE trả cho trang shop
const toShopProduct = (p: Product, categoryName: string, isOutOfStockMock: boolean = false): ShopProduct => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  description: null,
  brand: p.brand ?? null,
  createdAt: p.createdAt,
  categoryId: p.categoryId,
  categoryName,
  imageUrl: p.imageUrl || null,
  skuId: `sku-${p.id}`,
  skuCode: p.slug.toUpperCase().slice(0, 20),
  price: p.price,
  originalPrice: p.originalPrice,
  currency: 'VND',
  soldCount: p.soldCount,
  availableQuantity: isOutOfStockMock ? 0 : (p.availableQuantity || 99),
  ratingAvg: p.rating,
  reviewCount: p.reviewCount,
})

export async function getShop(idOrSlug: string): Promise<ShopProfile> {
  await mockDelay()
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  return structuredClone(toPublic(shop))
}

export async function getShopProducts(
  idOrSlug: string,
  { page = 1, limit = 20, keyword, categoryId, brand, minPrice, maxPrice, sort = 'newest' }: ShopProductQuery = {},
): Promise<ShopProductPage> {
  await mockDelay()
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  if (minPrice != null && maxPrice != null && minPrice > maxPrice) {
    throw new ApiError({ statusCode: 400, errorCode: 'INVALID_PRICE_RANGE', message: 'minPrice must be less than or equal to maxPrice' })
  }
  const q = keyword?.trim().toLowerCase()
  const list = productsOfShop(shop).filter(
    (p) =>
      p.price > 0 &&
      (!q || p.name.toLowerCase().includes(q) || p.brand?.toLowerCase().includes(q)) &&
      (!categoryId || p.categoryId === categoryId) &&
      (!brand || p.brand?.toLowerCase() === brand.toLowerCase()) &&
      (minPrice == null || p.price >= minPrice) &&
      (maxPrice == null || p.price <= maxPrice),
  )
  const sorted = [...list].sort((a, b) =>
    sort === 'price_asc' ? a.price - b.price : sort === 'price_desc' ? b.price - a.price : sort === 'popular' ? b.soldCount - a.soldCount : b.createdAt.localeCompare(a.createdAt),
  )
  const names = new Map(flatten(await allCategories()).map((c) => [c.id, c.name]))
  const totalItems = sorted.length
  return structuredClone({
    items: sorted.slice((page - 1) * limit, page * limit).map((p, idx) => toShopProduct(p, names.get(p.categoryId) ?? '', idx === 1)),
    meta: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
  })
}

export async function getShopAuctions(idOrSlug: string): Promise<ShopAuction[]> {
  const shop = findShop(idOrSlug)
  if (!shop) throw notFound()
  if (!shop.activeAuctionsCount) return []
  const { items } = await listAuctions({ status: 'LIVE', limit: shop.activeAuctionsCount })
  return items.map((a) => ({
    id: a.id,
    productId: `prod-${a.id}`,
    skuId: `sku-${a.id}`,
    title: a.product.name,
    startPrice: a.startPrice,
    currentPrice: a.currentPrice,
    bidIncrement: a.bidStep,
    currency: 'VND',
    startsAt: a.startTime ?? new Date().toISOString(),
    endsAt: a.endTime,
    productSlug: a.product.slug,
    imageUrl: a.product.imageUrl || null,
  }))
}
