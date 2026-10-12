// Landing Page gọi BE thật, chỉ gồm những phần đã có trong API doc.
// Phần chưa có endpoint (spotlight, flash deals, trusted sellers, trending keywords, stats)
// vẫn lấy từ mock, xem api/index.ts.
import type { ApiEnvelope, Auction, Category, PageParams, Paginated, PaginationMeta, Product } from '@/types'
import { http } from './client/http'
import { ENDPOINTS } from './endpoints'
import type { GetAuctionsParams, GetFeaturedProductsParams } from './mock/landing.mock'

const toList = <T>({ data, meta }: ApiEnvelope<T[]>): Paginated<T> => ({ items: data, meta: meta as PaginationMeta })

// API doc §5.2. Lưu ý: kế hoạch BMAD dùng trạng thái ACTIVE thay cho LIVE, cần BE chốt.
export async function getAuctions({ status = 'LIVE', page = 1, limit = 10, sort }: GetAuctionsParams = {}) {
  return toList(await http.get<Auction[]>(ENDPOINTS.auction.sessions, { params: { status, page, limit, sort }, auth: false }))
}

// API doc §4.1. Giá trị sort "popular" / "newest" chưa có trong doc, cần BE chốt.
export async function getFeaturedProducts({ categoryId, page = 1, limit = 10 }: GetFeaturedProductsParams = {}) {
  return toList(
    await http.get<Product[]>(ENDPOINTS.catalog.products, {
      params: { categoryId, page, limit, sort: 'popular' },
      auth: false,
    }),
  )
}

export async function getNewArrivals({ page = 1, limit = 4 }: PageParams = {}) {
  return toList(await http.get<Product[]>(ENDPOINTS.catalog.products, { params: { page, limit, sort: 'newest' }, auth: false }))
}

export async function getCategories() {
  const { data } = await http.get<Category[]>(ENDPOINTS.catalog.categories, { auth: false })
  return data
}
