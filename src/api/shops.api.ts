// Trang shop công khai /shop/:idOrSlug (kế hoạch Seller Shop §2.3, hợp đồng §4.2 – §4.3).
// BE CHƯA CÓ: khi chạy dev mà BE chưa có route, api/index.ts tự dùng bản mock (nhãn "Sample data").
// BE trả khác hợp đồng thì chỉ sửa các hàm to... trong file này.
import type { ApiEnvelope, Auction, PaginationMeta, Paginated, Product, ShopProductQuery, ShopProfile } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'

interface RawShop extends Omit<ShopProfile, 'reputationScore' | 'ratingAvg'> {
  reputationScore: number | string
  ratingAvg: number | string
}

interface RawShopProduct {
  id: string
  name: string
  slug: string
  brand?: string | null
  price: number | string | null
  originalPrice?: number | string | null
  thumbnail?: string | null
  imageUrl?: string | null
  skuId?: string | null
  skuCode?: string | null
  categoryName?: string | null
  status?: Product['status']
  rating?: number | string | null
  reviewCount?: number | null
  soldCount?: number | null
  availableQuantity?: number | string | null
  available_quantity?: number | string | null
  stock?: number | string | null
  categoryId?: string
  createdAt?: string
}

interface RawShopAuction {
  id: string
  productId?: string
  skuId?: string
  title?: string
  startPrice: number | string
  currentPrice: number | string
  bidIncrement?: number | string
  currency?: string
  startsAt?: string
  endsAt?: string
  productSlug?: string
  imageUrl?: string
  bidCount?: number
  status?: string
}

interface RawPage<T> {
  items: T[]
  meta?: Pick<PaginationMeta, 'page' | 'limit' | 'totalItems' | 'totalPages'>
}

const toMeta = (raw: RawPage<unknown>['meta'], fallback: { page: number; limit: number; count: number }): PaginationMeta => {
  const page = raw?.page ?? fallback.page
  const limit = raw?.limit ?? fallback.limit
  const totalItems = raw?.totalItems ?? fallback.count
  const totalPages = Math.max(1, raw?.totalPages ?? Math.ceil(totalItems / limit))
  return { page, limit, totalItems, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 }
}

const toShop = (raw: RawShop): ShopProfile => ({
  ...raw,
  reputationScore: Number(raw.reputationScore),
  ratingAvg: Number(raw.ratingAvg),
  totalProducts: Number(raw.totalProducts ?? 0),
  activeAuctionsCount: Number(raw.activeAuctionsCount ?? 0),
})

// Sản phẩm của shop đổi về Product để trang shop dùng lại ProductCard (thẻ không hiện tên shop vì đang ở trong shop)
const toShopProduct = (raw: RawShopProduct): Product => {
  const price = Number(raw.price ?? 0)
  const originalPrice = raw.originalPrice != null ? Number(raw.originalPrice) : null
  const rawQty = raw.availableQuantity ?? raw.available_quantity ?? raw.stock
  const availableQuantity =
    rawQty != null
      ? Number(rawQty)
      : raw.status === 'OUT_OF_STOCK' || price <= 0
        ? 0
        : 99
  const isSoldOut = availableQuantity <= 0 || raw.status === 'OUT_OF_STOCK' || price <= 0

  return {
    id: raw.id,
    slug: raw.slug,
    name: raw.name,
    brand: raw.brand ?? null,
    imageUrl: raw.imageUrl ?? raw.thumbnail ?? '',
    price,
    originalPrice,
    discountPercent: originalPrice && originalPrice > price ? Math.round((1 - price / originalPrice) * 100) : 0,
    // Không hiện số sao cho sản phẩm trong shop
    rating: 0,
    reviewCount: 0,
    soldCount: Number(raw.soldCount ?? 0),
    availableQuantity: isSoldOut ? 0 : availableQuantity,
    freeShipping: false,
    categoryId: raw.categoryId ?? '',
    category: raw.categoryName && raw.categoryId ? { id: raw.categoryId, name: raw.categoryName, slug: '' } : null,
    defaultSkuId: raw.skuId ?? null,
    seller: { id: '', shopName: '', trustLevel: 'STANDARD', reputationScore: 0 },
    isFeatured: false,
    isDeal: false,
    isNew: false,
    dealSoldPercent: null,
    status: isSoldOut ? 'OUT_OF_STOCK' : (raw.status ?? 'ACTIVE'),
    createdAt: raw.createdAt ?? '',
  }
}

const toShopAuction = (raw: RawShopAuction | Auction): Auction => {
  if ('seller' in raw && 'bidStep' in raw) return raw as Auction
  const r = raw as RawShopAuction
  const startPrice = Number(r.startPrice ?? 0)
  const currentPrice = Number(r.currentPrice ?? startPrice)
  const bidStep = Number(r.bidIncrement ?? 10000)
  return {
    id: r.id,
    status: (r.status as Auction['status']) ?? 'LIVE',
    product: {
      name: r.title ?? 'Auction Item',
      slug: r.productSlug ?? '',
      imageUrl: r.imageUrl ?? '',
      categoryId: '',
    },
    seller: { id: '', shopName: '', trustLevel: 'STANDARD', reputationScore: 0 },
    startPrice,
    currentPrice,
    bidStep,
    minNextBid: currentPrice + bidStep,
    bidCount: r.bidCount ?? 0,
    bidderCount: 0,
    highestBidderId: null,
    highestBidderMasked: null,
    isSpotlight: false,
    startTime: r.startsAt ?? null,
    endTime: r.endsAt ?? new Date().toISOString(),
  }
}

// GET /catalog/shops/:idOrSlug (công khai)
export async function getShop(idOrSlug: string): Promise<ShopProfile> {
  const { data } = await http.get<RawShop>(ENDPOINTS.shops.detail(idOrSlug), { auth: false })
  return toShop(data)
}

// GET /catalog/shops/:idOrSlug/products?page&limit&keyword&categoryId&minPrice&maxPrice&sort (công khai)
export async function getShopProducts(idOrSlug: string, { page = 1, limit = 20, ...filters }: ShopProductQuery = {}): Promise<Paginated<Product>> {
  const { data }: ApiEnvelope<RawPage<RawShopProduct>> = await http.get(ENDPOINTS.shops.products(idOrSlug), {
    params: { page, limit, ...filters },
    auth: false,
  })
  return { items: data.items.map(toShopProduct), meta: toMeta(data.meta, { page, limit, count: data.items.length }) }
}

// GET /catalog/shops/:idOrSlug/auctions: phiên đấu giá đang mở do shop tổ chức (công khai)
export async function getShopAuctions(idOrSlug: string): Promise<Auction[]> {
  const { data } = await http.get<RawShopAuction[] | RawPage<RawShopAuction>>(ENDPOINTS.shops.auctions(idOrSlug), { auth: false })
  const items = Array.isArray(data) ? data : (data?.items ?? [])
  return items.map(toShopAuction)
}
