// Dữ liệu cho Landing Page (Buyer Home). Danh sách trả về dạng { items, meta } như API doc §1.3.B.
import type { Auction, AuctionStatus, Category, FlashDeals, PageParams, Paginated, PlatformStats, Product, Seller } from '@/types'
import { ApiError } from '../client/errors'
import { mockDelay, resource, type AuctionRecord } from './store'
import { paginate, sortItems } from './query'
import { isVisibleToBuyers } from '@/utils/product'

export interface GetAuctionsParams extends PageParams {
  /** Rỗng thì lấy mọi trạng thái */
  status?: AuctionStatus | ''
  sort?: string
}

export interface GetFeaturedProductsParams extends PageParams {
  categoryId?: string | null
}

// Seed lưu thời gian dạng "còn X phút" để đồng hồ đếm ngược luôn chạy khi demo.
// Mốc tính là lúc mở trang.
const DEMO_START = Date.now()
const minutesFromStart = (minutes: number) => new Date(DEMO_START + minutes * 60_000).toISOString()
const FLASH_SALE_ENDS_IN_MINUTES = 135

function toAuction({ startsInMinutes, endsInMinutes, ...auction }: AuctionRecord): Auction {
  const endTime = minutesFromStart(endsInMinutes)
  const startTime = startsInMinutes == null ? null : minutesFromStart(startsInMinutes)
  const status = auction.status === 'LIVE' && new Date(endTime) <= new Date() ? 'ENDED' : auction.status
  return { ...auction, status, startTime, endTime }
}

// BR-03.1: người mua chỉ thấy sản phẩm ACTIVE và OUT_OF_STOCK (ẩn DRAFT, ARCHIVED)
async function visibleProducts() {
  return (await resource('products').all()).filter(isVisibleToBuyers)
}

async function allCategories() {
  return resource('categories').all()
}

// Trả về id của danh mục cùng toàn bộ danh mục con
async function categoryIdsOf(categoryId: string) {
  const root = (await allCategories()).find((c) => c.id === categoryId)
  return new Set([categoryId, ...(root?.children ?? []).map((c) => c.id)])
}

// GET /auction/sessions?status=LIVE&page=1&limit=10
export async function getAuctions({
  status = 'LIVE',
  page = 1,
  limit = 10,
  sort = 'ending_soon',
}: GetAuctionsParams = {}): Promise<Paginated<Auction>> {
  await mockDelay()
  const auctions = (await resource('auctions').all()).map(toAuction).filter((a) => !status || a.status === status)
  return paginate(sortItems(auctions, sort), { page, limit })
}

// Phiên nổi bật ở hero. Chưa có endpoint.
export async function getSpotlightAuction(): Promise<Auction> {
  await mockDelay()
  const auctions = (await resource('auctions').all()).map(toAuction)
  const spotlight = auctions.find((a) => a.isSpotlight && a.status === 'LIVE') ?? auctions.find((a) => a.status === 'LIVE')
  if (!spotlight) throw new ApiError({ statusCode: 404, errorCode: 'RESOURCE_NOT_FOUND', message: 'Không có phiên đấu giá nào' })
  return spotlight
}

// GET /catalog/products?isFeatured&categoryId&page&limit
export async function getFeaturedProducts({
  categoryId,
  page = 1,
  limit = 10,
}: GetFeaturedProductsParams = {}): Promise<Paginated<Product>> {
  await mockDelay()
  let products = (await visibleProducts()).filter((p) => p.isFeatured)
  if (categoryId) {
    const ids = await categoryIdsOf(categoryId)
    products = products.filter((p) => ids.has(p.categoryId))
  }
  return paginate(sortItems(products, 'popular'), { page, limit })
}

// Flash deals kèm giờ kết thúc chung. Chưa có endpoint.
export async function getFlashDeals({ page = 1, limit = 4 }: PageParams = {}): Promise<FlashDeals> {
  await mockDelay()
  const deals = (await visibleProducts()).filter((p) => p.isDeal)
  return { ...paginate(sortItems(deals, 'discount'), { page, limit }), endTime: minutesFromStart(FLASH_SALE_ENDS_IN_MINUTES) }
}

// GET /catalog/products?sort=newest
export async function getNewArrivals({ page = 1, limit = 4 }: PageParams = {}): Promise<Paginated<Product>> {
  await mockDelay()
  const products = (await visibleProducts()).filter((p) => p.isNew)
  return paginate(sortItems(products, 'newest'), { page, limit })
}

// GET /catalog/categories (dạng cây)
export async function getCategories(): Promise<Category[]> {
  await mockDelay()
  return allCategories()
}

// Người bán uy tín. Chưa có endpoint.
export async function getTrustedSellers({ limit = 4 }: { limit?: number } = {}): Promise<Seller[]> {
  await mockDelay()
  const sellers = (await resource('sellers').all()).filter((s) => s.isTrusted)
  return sellers.sort((a, b) => b.reputationScore - a.reputationScore).slice(0, limit)
}

// Từ khóa thịnh hành dưới thanh tìm kiếm. Chưa có endpoint.
export async function getTrendingKeywords(): Promise<string[]> {
  await mockDelay(150)
  return (await resource('trendingKeywords').all()).map((k) => k.keyword)
}

// Số liệu ở hero. Chưa có endpoint.
export async function getPlatformStats(): Promise<PlatformStats> {
  await mockDelay(150)
  return { verifiedSellers: 10000, dailyLiveAuctions: 1200, escrowProtectedPercent: 100, provincesDelivered: 63 }
}
